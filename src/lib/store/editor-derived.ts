import { SvelteSet } from 'svelte/reactivity';
import type {
	AnchorPoint,
	CornerPointInfo,
	PathVertex,
	RoutePoint,
	Station,
	View,
	ViewStation
} from '$lib/types';
import { isCornerVertex } from '$lib/utils/tunnel-identity';

export function groupByLineSorted<T extends { lineId: number; order: number }>(
	items: T[]
): Map<number, T[]> {
	const map = new Map<number, T[]>();
	for (const item of items) {
		if (item.lineId == null) continue;
		let arr = map.get(item.lineId);
		if (!arr) {
			arr = [];
			map.set(item.lineId, arr);
		}
		arr.push(item);
	}
	for (const [, arr] of map) arr.sort((a, b) => a.order - b.order);
	return map;
}

export function groupRoutePointsByStation(routePoints: RoutePoint[]): Map<number, RoutePoint[]> {
	const map = new Map<number, RoutePoint[]>();
	for (const rp of routePoints) {
		if (rp.stationId == null) continue;
		let arr = map.get(rp.stationId);
		if (!arr) {
			arr = [];
			map.set(rp.stationId, arr);
		}
		arr.push(rp);
	}
	return map;
}

export function deriveCornerPoints(basePaths: Map<number, PathVertex[]>): CornerPointInfo[] {
	const points: CornerPointInfo[] = [];
	const seen = new SvelteSet<string>();
	for (const [lineId, path] of basePaths) {
		for (let i = 1; i < path.length - 1; i++) {
			const v = path[i];
			if (!isCornerVertex(path[i - 1], v, path[i + 1]) || seen.has(v.token)) continue;
			seen.add(v.token);
			points.push({
				key: v.token,
				x: v.x,
				y: v.y,
				kind: v.kind,
				stationId: v.stationId ?? null,
				lineId
			});
		}
	}
	points.sort((a, b) => a.key.localeCompare(b.key));
	return points;
}

export function resolveStationViewValue<T>(
	station: Station,
	isGlobalView: boolean,
	viewStationMap: Map<number, ViewStation>,
	field: keyof Station | keyof ViewStation,
	defaultValue: T
): T {
	const s = station as unknown as Record<string, unknown>;
	if (isGlobalView || station.id == null) return (s[field] as T) ?? defaultValue;
	const vs = viewStationMap.get(station.id);
	if (vs) {
		return (
			((vs as unknown as Record<string, unknown>)[field] as T) ?? (s[field] as T) ?? defaultValue
		);
	}
	return (s[field] as T) ?? defaultValue;
}

export function computeEffectiveHiddenStations(
	isGlobalView: boolean,
	activeView: View | null,
	stations: Station[],
	routePointsByStation: Map<number, RoutePoint[]>
): Set<number> {
	if (isGlobalView) return new SvelteSet<number>();
	const base = new SvelteSet(activeView?.hiddenStationIds ?? []);
	const hiddenLineSet = new SvelteSet(activeView?.hiddenLineIds ?? []);
	for (const st of stations) {
		if (!st.id || base.has(st.id)) continue;
		const rps = routePointsByStation.get(st.id);
		if (rps && rps.length > 0 && rps.every((rp) => hiddenLineSet.has(rp.lineId))) {
			base.add(st.id);
		}
	}
	return base;
}

export function toggleIdInArray(
	list: number[],
	id: number
): { ids: number[]; active: number | null } {
	const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
	return { ids: next, active: next.length > 0 ? next[next.length - 1] : null };
}

export type { AnchorPoint };
