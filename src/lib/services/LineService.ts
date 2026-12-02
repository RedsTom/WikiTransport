import { db } from './Database';
import type { Line } from '../types';

export class LineService {
	static async getLines(projectId: number): Promise<Line[]> {
		return await db.lines.where({ projectId }).sortBy('zIndex');
	}

	static async createLine(projectId: number, transitTypeId: number, name: string): Promise<number> {
		const count = await db.lines.where({ projectId }).count();
		const newLine: Line = {
			projectId,
			name,
			transitTypeId,
			color: '#6750A4', // Default primary color
			zIndex: count
		};
		return (await db.lines.add(newLine)) as number;
	}

	static async updateLine(id: number, changes: Partial<Line>): Promise<number> {
		return await db.lines.update(id, changes);
	}

	static async deleteLine(id: number): Promise<void> {
		await this.deleteLines([id]);
	}

	static async deleteLines(ids: number[]): Promise<void> {
		if (ids.length === 0) return;
		const idSet = new Set(ids);
		await db.transaction(
			'rw',
			[db.lines, db.routePoints, db.anchorPoints, db.views, db.viewStations, db.tunnelOrders],
			async () => {
				const lines = await db.lines.where('id').anyOf(ids).toArray();
				const projectIds = [...new Set(lines.map((l) => l.projectId))];

				await db.routePoints.where('lineId').anyOf(ids).delete();
				await db.anchorPoints.where('lineId').anyOf(ids).delete();

				if (projectIds.length > 0) {
					const views = await db.views.where('projectId').anyOf(projectIds).toArray();
					const viewIds = views.map((v) => v.id).filter((vid): vid is number => vid != null);
					for (const v of views) {
						if (v.id != null && v.hiddenLineIds?.some((lid) => idSet.has(lid))) {
							await db.views.update(v.id, {
								hiddenLineIds: v.hiddenLineIds.filter((lid) => !idSet.has(lid))
							});
						}
					}
					if (viewIds.length > 0) {
						const vStations = await db.viewStations.where('viewId').anyOf(viewIds).toArray();
						for (const vs of vStations) {
							if (vs.id != null && vs.hiddenInterchangeLineIds?.some((lid) => idSet.has(lid))) {
								await db.viewStations.update(vs.id, {
									hiddenInterchangeLineIds: vs.hiddenInterchangeLineIds.filter(
										(lid) => !idSet.has(lid)
									)
								});
							}
						}
					}
					const orders = await db.tunnelOrders.where('projectId').anyOf(projectIds).toArray();
					for (const o of orders) {
						if (o.id != null && o.lineIds.some((lid) => idSet.has(lid))) {
							const nextLineIds = o.lineIds.filter((lid) => !idSet.has(lid));
							if (nextLineIds.length === 0) {
								await db.tunnelOrders.delete(o.id);
							} else {
								await db.tunnelOrders.update(o.id, { lineIds: nextLineIds });
							}
						}
					}
				}

				await db.lines.bulkDelete(ids);
			}
		);
	}

	static async updateLineOrders(items: { id: number; order: number }[]): Promise<void> {
		await db.transaction('rw', db.lines, async () => {
			for (const item of items) {
				await db.lines.update(item.id, { zIndex: item.order });
			}
		});
	}
}
