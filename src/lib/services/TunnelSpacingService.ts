import { db } from './Database';
import type { TunnelSpacingEntry } from '../types';

export class TunnelSpacingService {
	static async getForView(projectId: number, viewId: number): Promise<TunnelSpacingEntry[]> {
		return await db.tunnelSpacings.where({ projectId, viewId }).toArray();
	}

	static async getGlobal(projectId: number): Promise<TunnelSpacingEntry[]> {
		return await db.tunnelSpacings
			.where({ projectId })
			.filter((e) => e.viewId === undefined)
			.toArray();
	}

	static async set(projectId: number, tunnelKey: string, spacing: number, viewId?: number) {
		await db.transaction('rw', db.tunnelSpacings, async () => {
			const existing = await db.tunnelSpacings
				.where({ projectId, tunnelKey })
				.filter((e) => e.viewId === viewId)
				.first();
			if (existing) {
				await db.tunnelSpacings.update(existing.id!, { spacing, updatedAt: Date.now() });
			} else {
				await db.tunnelSpacings.add({
					projectId,
					viewId,
					tunnelKey,
					spacing,
					updatedAt: Date.now()
				});
			}
		});
	}

	static async remove(projectId: number, tunnelKey: string, viewId?: number) {
		await db.transaction('rw', db.tunnelSpacings, async () => {
			await db.tunnelSpacings
				.where({ projectId, tunnelKey })
				.filter((e) => e.viewId === viewId)
				.delete();
		});
	}

	static async deleteByIds(ids: number[]) {
		if (ids.length === 0) return;
		await db.tunnelSpacings.bulkDelete(ids);
	}

	static async removeForView(viewId: number) {
		await db.tunnelSpacings.where({ viewId }).delete();
	}

	static async removeForProject(projectId: number) {
		await db.tunnelSpacings.where({ projectId }).delete();
	}
}
