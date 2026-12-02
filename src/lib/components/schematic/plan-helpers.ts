import type { EditorState } from '$lib/store/editor.svelte';
import { AnchorPointService } from '$lib/services/AnchorPointService';
import { StationService } from '$lib/services/StationService';
import {
	screenToSvgRaw,
	snapToGrid,
	distToSegment,
	closestPointOnSegment,
	type Tunnel
} from '$lib/utils/schematic';
import { LINE_WIDTH } from '$lib/constants/schematic';

export type PlanClickHit =
	| { kind: 'anchor' }
	| { kind: 'station' }
	| { kind: 'interchange'; groupId: number }
	| { kind: 'corner'; key: string }
	| { kind: 'tunnel'; tunnel: Tunnel }
	| { kind: 'line'; lineId: number }
	| null;

export function resolvePlanClick(target: SVGElement, tunnels: Map<string, Tunnel>): PlanClickHit {
	if (target.closest('[data-anchor-id]')) return { kind: 'anchor' };
	const cornerEl = target.closest('[data-corner-key]');
	if (cornerEl) {
		const key = cornerEl.getAttribute('data-corner-key');
		if (key) return { kind: 'corner', key };
	}
	if (target.closest('[data-station-id]')) return { kind: 'station' };
	const interchangeEl = target.closest('[data-interchange-group-id]');
	if (interchangeEl) {
		const groupId = Number(interchangeEl.getAttribute('data-interchange-group-id'));
		if (Number.isFinite(groupId)) return { kind: 'interchange', groupId };
	}
	const tunnelEl = target.closest('[data-tunnel-key]');
	if (tunnelEl) {
		const key = tunnelEl.getAttribute('data-tunnel-key');
		const tunnel = key ? tunnels.get(key) : undefined;
		if (tunnel) return { kind: 'tunnel', tunnel };
	}
	const lineEl = target.closest('[data-line]');
	if (target.tagName === 'path' && lineEl) {
		return { kind: 'line', lineId: Number(lineEl.getAttribute('data-line')) };
	}
	return null;
}

export function tunnelSingleLine(tunnel: Tunnel): number | null {
	return tunnel.lines.size === 1 ? Array.from(tunnel.lines)[0] : null;
}

export function isClickOnLineStroke(
	e: MouseEvent,
	svgEl: SVGSVGElement,
	state: EditorState,
	tunnel: Tunnel,
	lineId: number
): boolean {
	const rawPos = screenToSvgRaw(e, svgEl);
	const line = state.lineMap.get(lineId);
	const half = (line?.strokeWidth ?? LINE_WIDTH) / 2 + 2;
	return distToSegment(rawPos.x, rawPos.y, tunnel.u.x, tunnel.u.y, tunnel.v.x, tunnel.v.y) < half;
}

export async function addAnchorOnLine(
	state: EditorState,
	svgX: number,
	svgY: number,
	lineId: number
): Promise<void> {
	const rps = state.routePointsByLine.get(lineId) ?? [];
	if (rps.length < 2) return;
	let best: { dist: number; order: number; cx: number; cy: number } | null = null;
	for (let i = 0; i < rps.length - 1; i++) {
		const sA = state.stationMap.get(rps[i].stationId);
		const sB = state.stationMap.get(rps[i + 1].stationId);
		if (!sA || !sB) continue;
		const pA = state.stationPosition(sA);
		const pB = state.stationPosition(sB);
		const dist = distToSegment(svgX, svgY, pA.x, pA.y, pB.x, pB.y);
		if (!best || dist < best.dist) {
			const cp = closestPointOnSegment(svgX, svgY, pA.x, pA.y, pB.x, pB.y);
			best = { dist, order: (rps[i].order + rps[i + 1].order) / 2, cx: cp.x, cy: cp.y };
		}
	}
	if (!best || best.dist > 60) return;
	await AnchorPointService.create(
		lineId,
		snapToGrid(best.cx),
		snapToGrid(best.cy),
		best.order,
		state.activeViewId ?? undefined
	);
	await state.loadAnchorPoints(state.activeViewId ?? undefined);
}

export async function placeAnchorAtPoint(
	state: EditorState,
	rawX: number,
	rawY: number,
	targetLineId: number | null
): Promise<void> {
	if (targetLineId != null) {
		await addAnchorOnLine(state, rawX, rawY, targetLineId);
		return;
	}
	const hiddenLineIds = state.effectiveHiddenLineIds;
	let best: { lineId: number; dist: number; order: number; cx: number; cy: number } | null = null;
	for (const line of state.lines) {
		if (line.id == null || hiddenLineIds.has(line.id)) continue;
		const rps = state.routePointsByLine.get(line.id) ?? [];
		if (rps.length < 2) continue;
		for (let i = 0; i < rps.length - 1; i++) {
			const sA = state.stationMap.get(rps[i].stationId);
			const sB = state.stationMap.get(rps[i + 1].stationId);
			if (!sA || !sB) continue;
			const pA = state.stationPosition(sA);
			const pB = state.stationPosition(sB);
			const dist = distToSegment(rawX, rawY, pA.x, pA.y, pB.x, pB.y);
			if (!best || dist < best.dist) {
				const cp = closestPointOnSegment(rawX, rawY, pA.x, pA.y, pB.x, pB.y);
				best = {
					lineId: line.id,
					dist,
					order: (rps[i].order + rps[i + 1].order) / 2,
					cx: cp.x,
					cy: cp.y
				};
			}
		}
	}
	if (!best || best.dist > 60) return;
	await AnchorPointService.create(
		best.lineId,
		snapToGrid(best.cx),
		snapToGrid(best.cy),
		best.order,
		state.activeViewId ?? undefined
	);
	await state.loadAnchorPoints(state.activeViewId ?? undefined);
}

export function applyRubberBandSelection(
	state: EditorState,
	rect: { x: number; y: number; width: number; height: number }
): void {
	if (rect.width <= 4 && rect.height <= 4) {
		state.clearSelection();
		return;
	}
	const selStationIds: number[] = [];
	for (const st of state.stations) {
		if (!st.id || state.effectiveHiddenStationIds.has(st.id)) continue;
		const pos = state.stationPosition(st);
		if (
			pos.x >= rect.x &&
			pos.x <= rect.x + rect.width &&
			pos.y >= rect.y &&
			pos.y <= rect.y + rect.height
		) {
			selStationIds.push(st.id);
		}
	}
	const selAnchorIds: number[] = [];
	const hiddenLineIds = state.effectiveHiddenLineIds;
	for (const ap of state.anchorPoints) {
		if (!ap.id || hiddenLineIds.has(ap.lineId)) continue;
		if (
			ap.schematicX >= rect.x &&
			ap.schematicX <= rect.x + rect.width &&
			ap.schematicY >= rect.y &&
			ap.schematicY <= rect.y + rect.height
		) {
			selAnchorIds.push(ap.id);
		}
	}
	if (selStationIds.length > 0) {
		state.selectedStationIds = selStationIds;
		state.selectedStationId = selStationIds[selStationIds.length - 1];
	} else {
		state.clearSelection();
	}
	if (selAnchorIds.length > 0) {
		state.selectedAnchorIds = selAnchorIds;
		state.selectedAnchorId = selAnchorIds[selAnchorIds.length - 1];
	} else {
		state.clearAnchorSelection();
	}
}

export async function createStationOnPlan(
	state: EditorState,
	name: string,
	svgX: number,
	svgY: number
): Promise<boolean> {
	const trimmed = name.trim();
	if (!trimmed || !state.project?.id) return false;

	const stationId = await StationService.createStation(state.project.id, trimmed, 0, 0, svgX, svgY);
	const pending = state.pendingLineInsert;
	if (pending) {
		const rp = state.routePoints.find(
			(r) => r.lineId === state.selectedLineId && r.stationId === pending.refStationId
		);
		if (state.selectedLineId !== null && rp) {
			await StationService.addStationToLine(
				state.selectedLineId,
				stationId,
				rp.order + (pending.before ? -0.5 : 0.5)
			);
		}
		state.pendingLineInsert = null;
	} else if (state.selectedLineId !== null) {
		const existingPoints = state.routePoints.filter((rp) => rp.lineId === state.selectedLineId);
		const maxOrder =
			existingPoints.length > 0 ? Math.max(...existingPoints.map((rp) => rp.order)) : 0;
		await StationService.addStationToLine(state.selectedLineId, stationId, maxOrder + 1);
	}
	await state.loadStations();
	await state.loadRoutePoints();
	state.setSelection(stationId);
	state.rightTab = 'station';
	state.placementMode = null;
	return true;
}
