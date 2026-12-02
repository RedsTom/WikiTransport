import { ProjectService } from './ProjectService';
import { LineService } from './LineService';
import { StationService } from './StationService';
import { TransitTypeService } from './TransitTypeService';
import { AnchorPointService } from './AnchorPointService';
import { ViewService } from './ViewService';
import { ViewStationService } from './ViewStationService';
import { TunnelOrderService } from './TunnelOrderService';
import { TunnelSpacingService } from './TunnelSpacingService';
import { CornerRadiusService } from './CornerRadiusService';
import { InterchangeGroupService } from './InterchangeGroupService';
import { stationPos, type ExportData } from '$lib/utils/svg-export';
import { computeSegmentUniverse } from '$lib/utils/schematic';
import type { InterchangeGroup, View, ViewStation } from '$lib/types';

export class ExportDataService {
	static async loadForExport(
		projectId: number,
		viewParam: string
	): Promise<{ exportData: ExportData; activeView: View | null } | null> {
		const project = await ProjectService.getProject(projectId);
		if (!project?.id) return null;

		const isGlobal = viewParam === 'global';
		const [lines, stations, transitTypes] = await Promise.all([
			LineService.getLines(project.id),
			StationService.getStations(project.id),
			TransitTypeService.getTypes(project.id)
		]);

		const lineIds = lines.map((l) => l.id).filter((id): id is number => id != null);
		const routePoints = await StationService.getRoutePointsForLines(lineIds);

		let activeView: View | null = null;
		let hiddenLineIds: number[] = [];
		let explicitHiddenStationIds: number[] = [];
		let viewStations: ViewStation[] = [];

		if (!isGlobal) {
			const views = await ViewService.getForProject(project.id);
			const vId = Number(viewParam);
			activeView = views.find((v) => v.id === vId) ?? null;
			if (activeView?.id != null) {
				hiddenLineIds = activeView.hiddenLineIds ?? [];
				explicitHiddenStationIds = activeView.hiddenStationIds ?? [];
				viewStations = await ViewStationService.getForView(activeView.id);
			}
		}

		const tunnelScopeViewId = isGlobal ? undefined : (activeView?.id ?? undefined);
		const anchorPoints =
			isGlobal || activeView
				? await AnchorPointService.getForLines(lineIds, tunnelScopeViewId)
				: [];

		const hiddenLineSet = new Set(hiddenLineIds);
		const hiddenStationIds: number[] = [...explicitHiddenStationIds];
		for (const st of stations) {
			if (!st.id || explicitHiddenStationIds.includes(st.id)) continue;
			const servingLineIds = routePoints
				.filter((rp) => rp.stationId === st.id)
				.map((rp) => rp.lineId);
			if (servingLineIds.length > 0 && servingLineIds.every((lid) => hiddenLineSet.has(lid))) {
				hiddenStationIds.push(st.id);
			}
		}

		const positionOf = (id: number) => {
			const s = stations.find((st) => st.id === id);
			return s ? stationPos(s, viewStations, isGlobal) : null;
		};
		const universe = computeSegmentUniverse(lines, routePoints, anchorPoints, positionOf);
		const liveLineIds = new Set(lineIds);
		const tunnelOrder: Record<string, number[]> = {};
		const tunnelSpacings: Record<string, number> = {};
		const cornerRadii: Record<string, number> = {};
		let interchangeGroups: InterchangeGroup[] = [];
		let linkedInterchangeGroups: InterchangeGroup[] = [];

		if (isGlobal || activeView) {
			const [orderRows, spacingRows, radiusRows, globalGroups] = await Promise.all([
				tunnelScopeViewId != null
					? TunnelOrderService.getForView(project.id, tunnelScopeViewId)
					: TunnelOrderService.getGlobal(project.id),
				tunnelScopeViewId != null
					? TunnelSpacingService.getForView(project.id, tunnelScopeViewId)
					: TunnelSpacingService.getGlobal(project.id),
				tunnelScopeViewId != null
					? CornerRadiusService.getForView(project.id, tunnelScopeViewId)
					: CornerRadiusService.getGlobal(project.id),
				InterchangeGroupService.getGlobal(project.id)
			]);

			for (const e of orderRows) {
				if (universe.tunnelKeys.has(e.tunnelKey)) {
					tunnelOrder[e.tunnelKey] = e.lineIds.filter((id) => liveLineIds.has(id));
				}
			}
			for (const e of spacingRows) {
				if (universe.tunnelKeys.has(e.tunnelKey)) {
					tunnelSpacings[e.tunnelKey] = e.spacing;
				}
			}
			for (const e of radiusRows) {
				if (universe.cornerKeys.has(e.cornerKey)) {
					cornerRadii[e.cornerKey] = e.radius;
				}
			}

			if (tunnelScopeViewId != null) {
				const viewGroups = await InterchangeGroupService.getForView(project.id, tunnelScopeViewId);
				interchangeGroups = viewGroups.length > 0 ? viewGroups : globalGroups;
				linkedInterchangeGroups = [...globalGroups, ...viewGroups];
			} else {
				interchangeGroups = globalGroups;
				linkedInterchangeGroups = globalGroups;
			}
		}

		return {
			activeView,
			exportData: {
				project,
				lines,
				stations,
				routePoints,
				anchorPoints,
				transitTypes,
				viewStations,
				hiddenLineIds,
				hiddenStationIds,
				tunnelOrder,
				tunnelSpacings,
				cornerRadii,
				interchangeGroups,
				linkedInterchangeGroups
			}
		};
	}
}
