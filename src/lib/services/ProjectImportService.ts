import { db } from './Database';
import { ProjectService } from './ProjectService';
import { remapSegmentKey } from '$lib/utils/tunnel-identity';
import { wouldCreateInterchangeCycle } from '$lib/utils/interchange-links';
import {
	sanitizeColor,
	sanitizeDashPattern,
	sanitizeIcon,
	finiteOr,
	readJsonFile,
	loadProjectZip,
	type RawProjectJson,
	type RawTransitTypeJson,
	type RawStationJson,
	type RawLineJson,
	type RawRoutePointJson,
	type RawAnchorPointJson,
	type RawViewJson,
	type RawViewStationJson,
	type RawInterchangeGroupJson
} from './project-import-helpers';
import type {
	Project,
	TransitType,
	Station,
	Line,
	RoutePoint,
	AnchorPoint,
	View,
	ViewStation,
	TunnelOrderEntry,
	TunnelSpacingEntry,
	CornerRadiusEntry,
	InterchangeGroup
} from '../types';

export class ProjectImportService {
	static async previewProject(buffer: ArrayBuffer): Promise<{ name: string; city: string }> {
		const zip = await loadProjectZip(buffer);
		const raw = await readJsonFile<RawProjectJson>(zip, 'project.json');
		return {
			name: typeof raw.name === 'string' ? raw.name : '',
			city: typeof raw.city === 'string' ? raw.city : ''
		};
	}

	static async importProject(
		buffer: ArrayBuffer,
		mode: 'new' | 'update',
		targetProjectId?: number,
		overrides?: { name?: string; city?: string }
	): Promise<number> {
		const zip = await loadProjectZip(buffer);

		const [
			rawProject,
			rawTransitTypes,
			rawStations,
			rawLines,
			rawRoutePoints,
			rawAnchorPoints,
			rawViews,
			rawViewStations,
			rawTunnelOrders,
			rawCornerRadii,
			rawTunnelSpacings,
			rawInterchangeGroups
		] = await Promise.all([
			readJsonFile<RawProjectJson>(zip, 'project.json'),
			readJsonFile<RawTransitTypeJson[]>(zip, 'transitTypes.json'),
			readJsonFile<RawStationJson[]>(zip, 'stations.json'),
			readJsonFile<RawLineJson[]>(zip, 'lines.json'),
			readJsonFile<RawRoutePointJson[]>(zip, 'routePoints.json'),
			readJsonFile<RawAnchorPointJson[]>(zip, 'anchorPoints.json', []),
			readJsonFile<RawViewJson[]>(zip, 'views.json', []),
			readJsonFile<RawViewStationJson[]>(zip, 'viewStations.json', []),
			readJsonFile<{ tunnelKey: string; lineIds: number[]; _viewExportId?: number }[]>(
				zip,
				'tunnelOrders.json',
				[]
			),
			readJsonFile<{ cornerKey: string; radius: number; _viewExportId?: number }[]>(
				zip,
				'cornerRadii.json',
				[]
			),
			readJsonFile<{ tunnelKey: string; spacing: number; _viewExportId?: number }[]>(
				zip,
				'tunnelSpacings.json',
				[]
			),
			readJsonFile<RawInterchangeGroupJson[]>(zip, 'interchangeGroups.json', [])
		]);

		return await db.transaction(
			'rw',
			[
				db.projects,
				db.transitTypes,
				db.lines,
				db.stations,
				db.routePoints,
				db.anchorPoints,
				db.views,
				db.viewStations,
				db.tunnelOrders,
				db.tunnelSpacings,
				db.cornerRadii,
				db.interchangeGroups
			],
			async () => {
				let projectId: number;
				const projectMeta = {
					name: String(overrides?.name ?? rawProject.name ?? ''),
					city: String(overrides?.city ?? rawProject.city ?? ''),
					centerLat: finiteOr(rawProject.centerLat, 48.8566),
					centerLng: finiteOr(rawProject.centerLng, 2.3522),
					zoom: finiteOr(rawProject.zoom, 13),
					updatedAt: new Date()
				};

				if (mode === 'update' && targetProjectId !== undefined) {
					await ProjectService.deleteProjectData(targetProjectId);
					projectId = targetProjectId;
					await db.projects.update(projectId, projectMeta);
				} else {
					projectId = (await db.projects.add(projectMeta as Project)) as number;
				}

				const ttExportToNew = new Map<number, number>();
				const validShapes = ['circle', 'square', 'diamond', 'pill'];
				for (const tt of rawTransitTypes) {
					const iconShape = validShapes.includes(tt.iconShape) ? tt.iconShape : 'circle';
					const newId = (await db.transitTypes.add({
						projectId,
						name: String(tt.name ?? ''),
						iconShape,
						icon: sanitizeIcon(tt.icon)
					} as TransitType)) as number;
					ttExportToNew.set(tt._exportId, newId);
				}

				const stationExportToNew = new Map<number, number>();
				for (const s of rawStations) {
					const newId = (await db.stations.add({
						projectId,
						name: String(s.name ?? ''),
						subtitle: typeof s.subtitle === 'string' ? s.subtitle : undefined,
						geoLat: finiteOr(s.geoLat, 0),
						geoLng: finiteOr(s.geoLng, 0),
						schematicX: finiteOr(s.schematicX, 0),
						schematicY: finiteOr(s.schematicY, 0),
						labelDirection: s.labelDirection,
						labelAnchor: s.labelAnchor,
						subtitleAlign: s.subtitleAlign,
						anchorDx: s.anchorDx !== undefined ? finiteOr(s.anchorDx, 14) : undefined,
						anchorDy: s.anchorDy !== undefined ? finiteOr(s.anchorDy, 14) : undefined,
						interchangeGroupId: s.interchangeGroupId
					} as Station)) as number;
					stationExportToNew.set(s._exportId, newId);
				}

				const lineExportToNew = new Map<number, number>();
				for (const l of rawLines) {
					const transitTypeId = ttExportToNew.get(l._transitTypeExportId);
					if (transitTypeId == null) continue;
					const newId = (await db.lines.add({
						projectId,
						name: String(l.name ?? ''),
						transitTypeId,
						color: sanitizeColor(l.color),
						zIndex: finiteOr(l.zIndex, 0),
						strokeWidth:
							l.strokeWidth !== undefined
								? Math.max(1, Math.min(24, finiteOr(l.strokeWidth, 4)))
								: undefined,
						dashPattern: sanitizeDashPattern(l.dashPattern)
					} as Line)) as number;
					lineExportToNew.set(l._exportId, newId);
				}

				const viewExportToNew = new Map<number, number>();
				for (const v of rawViews) {
					const newId = (await db.views.add({
						projectId,
						name: String(v.name ?? ''),
						hiddenLineIds: (v._hiddenLineExportIds ?? [])
							.map((id: number) => lineExportToNew.get(id))
							.filter((id): id is number => id != null),
						hiddenStationIds: (v._hiddenStationExportIds ?? [])
							.map((id: number) => stationExportToNew.get(id))
							.filter((id): id is number => id != null)
					} as View)) as number;
					viewExportToNew.set(v._exportId, newId);
				}

				for (const rp of rawRoutePoints) {
					const lineId = lineExportToNew.get(rp._lineExportId);
					const stationId = stationExportToNew.get(rp._stationExportId);
					if (lineId == null || stationId == null) continue;
					await db.routePoints.add({
						lineId,
						stationId,
						order: finiteOr(rp.order, 0),
						direction: rp.direction ?? 'both'
					} as RoutePoint);
				}

				const anchorExportToNew = new Map<number, number>();
				for (const ap of rawAnchorPoints) {
					const lineId = lineExportToNew.get(ap._lineExportId);
					if (lineId == null) continue;
					const mappedViewId =
						ap._viewExportId !== undefined ? viewExportToNew.get(ap._viewExportId) : undefined;
					if (ap._viewExportId !== undefined && mappedViewId === undefined) continue;
					const newId = (await db.anchorPoints.add({
						lineId,
						schematicX: finiteOr(ap.schematicX, 0),
						schematicY: finiteOr(ap.schematicY, 0),
						order: finiteOr(ap.order, 0),
						viewId: mappedViewId
					} as AnchorPoint)) as number;
					if (ap._exportId != null) anchorExportToNew.set(ap._exportId, newId);
				}

				for (const e of rawTunnelOrders) {
					const lineIds = (e.lineIds ?? [])
						.map((id) => lineExportToNew.get(id))
						.filter((id): id is number => id != null);
					if (lineIds.length === 0) continue;
					const mappedViewId =
						e._viewExportId !== undefined ? viewExportToNew.get(e._viewExportId) : undefined;
					if (e._viewExportId !== undefined && mappedViewId === undefined) continue;
					await db.tunnelOrders.add({
						projectId,
						viewId: mappedViewId,
						tunnelKey: remapSegmentKey(e.tunnelKey, stationExportToNew, anchorExportToNew),
						lineIds,
						updatedAt: Date.now()
					} as TunnelOrderEntry);
				}

				for (const e of rawTunnelSpacings) {
					const mappedViewId =
						e._viewExportId !== undefined ? viewExportToNew.get(e._viewExportId) : undefined;
					if (e._viewExportId !== undefined && mappedViewId === undefined) continue;
					await db.tunnelSpacings.add({
						projectId,
						viewId: mappedViewId,
						tunnelKey: remapSegmentKey(e.tunnelKey, stationExportToNew, anchorExportToNew),
						spacing: finiteOr(e.spacing, 12),
						updatedAt: Date.now()
					} as TunnelSpacingEntry);
				}

				for (const e of rawCornerRadii) {
					const mappedViewId =
						e._viewExportId !== undefined ? viewExportToNew.get(e._viewExportId) : undefined;
					if (e._viewExportId !== undefined && mappedViewId === undefined) continue;
					await db.cornerRadii.add({
						projectId,
						viewId: mappedViewId,
						cornerKey: remapSegmentKey(e.cornerKey, stationExportToNew, anchorExportToNew),
						radius: finiteOr(e.radius, 0),
						updatedAt: Date.now()
					} as CornerRadiusEntry);
				}

				for (const vs of rawViewStations) {
					const viewId = viewExportToNew.get(vs._viewExportId);
					const stationId = stationExportToNew.get(vs._stationExportId);
					if (viewId == null || stationId == null) continue;
					await db.viewStations.add({
						viewId,
						stationId,
						schematicX: finiteOr(vs.schematicX, 0),
						schematicY: finiteOr(vs.schematicY, 0),
						labelDirection: vs.labelDirection,
						labelAnchor: vs.labelAnchor,
						subtitleAlign: vs.subtitleAlign,
						anchorDx: vs.anchorDx !== undefined ? finiteOr(vs.anchorDx, 14) : undefined,
						anchorDy: vs.anchorDy !== undefined ? finiteOr(vs.anchorDy, 14) : undefined,
						interchangeBadgeMode: vs.interchangeBadgeMode,
						interchangeBadgeDirection: vs.interchangeBadgeDirection,
						hiddenInterchangeLineIds: (vs._hiddenInterchangeLineExportIds ?? [])
							.map((id: number) => lineExportToNew.get(id))
							.filter((id): id is number => id != null),
						interchangeGroupId: vs.interchangeGroupId
					} as ViewStation);
				}

				const groupExportToNew = new Map<number, number>();
				const createdGroups: InterchangeGroup[] = [];
				for (const g of rawInterchangeGroups) {
					const mappedViewId =
						g._viewExportId !== undefined ? viewExportToNew.get(g._viewExportId) : undefined;
					if (g._viewExportId !== undefined && mappedViewId === undefined) continue;
					const record: InterchangeGroup = {
						projectId,
						viewId: mappedViewId,
						name: typeof g.name === 'string' ? g.name : undefined,
						style: g.style === 'pill' ? 'pill' : 'narrow',
						stationIds: (g._stationExportIds ?? [])
							.map((id) => stationExportToNew.get(id))
							.filter((id): id is number => id != null),
						childGroupIds: [],
						hiddenLabelStationIds: (g._hiddenLabelStationExportIds ?? [])
							.map((id) => stationExportToNew.get(id))
							.filter((id): id is number => id != null)
					};
					const newId = (await db.interchangeGroups.add(record)) as number;
					record.id = newId;
					createdGroups.push(record);
					groupExportToNew.set(g._exportId, newId);
				}
				for (const g of rawInterchangeGroups) {
					const newId = groupExportToNew.get(g._exportId);
					if (newId == null || !g._childGroupExportIds?.length) continue;
					const parentObj = createdGroups.find((cg) => cg.id === newId);
					if (!parentObj) continue;
					const remapped: number[] = [];
					for (const cid of g._childGroupExportIds) {
						const mappedChild = groupExportToNew.get(cid);
						if (mappedChild == null) continue;
						if (!wouldCreateInterchangeCycle(createdGroups, newId, mappedChild)) {
							remapped.push(mappedChild);
							parentObj.childGroupIds = [...remapped];
						}
					}
					if (remapped.length > 0) {
						await db.interchangeGroups.update(newId, { childGroupIds: remapped });
					}
				}

				await db.projects.update(projectId, { updatedAt: new Date() });

				return projectId;
			}
		);
	}
}
