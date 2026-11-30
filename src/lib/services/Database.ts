import Dexie, { type Table } from 'dexie';
import type {
	Project,
	TransitType,
	Line,
	Station,
	RoutePoint,
	AnchorPoint,
	View,
	ViewStation,
	TunnelOrderEntry,
	TunnelSpacingEntry,
	CornerRadiusEntry,
	InterchangeGroup
} from '../types';

export class TransitDatabase extends Dexie {
	projects!: Table<Project, number>;
	transitTypes!: Table<TransitType, number>;
	lines!: Table<Line, number>;
	stations!: Table<Station, number>;
	routePoints!: Table<RoutePoint, number>;
	anchorPoints!: Table<AnchorPoint, number>;
	views!: Table<View, number>;
	viewStations!: Table<ViewStation, number>;
	tunnelOrders!: Table<TunnelOrderEntry, number>;
	tunnelSpacings!: Table<TunnelSpacingEntry, number>;
	cornerRadii!: Table<CornerRadiusEntry, number>;
	interchangeGroups!: Table<InterchangeGroup, number>;

	constructor() {
		super('TransitDB');

		this.version(8).stores({
			projects: '++id, name, updatedAt',
			transitTypes: '++id, projectId',
			lines: '++id, projectId, transitTypeId, zIndex',
			stations: '++id, projectId, name',
			routePoints: '++id, lineId, stationId, order',
			anchorPoints: '++id, lineId, order, viewId',
			views: '++id, projectId',
			viewStations: '++id, viewId, [viewId+stationId]',
			tunnelOrders: '++id, projectId, [projectId+viewId]',
			cornerRadii: '++id, projectId, [projectId+viewId]'
		});

		this.version(9)
			.stores({
				tunnelOrders: '++id, projectId, viewId, tunnelKey, [projectId+viewId]',
				cornerRadii: '++id, projectId, viewId, cornerKey, [projectId+viewId]'
			})
			.upgrade((tx) =>
				Promise.all([tx.table('tunnelOrders').clear(), tx.table('cornerRadii').clear()])
			);

		this.version(10).stores({
			tunnelSpacings: '++id, projectId, viewId, tunnelKey, [projectId+viewId]'
		});

		this.version(11)
			.stores({
				interchangeGroups: '++id, projectId, viewId, [projectId+viewId]'
			})
			.upgrade(async (tx) => {
				const stations = (await tx.table('stations').toArray()) as Station[];
				const views = (await tx.table('views').toArray()) as View[];
				const viewStations = (await tx.table('viewStations').toArray()) as ViewStation[];
				const groupsTable = tx.table('interchangeGroups');

				const globalByKey = new Map<string, { projectId: number; stationIds: number[] }>();
				for (const s of stations) {
					if (!s.id || !s.interchangeGroupId) continue;
					const key = `${s.projectId}:${s.interchangeGroupId}`;
					const entry = globalByKey.get(key) ?? { projectId: s.projectId, stationIds: [] };
					entry.stationIds.push(s.id);
					globalByKey.set(key, entry);
				}
				for (const g of globalByKey.values()) {
					if (g.stationIds.length < 2) continue;
					await groupsTable.add({
						projectId: g.projectId,
						style: 'narrow',
						stationIds: g.stationIds,
						childGroupIds: [],
						hiddenLabelStationIds: []
					});
				}

				const viewProjectMap = new Map<number, number>();
				for (const v of views) {
					if (v.id != null) viewProjectMap.set(v.id, v.projectId);
				}
				const viewByKey = new Map<
					string,
					{ projectId: number; viewId: number; stationIds: number[] }
				>();
				for (const vs of viewStations) {
					if (!vs.interchangeGroupId) continue;
					const projectId = viewProjectMap.get(vs.viewId);
					if (projectId == null) continue;
					const key = `${vs.viewId}:${vs.interchangeGroupId}`;
					const entry = viewByKey.get(key) ?? {
						projectId,
						viewId: vs.viewId,
						stationIds: []
					};
					entry.stationIds.push(vs.stationId);
					viewByKey.set(key, entry);
				}
				for (const g of viewByKey.values()) {
					if (g.stationIds.length < 2) continue;
					await groupsTable.add({
						projectId: g.projectId,
						viewId: g.viewId,
						style: 'narrow',
						stationIds: g.stationIds,
						childGroupIds: [],
						hiddenLabelStationIds: []
					});
				}
			});
	}
}

export const db = new TransitDatabase();
