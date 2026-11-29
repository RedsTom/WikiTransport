import { db } from './Database';
import type { TunnelOrderEntry } from '../types';

export class TunnelOrderService {
	static async getForView(projectId: number, viewId: number): Promise<TunnelOrderEntry[]> {
		return await db.tunnelOrders.where({ projectId, viewId }).toArray();
	}

	static async getGlobal(projectId: number): Promise<TunnelOrderEntry[]> {
		return await db.tunnelOrders
			.where({ projectId })
			.filter((e) => e.viewId === undefined)
			.toArray();
	}

	static async set(projectId: number, tunnelKey: string, lineIds: number[], viewId?: number) {
		await db.transaction('rw', db.tunnelOrders, async () => {
			const existing = await db.tunnelOrders
				.where({ projectId, tunnelKey })
				.filter((e) => e.viewId === viewId)
				.first();
			if (existing) {
				await db.tunnelOrders.update(existing.id!, { lineIds, updatedAt: Date.now() });
			} else {
				await db.tunnelOrders.add({
					projectId,
					viewId,
					tunnelKey,
					lineIds,
					updatedAt: Date.now()
				});
			}
		});
	}

	static async remove(projectId: number, tunnelKey: string, viewId?: number) {
		await db.transaction('rw', db.tunnelOrders, async () => {
			await db.tunnelOrders
				.where({ projectId, tunnelKey })
				.filter((e) => e.viewId === viewId)
				.delete();
		});
	}

	static async deleteByIds(ids: number[]) {
		if (ids.length === 0) return;
		await db.tunnelOrders.bulkDelete(ids);
	}

	static async removeForView(viewId: number) {
		await db.tunnelOrders.where({ viewId }).delete();
	}

	static async removeForProject(projectId: number) {
		await db.tunnelOrders.where({ projectId }).delete();
	}
}
