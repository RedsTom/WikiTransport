import { db } from './Database';
import type { Station, RoutePoint } from '../types';

export class StationService {
	static async getStations(projectId: number): Promise<Station[]> {
		return await db.stations.where({ projectId }).toArray();
	}

	static async createStation(
		projectId: number,
		name: string,
		geoLat: number = 0,
		geoLng: number = 0,
		schematicX: number = 0,
		schematicY: number = 0
	): Promise<number> {
		const newStation: Station = {
			projectId,
			name,
			geoLat,
			geoLng,
			schematicX,
			schematicY
		};
		return (await db.stations.add(newStation)) as number;
	}

	static async updateStation(id: number, changes: Partial<Station>): Promise<number> {
		return await db.stations.update(id, changes);
	}

	static async bulkUpdateStations(ids: number[], changes: Partial<Station>): Promise<void> {
		if (ids.length === 0) return;
		await db.transaction('rw', db.stations, async () => {
			for (const id of ids) {
				await db.stations.update(id, changes);
			}
		});
	}

	static async deleteStation(id: number): Promise<void> {
		await this.deleteStations([id]);
	}

	static async deleteStations(ids: number[]): Promise<void> {
		if (ids.length === 0) return;
		const idSet = new Set(ids);
		await db.transaction(
			'rw',
			[db.stations, db.routePoints, db.viewStations, db.views, db.interchangeGroups],
			async () => {
				const stations = await db.stations.where('id').anyOf(ids).toArray();
				const projectIds = [...new Set(stations.map((s) => s.projectId))];

				await db.routePoints.where('stationId').anyOf(ids).delete();
				await db.viewStations.filter((vs) => idSet.has(vs.stationId)).delete();

				if (projectIds.length > 0) {
					const views = await db.views.where('projectId').anyOf(projectIds).toArray();
					for (const v of views) {
						if (v.id != null && v.hiddenStationIds?.some((sid) => idSet.has(sid))) {
							await db.views.update(v.id, {
								hiddenStationIds: v.hiddenStationIds.filter((sid) => !idSet.has(sid))
							});
						}
					}

					const groups = await db.interchangeGroups.where('projectId').anyOf(projectIds).toArray();
					const deletedGroupIds = new Set<number>();
					for (const g of groups) {
						if (g.id == null) continue;
						const nextStations = g.stationIds.filter((sid) => !idSet.has(sid));
						const nextHidden = g.hiddenLabelStationIds.filter((sid) => !idSet.has(sid));
						if (
							nextStations.length !== g.stationIds.length ||
							nextHidden.length !== g.hiddenLabelStationIds.length
						) {
							if (nextStations.length + g.childGroupIds.length < 2) {
								deletedGroupIds.add(g.id);
								await db.interchangeGroups.delete(g.id);
							} else {
								await db.interchangeGroups.update(g.id, {
									stationIds: nextStations,
									hiddenLabelStationIds: nextHidden
								});
							}
						}
					}
					if (deletedGroupIds.size > 0) {
						for (const g of groups) {
							if (g.id == null || deletedGroupIds.has(g.id)) continue;
							if (g.childGroupIds.some((cid) => deletedGroupIds.has(cid))) {
								await db.interchangeGroups.update(g.id, {
									childGroupIds: g.childGroupIds.filter((cid) => !deletedGroupIds.has(cid))
								});
							}
						}
					}
				}

				await db.stations.bulkDelete(ids);
			}
		);
	}

	static async getRoutePointsForLine(lineId: number): Promise<RoutePoint[]> {
		return await db.routePoints.where({ lineId }).sortBy('order');
	}

	static async getRoutePointsForLines(lineIds: number[]): Promise<RoutePoint[]> {
		if (lineIds.length === 0) return [];
		return await db.routePoints.where('lineId').anyOf(lineIds).toArray();
	}

	static async removeStationFromLine(lineId: number, stationId: number): Promise<void> {
		await db.routePoints.where({ lineId, stationId }).delete();
	}

	static async deleteRoutePoint(id: number): Promise<void> {
		await db.routePoints.delete(id);
	}

	static async updateRoutePointOrders(items: { id: number; order: number }[]): Promise<void> {
		if (items.length === 0) return;
		await db.transaction('rw', db.routePoints, async () => {
			for (const item of items) {
				await db.routePoints.update(item.id, { order: item.order });
			}
		});
	}

	static async addStationToLine(
		lineId: number,
		stationId: number,
		order: number,
		direction: 'both' | 'one_way_forward' | 'one_way_backward' = 'both'
	): Promise<number> {
		const newPoint: RoutePoint = {
			lineId,
			stationId,
			order,
			direction
		};
		return (await db.routePoints.add(newPoint)) as number;
	}
}
