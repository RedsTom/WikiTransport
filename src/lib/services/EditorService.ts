import { SvelteSet } from 'svelte/reactivity';
import type { EditorState } from '$lib/store/editor.svelte';
import type { InterchangeStyle, Station, ViewStation } from '$lib/types';
import { StationService } from './StationService';
import { LineService } from './LineService';
import { ViewService } from './ViewService';
import { TunnelOrderService } from './TunnelOrderService';
import { TunnelSpacingService } from './TunnelSpacingService';
import { CornerRadiusService } from './CornerRadiusService';
import { InterchangeGroupService } from './InterchangeGroupService';
import { ViewStationService } from './ViewStationService';
import { AnchorPointService } from './AnchorPointService';
import { wouldCreateInterchangeCycle } from '$lib/utils/interchange-links';

/**
 * Orchestrates multi-entity business operations on the editor state.
 * Keeps the store focused on state management and derived values.
 */
export class EditorService {
	/**
	 * Load all data for a project: transit types, lines, stations, route points, anchors, and views.
	 */
	static async reloadAll(state: EditorState): Promise<void> {
		await state.loadTransitTypes();
		await state.loadLines();
		await state.loadStations();
		await state.loadRoutePoints();
		await state.loadAnchorPoints(state.activeViewId ?? undefined);
		await state.loadViews();
		await state.loadTunnelOrders();
		await state.loadTunnelSpacings();
		await state.loadCornerRadii();
		await state.loadInterchangeGroups();
	}

	/**
	 * Switch the active view and load its view stations and anchors.
	 */
	static async switchToView(state: EditorState, viewId: number | null): Promise<void> {
		state.activeViewId = viewId;
		if (viewId !== null) {
			state.viewStations = await ViewStationService.getForView(viewId);
		} else {
			state.viewStations = [];
		}
		await state.loadAnchorPoints(viewId ?? undefined);
		await state.loadTunnelOrders();
		await state.loadTunnelSpacings();
		await state.loadCornerRadii();
		await state.loadInterchangeGroups();
	}

	/**
	 * Create a new view by cloning the current state (stations, anchors, visibility).
	 */
	static async createView(state: EditorState, name: string): Promise<number> {
		const projectId = state.project?.id;
		if (!projectId) throw new Error('No project loaded');
		const hiddenLineIds = [...state.effectiveHiddenLineIds];
		const viewId = await ViewService.create(projectId, name, hiddenLineIds, []);

		for (const s of state.stations) {
			if (!s.id) continue;
			await ViewStationService.setPosition(
				viewId,
				s.id,
				s.schematicX,
				s.schematicY,
				s.labelDirection,
				s.labelAnchor,
				s.subtitleAlign,
				s.anchorDx,
				s.anchorDy
			);
		}

		const globalAnchors = await AnchorPointService.getAllForView();
		for (const ap of globalAnchors) {
			await AnchorPointService.create(ap.lineId, ap.schematicX, ap.schematicY, ap.order, viewId);
		}

		const globalOrders = await TunnelOrderService.getGlobal(projectId);
		for (const entry of globalOrders) {
			await TunnelOrderService.set(projectId, entry.tunnelKey, entry.lineIds, viewId);
		}

		const globalSpacings = await TunnelSpacingService.getGlobal(projectId);
		for (const entry of globalSpacings) {
			await TunnelSpacingService.set(projectId, entry.tunnelKey, entry.spacing, viewId);
		}

		const globalCorners = await CornerRadiusService.getGlobal(projectId);
		for (const entry of globalCorners) {
			await CornerRadiusService.set(projectId, entry.cornerKey, entry.radius, viewId);
		}

		await InterchangeGroupService.cloneGlobalToView(projectId, viewId);

		await state.loadViews();
		await this.switchToView(state, viewId);
		return viewId;
	}

	/**
	 * Delete a view and clean up associated anchor points and view stations.
	 */
	static async deleteView(state: EditorState, viewId: number): Promise<void> {
		await AnchorPointService.deleteForView(viewId);
		await ViewService.delete(viewId);
		await TunnelOrderService.removeForView(viewId);
		await TunnelSpacingService.removeForView(viewId);
		await CornerRadiusService.removeForView(viewId);
		await InterchangeGroupService.removeForView(viewId);
		if (state.activeViewId === viewId) {
			state.activeViewId = null;
			state.viewStations = [];
		}
		await state.loadViews();
	}

	/**
	 * Update a station's position (and optional properties) in either global or view mode.
	 */
	static async updateViewStationPosition(
		state: EditorState,
		stationId: number,
		schematicX: number,
		schematicY: number,
		labelDirection?: string,
		labelAnchor?: string,
		subtitleAlign?: string,
		anchorDx?: number,
		anchorDy?: number
	) {
		try {
			if (state.isGlobalView) {
				const changes: Record<string, unknown> = { schematicX, schematicY };
				if (labelDirection !== undefined) changes.labelDirection = labelDirection;
				if (labelAnchor !== undefined) changes.labelAnchor = labelAnchor;
				if (subtitleAlign !== undefined) changes.subtitleAlign = subtitleAlign;
				if (anchorDx !== undefined) changes.anchorDx = anchorDx;
				if (anchorDy !== undefined) changes.anchorDy = anchorDy;
				await StationService.updateStation(stationId, changes as Partial<Station>);
				const st = state.stations.find((s) => s.id === stationId);
				if (st) {
					st.schematicX = schematicX;
					st.schematicY = schematicY;
					if (labelDirection !== undefined) st.labelDirection = labelDirection;
					if (labelAnchor !== undefined) st.labelAnchor = labelAnchor;
					if (subtitleAlign !== undefined) st.subtitleAlign = subtitleAlign;
					if (anchorDx !== undefined) st.anchorDx = anchorDx;
					if (anchorDy !== undefined) st.anchorDy = anchorDy;
				}
			} else if (state.activeViewId !== null) {
				await ViewStationService.setPosition(
					state.activeViewId,
					stationId,
					schematicX,
					schematicY,
					labelDirection,
					labelAnchor,
					subtitleAlign,
					anchorDx,
					anchorDy
				);
				const existing = state.viewStations.find(
					(vs) => vs.viewId === state.activeViewId && vs.stationId === stationId
				);
				const vsUpdates: Record<string, unknown> = { schematicX, schematicY };
				if (labelDirection !== undefined) vsUpdates.labelDirection = labelDirection;
				if (labelAnchor !== undefined) vsUpdates.labelAnchor = labelAnchor;
				if (subtitleAlign !== undefined) vsUpdates.subtitleAlign = subtitleAlign;
				if (anchorDx !== undefined) vsUpdates.anchorDx = anchorDx;
				if (anchorDy !== undefined) vsUpdates.anchorDy = anchorDy;
				if (existing) {
					Object.assign(existing, vsUpdates);
				} else {
					state.viewStations = [
						...state.viewStations,
						{
							id: undefined,
							viewId: state.activeViewId,
							stationId,
							...vsUpdates
						} as unknown as ViewStation
					];
				}
			}
		} catch (err) {
			console.error('EditorService.updateViewStationPosition failed', err);
		}
	}

	/**
	 * Toggle line visibility in either global or view mode.
	 */
	static async toggleLineVisibility(state: EditorState, id: number) {
		if (state.isGlobalView) {
			const next = new SvelteSet(state.hiddenLineIds);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			state.hiddenLineIds = next;
		} else {
			const view = state.activeView;
			if (!view) return;
			const ids = view.hiddenLineIds.includes(id)
				? view.hiddenLineIds.filter((x) => x !== id)
				: [...view.hiddenLineIds, id];
			view.hiddenLineIds = ids;
			try {
				await ViewService.update(view.id!, { hiddenLineIds: ids });
			} catch (err) {
				console.error('toggleLineVisibility failed', err);
			}
		}
	}

	/**
	 * Delete a station and reset selection.
	 */
	static async deleteStation(state: EditorState, id: number): Promise<void> {
		await StationService.deleteStation(id);
		if (state.project?.id != null) {
			await InterchangeGroupService.removeStationFromAll(state.project.id, id);
		}
		state.clearSelection();
		await state.loadStations();
		await state.loadRoutePoints();
		await state.loadInterchangeGroups();
	}

	/**
	 * Delete a line and reset selection.
	 */
	static async deleteLine(state: EditorState, id: number): Promise<void> {
		await LineService.deleteLine(id);
		state.selectedLineId = null;
		await state.loadLines();
		await state.loadRoutePoints();
	}

	/**
	 * Update an anchor point's position and reload.
	 */
	static async updateAnchorPosition(
		state: EditorState,
		id: number,
		schematicX: number,
		schematicY: number
	) {
		await AnchorPointService.update(id, { schematicX, schematicY });
		const anchor = state.anchorPoints.find((a) => a.id === id);
		if (anchor) {
			anchor.schematicX = schematicX;
			anchor.schematicY = schematicY;
		}
	}

	/**
	 * Delete an anchor point and reset selection.
	 */
	static async deleteAnchor(state: EditorState, id: number): Promise<void> {
		await AnchorPointService.delete(id);
		state.clearAnchorSelection();
		await state.loadAnchorPoints(state.activeViewId ?? undefined);
	}

	static async createInterchangeGroup(
		state: EditorState,
		stationIds: number[],
		options?: { name?: string; style?: InterchangeStyle; childGroupIds?: number[] }
	): Promise<number | null> {
		const projectId = state.project?.id;
		if (!projectId) return null;
		const viewId = state.isGlobalView ? undefined : (state.activeViewId ?? undefined);
		const id = await InterchangeGroupService.create(projectId, stationIds, {
			viewId,
			name: options?.name,
			style: options?.style ?? 'narrow',
			childGroupIds: options?.childGroupIds ?? []
		});
		await state.loadInterchangeGroups();
		state.selectInterchangeGroup(id);
		return id;
	}

	static async addStationToInterchange(
		state: EditorState,
		groupId: number,
		stationId: number
	): Promise<void> {
		const group = state.interchangeGroupMap.get(groupId);
		if (!group || group.stationIds.includes(stationId)) return;
		await InterchangeGroupService.update(groupId, {
			stationIds: [...group.stationIds, stationId]
		});
		await state.loadInterchangeGroups();
	}

	static async removeStationFromInterchange(
		state: EditorState,
		groupId: number,
		stationId: number
	): Promise<void> {
		const group = state.interchangeGroupMap.get(groupId);
		if (!group) return;
		await InterchangeGroupService.update(groupId, {
			stationIds: group.stationIds.filter((sid) => sid !== stationId),
			hiddenLabelStationIds: group.hiddenLabelStationIds.filter((sid) => sid !== stationId)
		});
		await state.loadInterchangeGroups();
	}

	static async nestInterchangeGroup(
		state: EditorState,
		parentId: number,
		childId: number
	): Promise<void> {
		const parent = state.interchangeGroupMap.get(parentId);
		if (!parent || parent.childGroupIds.includes(childId)) return;
		if (wouldCreateInterchangeCycle(state.interchangeGroups, parentId, childId)) return;
		await InterchangeGroupService.update(parentId, {
			childGroupIds: [...parent.childGroupIds, childId]
		});
		await state.loadInterchangeGroups();
	}

	static async unnestInterchangeGroup(
		state: EditorState,
		parentId: number,
		childId: number
	): Promise<void> {
		const parent = state.interchangeGroupMap.get(parentId);
		if (!parent) return;
		await InterchangeGroupService.update(parentId, {
			childGroupIds: parent.childGroupIds.filter((cid) => cid !== childId)
		});
		await state.loadInterchangeGroups();
	}

	static async setInterchangeStyle(
		state: EditorState,
		groupId: number,
		style: InterchangeStyle
	): Promise<void> {
		await InterchangeGroupService.update(groupId, { style });
		await state.loadInterchangeGroups();
	}

	static async setInterchangeName(
		state: EditorState,
		groupId: number,
		name: string
	): Promise<void> {
		await InterchangeGroupService.update(groupId, { name: name.trim() || undefined });
		await state.loadInterchangeGroups();
	}

	static async toggleInterchangeStationLabel(
		state: EditorState,
		groupId: number,
		stationId: number
	): Promise<void> {
		const group = state.interchangeGroupMap.get(groupId);
		if (!group) return;
		const isHidden = group.hiddenLabelStationIds.includes(stationId);
		const next = isHidden
			? group.hiddenLabelStationIds.filter((sid) => sid !== stationId)
			: [...group.hiddenLabelStationIds, stationId];
		await InterchangeGroupService.update(groupId, { hiddenLabelStationIds: next });
		await state.loadInterchangeGroups();
	}

	static async deleteInterchangeGroup(state: EditorState, groupId: number): Promise<void> {
		await InterchangeGroupService.delete(groupId);
		if (state.selectedInterchangeGroupId === groupId) {
			state.selectedInterchangeGroupId = null;
			if (state.rightTab === 'interchange') state.rightTab = null;
		}
		await state.loadInterchangeGroups();
	}

	static async groupStationsAsInterchange(state: EditorState, stationIds: number[]): Promise<void> {
		const uniqueIds = [...new Set(stationIds)];
		if (uniqueIds.length < 2) return;
		await this.createInterchangeGroup(state, uniqueIds);
	}

	static async ungroupStationsFromInterchange(
		state: EditorState,
		stationIds: number[]
	): Promise<void> {
		const idSet = new Set(stationIds);
		for (const g of state.interchangeGroups) {
			if (g.id == null) continue;
			if (!g.stationIds.some((sid) => idSet.has(sid))) continue;
			const nextStations = g.stationIds.filter((sid) => !idSet.has(sid));
			const nextHidden = g.hiddenLabelStationIds.filter((sid) => !idSet.has(sid));
			if (nextStations.length + g.childGroupIds.length < 2) {
				await InterchangeGroupService.delete(g.id);
				if (state.selectedInterchangeGroupId === g.id) {
					state.selectedInterchangeGroupId = null;
				}
			} else {
				await InterchangeGroupService.update(g.id, {
					stationIds: nextStations,
					hiddenLabelStationIds: nextHidden
				});
			}
		}
		await state.loadInterchangeGroups();
	}

	/**
	 * Deselect all selected entities.
	 */
	static deselectAll(state: EditorState) {
		state.selectedLineId = null;
		state.clearSelection();
		state.clearSegmentSelection();
		state.selectedInterchangeGroupId = null;
		state.setHovered(null);
		state.selectedTransitTypeId = null;
	}
}
