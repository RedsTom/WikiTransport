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
	CornerRadiusEntry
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
	}
}

export const db = new TransitDatabase();
