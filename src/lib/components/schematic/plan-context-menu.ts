import * as m from '$lib/paraglide/messages.js';
import type { EditorState } from '$lib/store/editor.svelte';
import { EditorService } from '$lib/services/EditorService';
import { findStationInterchangeGroups } from '$lib/utils/interchange-links';
import type { ContextMenuItem } from '$lib/components/ui/ContextMenu.svelte';
import { screenToSvg, screenToSvgRaw, type Tunnel } from '$lib/utils/schematic';
import { addAnchorOnLine, isClickOnLineStroke, tunnelSingleLine } from './plan-helpers';

export function buildStationContextMenu(state: EditorState, stationId: number): ContextMenuItem[] {
	const routePointLines = new Set(
		(state.routePointsByStation.get(stationId) ?? [])
			.map((rp) => rp.lineId)
			.filter((id) => id !== null)
	);
	const linesToAdd = state.lines.filter((line) => line.id != null && !routePointLines.has(line.id));
	const linesToRemove = state.lines.filter(
		(line) => line.id != null && routePointLines.has(line.id)
	);
	return [
		{
			label: m.edit_station(),
			icon: 'edit',
			action: () => {
				state.setSelection(stationId);
				state.rightTab = 'station';
			}
		},
		{
			label: m.delete_station(),
			icon: 'delete',
			action: () => {
				state.stationToDelete = stationId;
				state.deleteStationOpen = true;
			}
		},
		{ separator: true, label: '', action: () => {} },
		{
			label: m.add_station_to_line(),
			icon: 'add_circle',
			searchable: true,
			disabled: linesToAdd.length === 0,
			children: []
		},
		{
			label: m.remove_from_line(),
			icon: 'remove_circle',
			searchable: true,
			disabled: linesToRemove.length === 0,
			children: []
		},
		{ separator: true, label: '', action: () => {} },
		{
			label: m.group_interchange(),
			icon: 'link',
			disabled: state.selectedStationIds.length < 2,
			action: async () => {
				const idsToGroup = state.selectedStationIds.includes(stationId)
					? state.selectedStationIds
					: [...state.selectedStationIds, stationId];
				await EditorService.groupStationsAsInterchange(state, idsToGroup);
			}
		},
		{
			label: m.ungroup_interchange(),
			icon: 'link_off',
			disabled: (() => {
				const ids = state.selectedStationIds.includes(stationId)
					? state.selectedStationIds
					: [stationId];
				return !ids.some(
					(sid) => findStationInterchangeGroups(state.interchangeGroups, sid).length > 0
				);
			})(),
			action: async () => {
				const idsToUngroup = state.selectedStationIds.includes(stationId)
					? state.selectedStationIds
					: [stationId];
				await EditorService.ungroupStationsFromInterchange(state, idsToUngroup);
			}
		}
	];
}

export function buildLineContextItems(
	state: EditorState,
	lineId: number,
	rawX: number,
	rawY: number,
	onSelectLine: (id: number) => void
): ContextMenuItem[] {
	return [
		{ label: m.edit_line(), icon: 'edit', action: () => onSelectLine(lineId) },
		{ separator: true, label: '', action: () => {} },
		{
			label: m.add_anchor(),
			icon: 'anchor',
			action: () => addAnchorOnLine(state, rawX, rawY, lineId)
		},
		{
			label: m.delete_line(),
			icon: 'delete',
			action: () => {
				state.lineToDelete = lineId;
				state.deleteLineOpen = true;
			}
		}
	];
}

export function buildAnchorContextItems(state: EditorState, anchorId: number): ContextMenuItem[] {
	return [
		{
			label: m.edit_anchor(),
			icon: 'edit',
			action: () => {
				state.setAnchorSelection(anchorId);
				state.rightTab = 'station';
			}
		},
		{ separator: true, label: '', action: () => {} },
		{
			label: m.delete_anchor(),
			icon: 'delete',
			action: () => {
				state.anchorToDelete = anchorId;
				state.deleteAnchorOpen = true;
			}
		}
	];
}

export function handlePlanContextMenu(params: {
	e: MouseEvent;
	svgEl: SVGSVGElement;
	state: EditorState;
	tunnels: Map<string, Tunnel>;
	showMenu: (e: MouseEvent, items: ContextMenuItem[]) => void;
	onSelectLine: (id: number) => void;
	onAddStationAtPos: (x: number, y: number) => void;
	onSetContextStationId: (id: number) => void;
}): void {
	const {
		e,
		svgEl,
		state,
		tunnels,
		showMenu,
		onSelectLine,
		onAddStationAtPos,
		onSetContextStationId
	} = params;
	e.preventDefault();
	const target = e.target as SVGElement;

	if (target.tagName === 'polygon' && target.closest('[data-anchor-id]')) {
		const anchorId = Number(target.getAttribute('data-anchor-id'));
		if (!state.anchorPoints.some((a) => a.id === anchorId)) return;
		state.setAnchorSelection(anchorId);
		showMenu(e, buildAnchorContextItems(state, anchorId));
		return;
	}

	if (target.tagName === 'circle') {
		const cornerEl = target.closest('[data-corner-key]');
		if (cornerEl) {
			const key = cornerEl.getAttribute('data-corner-key');
			if (key) {
				state.selectSegment({ kind: 'corner', key });
				state.rightTab = 'segment';
				return;
			}
		}
	}

	if (
		(target.tagName === 'circle' || target.tagName === 'path') &&
		target.hasAttribute('data-station-id')
	) {
		const stationId = Number(target.getAttribute('data-station-id'));
		if (!state.stationMap.has(stationId)) return;
		onSetContextStationId(stationId);
		showMenu(e, buildStationContextMenu(state, stationId));
		return;
	}

	const interchangeEl = target.closest('[data-interchange-group-id]');
	if (interchangeEl) {
		const groupId = Number(interchangeEl.getAttribute('data-interchange-group-id'));
		if (Number.isFinite(groupId)) {
			state.selectInterchangeGroup(groupId);
			return;
		}
	}

	const tunnelEl = target.closest('[data-tunnel-key]');
	if (tunnelEl) {
		const key = tunnelEl.getAttribute('data-tunnel-key');
		const tunnel = key ? tunnels.get(key) : undefined;
		if (tunnel) {
			const rawPos = screenToSvgRaw(e, svgEl);
			const single = tunnelSingleLine(tunnel);
			if (single != null && isClickOnLineStroke(e, svgEl, state, tunnel, single)) {
				onSelectLine(single);
				showMenu(e, buildLineContextItems(state, single, rawPos.x, rawPos.y, onSelectLine));
				return;
			}
			state.selectSegment({ kind: 'tunnel', key: tunnel.key });
			state.rightTab = 'segment';
			const items: ContextMenuItem[] = [
				{
					label: m.tunnel_arrangement(),
					icon: 'linear_scale',
					action: () => {
						state.selectSegment({ kind: 'tunnel', key: tunnel.key });
						state.rightTab = 'segment';
					}
				}
			];
			if (single != null) {
				items.push(
					{ separator: true, label: '', action: () => {} },
					{
						label: m.add_anchor(),
						icon: 'anchor',
						action: () => addAnchorOnLine(state, rawPos.x, rawPos.y, single)
					}
				);
			}
			showMenu(e, items);
			return;
		}
	}

	if (target.tagName === 'path' && target.closest('[data-line]')) {
		const lineId = Number(target.closest('[data-line]')?.getAttribute('data-line'));
		onSelectLine(lineId);
		const rawPos = screenToSvgRaw(e, svgEl);
		showMenu(e, buildLineContextItems(state, lineId, rawPos.x, rawPos.y, onSelectLine));
	} else {
		const pos = screenToSvg(e, svgEl);
		showMenu(e, [
			{
				label: m.add_station(),
				icon: 'add_location',
				action: () => onAddStationAtPos(pos.x, pos.y)
			},
			{ separator: true, label: '', action: () => {} },
			{
				label: m.deselect_all(),
				icon: 'close',
				action: () => EditorService.deselectAll(state)
			}
		]);
	}
}
