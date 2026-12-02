import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import type { EditorState } from '$lib/store/editor.svelte';
import type { Station, ViewStation } from '$lib/types';
import { db } from './Database';
import { StationService } from './StationService';
import { LineService } from './LineService';
import { ViewService } from './ViewService';
import { TunnelOrderService } from './TunnelOrderService';
import { TunnelSpacingService } from './TunnelSpacingService';
import { CornerRadiusService } from './CornerRadiusService';
import { InterchangeGroupService } from './InterchangeGroupService';
import { ViewStationService } from './ViewStationService';
import { AnchorPointService } from './AnchorPointService';
import { EditorInterchangeService } from './EditorInterchangeService';
import { distToSegment } from '$lib/utils/schematic';

export class EditorService {
	static async reloadAll(state: EditorState): Promise<void> {
		await state.loadTransitTypes();
		await state.loadLines();
		await state.loadStations();
		await state.loadRoutePoints();
		await state.loadAnchorPoints(state.activeViewId ?? undefined);
		await state.loadViews();
		if (state.activeViewId !== null) {
			state.viewStations = await ViewStationService.getForView(state.activeViewId);
		} else {
			state.viewStations = [];
		}
		await state.loadTunnelOrders();
		await state.loadTunnelSpacings();
		await state.loadCornerRadii();
		await state.loadInterchangeGroups();
	}

	static async switchToView(state: EditorState, viewId: number | null): Promise<void> {
		await state.flushSpacingWrites();
		await state.flushRadiusWrites();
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

	static async createView(state: EditorState, name: string): Promise<number> {
		const projectId = state.project?.id;
		if (!projectId) throw new Error('No project loaded');
		await state.flushSpacingWrites();
		await state.flushRadiusWrites();

		const hiddenLineIds = [...state.effectiveHiddenLineIds];
		const hiddenStationIds = [...(state.activeView?.hiddenStationIds ?? [])];
		const lineIds = state.lines.map((l) => l.id).filter((id): id is number => id != null);
		const sourceViewId = state.activeViewId ?? undefined;

		const viewId = await db.transaction(
			'rw',
			[
				db.views,
				db.viewStations,
				db.anchorPoints,
				db.tunnelOrders,
				db.tunnelSpacings,
				db.cornerRadii,
				db.interchangeGroups,
				db.stations
			],
			async () => {
				const newViewId = await ViewService.create(
					projectId,
					name,
					hiddenLineIds,
					hiddenStationIds
				);

				for (const s of state.stations) {
					if (!s.id) continue;
					const pos = state.stationPosition(s);
					await ViewStationService.updateViewStation(newViewId, s.id, {
						schematicX: pos.x,
						schematicY: pos.y,
						labelDirection: state.stationLabelDirection(s),
						labelAnchor: state.stationLabelAnchor(s),
						subtitleAlign: state.stationSubtitleAlign(s),
						anchorDx: state.stationAnchorDx(s),
						anchorDy: state.stationAnchorDy(s),
						interchangeBadgeMode: state.stationInterchangeBadgeMode(s),
						interchangeBadgeDirection: state.stationInterchangeBadgeDirection(s),
						hiddenInterchangeLineIds: [...state.stationHiddenInterchangeLineIds(s)]
					});
				}

				const sourceAnchors = await AnchorPointService.getForLines(lineIds, sourceViewId);
				for (const ap of sourceAnchors) {
					await AnchorPointService.create(
						ap.lineId,
						ap.schematicX,
						ap.schematicY,
						ap.order,
						newViewId
					);
				}

				const sourceOrders =
					sourceViewId !== undefined
						? await TunnelOrderService.getForView(projectId, sourceViewId)
						: await TunnelOrderService.getGlobal(projectId);
				for (const entry of sourceOrders) {
					await TunnelOrderService.set(projectId, entry.tunnelKey, entry.lineIds, newViewId);
				}

				const sourceSpacings =
					sourceViewId !== undefined
						? await TunnelSpacingService.getForView(projectId, sourceViewId)
						: await TunnelSpacingService.getGlobal(projectId);
				for (const entry of sourceSpacings) {
					await TunnelSpacingService.set(projectId, entry.tunnelKey, entry.spacing, newViewId);
				}

				const sourceCorners =
					sourceViewId !== undefined
						? await CornerRadiusService.getForView(projectId, sourceViewId)
						: await CornerRadiusService.getGlobal(projectId);
				for (const entry of sourceCorners) {
					await CornerRadiusService.set(projectId, entry.cornerKey, entry.radius, newViewId);
				}

				await InterchangeGroupService.cloneGlobalToView(projectId, newViewId);
				return newViewId;
			}
		);

		await state.loadViews();
		await this.switchToView(state, viewId);
		return viewId;
	}

	static async deleteView(state: EditorState, viewId: number): Promise<void> {
		await db.transaction(
			'rw',
			[
				db.anchorPoints,
				db.views,
				db.viewStations,
				db.tunnelOrders,
				db.tunnelSpacings,
				db.cornerRadii,
				db.interchangeGroups
			],
			async () => {
				await AnchorPointService.deleteForView(viewId);
				await ViewService.delete(viewId);
				await TunnelOrderService.removeForView(viewId);
				await TunnelSpacingService.removeForView(viewId);
				await CornerRadiusService.removeForView(viewId);
				await InterchangeGroupService.removeForView(viewId);
			}
		);
		if (state.activeViewId === viewId) {
			state.activeViewId = null;
			state.viewStations = [];
		}
		await state.loadViews();
	}

	static applyViewStationsInMemory(
		state: EditorState,
		viewId: number,
		ids: number[],
		updates: Partial<ViewStation>
	) {
		const additions: ViewStation[] = [];
		for (const sid of ids) {
			const existing = state.viewStations.find(
				(vs) => vs.viewId === viewId && vs.stationId === sid
			);
			if (existing) {
				Object.assign(existing, updates);
			} else {
				const station = state.stations.find((s) => s.id === sid);
				if (station) {
					additions.push({
						id: undefined,
						viewId,
						stationId: sid,
						schematicX: updates.schematicX ?? station.schematicX,
						schematicY: updates.schematicY ?? station.schematicY,
						...updates
					} as ViewStation);
				}
			}
		}
		if (additions.length > 0) {
			state.viewStations = [...state.viewStations, ...additions];
		}
	}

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
			const changes: Record<string, unknown> = { schematicX, schematicY };
			if (labelDirection !== undefined) changes.labelDirection = labelDirection;
			if (labelAnchor !== undefined) changes.labelAnchor = labelAnchor;
			if (subtitleAlign !== undefined) changes.subtitleAlign = subtitleAlign;
			if (anchorDx !== undefined) changes.anchorDx = anchorDx;
			if (anchorDy !== undefined) changes.anchorDy = anchorDy;

			if (state.isGlobalView) {
				await StationService.updateStation(stationId, changes as Partial<Station>);
				const st = state.stations.find((s) => s.id === stationId);
				if (st) Object.assign(st, changes);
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
				this.applyViewStationsInMemory(
					state,
					state.activeViewId,
					[stationId],
					changes as Partial<ViewStation>
				);
			}
		} catch (err) {
			console.error('EditorService.updateViewStationPosition failed', err);
		}
	}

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

	static async deleteStation(state: EditorState, id: number): Promise<void> {
		await this.deleteStations(state, [id]);
	}

	static async deleteStations(state: EditorState, ids: number[]): Promise<void> {
		if (ids.length === 0) return;
		await StationService.deleteStations(ids);
		state.clearSelection();
		await state.loadStations();
		await state.loadRoutePoints();
		await state.loadViews();
		if (state.activeViewId !== null) {
			state.viewStations = await ViewStationService.getForView(state.activeViewId);
		}
		await state.loadInterchangeGroups();
	}

	static async deleteLine(state: EditorState, id: number): Promise<void> {
		await LineService.deleteLine(id);
		if (state.selectedLineId === id) state.selectedLineId = null;
		await state.loadLines();
		await state.loadRoutePoints();
		await state.loadAnchorPoints(state.activeViewId ?? undefined);
		await state.loadViews();
		if (state.activeViewId !== null) {
			state.viewStations = await ViewStationService.getForView(state.activeViewId);
		}
		await state.loadTunnelOrders();
	}

	static async reorderLineStations(
		state: EditorState,
		lineId: number | undefined,
		items: { id?: number; stationId: number }[]
	): Promise<void> {
		const rpUpdates = items
			.map((item, idx) => (item.id !== undefined ? { id: item.id, order: idx } : null))
			.filter((u): u is { id: number; order: number } => u !== null);
		await StationService.updateRoutePointOrders(rpUpdates);

		if (lineId != null && items.length >= 2) {
			const anchors = await AnchorPointService.getForLine(lineId, state.activeViewId ?? undefined);
			const stationIds = items
				.map((item) => item.stationId)
				.filter((sid): sid is number => sid != null);
			const segAnchors = new SvelteMap<number, typeof anchors>();
			for (const ap of anchors) {
				let bestSeg = -1;
				let bestDist = Infinity;
				for (let i = 0; i < stationIds.length - 1; i++) {
					const stA = state.stationMap.get(stationIds[i]);
					const stB = state.stationMap.get(stationIds[i + 1]);
					if (!stA || !stB) continue;
					const posA = state.stationPosition(stA);
					const posB = state.stationPosition(stB);
					const dist = distToSegment(ap.schematicX, ap.schematicY, posA.x, posA.y, posB.x, posB.y);
					if (dist < bestDist) {
						bestSeg = i;
						bestDist = dist;
					}
				}
				if (bestSeg >= 0) {
					if (!segAnchors.has(bestSeg)) segAnchors.set(bestSeg, []);
					segAnchors.get(bestSeg)!.push(ap);
				}
			}
			const anchorUpdates: { id: number; order: number }[] = [];
			for (const [segIdx, group] of segAnchors) {
				group.sort((a, b) => a.order - b.order);
				for (let i = 0; i < group.length; i++) {
					if (group[i].id != null) {
						anchorUpdates.push({ id: group[i].id!, order: segIdx + (i + 1) / (group.length + 1) });
					}
				}
			}
			await AnchorPointService.updateOrders(anchorUpdates);
		}
		await state.loadRoutePoints();
		await state.loadAnchorPoints(state.activeViewId ?? undefined);
	}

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

	static async deleteAnchor(state: EditorState, id: number): Promise<void> {
		await AnchorPointService.delete(id);
		state.clearAnchorSelection();
		await state.loadAnchorPoints(state.activeViewId ?? undefined);
	}

	static createInterchangeGroup =
		EditorInterchangeService.createInterchangeGroup.bind(EditorInterchangeService);
	static addStationToInterchange =
		EditorInterchangeService.addStationToInterchange.bind(EditorInterchangeService);
	static removeStationFromInterchange =
		EditorInterchangeService.removeStationFromInterchange.bind(EditorInterchangeService);
	static nestInterchangeGroup =
		EditorInterchangeService.nestInterchangeGroup.bind(EditorInterchangeService);
	static unnestInterchangeGroup =
		EditorInterchangeService.unnestInterchangeGroup.bind(EditorInterchangeService);
	static setInterchangeStyle =
		EditorInterchangeService.setInterchangeStyle.bind(EditorInterchangeService);
	static setInterchangeName =
		EditorInterchangeService.setInterchangeName.bind(EditorInterchangeService);
	static toggleInterchangeStationLabel =
		EditorInterchangeService.toggleInterchangeStationLabel.bind(EditorInterchangeService);
	static deleteInterchangeGroup =
		EditorInterchangeService.deleteInterchangeGroup.bind(EditorInterchangeService);
	static groupStationsAsInterchange =
		EditorInterchangeService.groupStationsAsInterchange.bind(EditorInterchangeService);
	static ungroupStationsFromInterchange =
		EditorInterchangeService.ungroupStationsFromInterchange.bind(EditorInterchangeService);

	static deselectAll(state: EditorState) {
		state.selectedLineId = null;
		state.clearSelection();
		state.clearSegmentSelection();
		state.selectedInterchangeGroupId = null;
		state.setHovered(null);
		state.selectedTransitTypeId = null;
	}
}
