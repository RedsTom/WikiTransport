import { db } from './Database';
import type { CornerRadiusEntry } from '../types';

export class CornerRadiusService {
	static async getForView(projectId: number, viewId: number): Promise<CornerRadiusEntry[]> {
		return await db.cornerRadii.where({ projectId, viewId }).toArray();
	}

	static async getGlobal(projectId: number): Promise<CornerRadiusEntry[]> {
		return await db.cornerRadii
			.where({ projectId })
			.filter((e) => e.viewId === undefined)
			.toArray();
	}

	static async set(projectId: number, cornerKey: string, radius: number, viewId?: number) {
		await db.transaction('rw', db.cornerRadii, async () => {
			const existing = await db.cornerRadii
				.where({ projectId, cornerKey })
				.filter((e) => e.viewId === viewId)
				.first();
			if (existing) {
				await db.cornerRadii.update(existing.id!, { radius, updatedAt: Date.now() });
			} else {
				await db.cornerRadii.add({
					projectId,
					viewId,
					cornerKey,
					radius,
					updatedAt: Date.now()
				});
			}
		});
	}

	static async remove(projectId: number, cornerKey: string, viewId?: number) {
		await db.transaction('rw', db.cornerRadii, async () => {
			await db.cornerRadii
				.where({ projectId, cornerKey })
				.filter((e) => e.viewId === viewId)
				.delete();
		});
	}

	static async deleteByIds(ids: number[]) {
		if (ids.length === 0) return;
		await db.cornerRadii.bulkDelete(ids);
	}

	static async removeForView(viewId: number) {
		await db.cornerRadii.where({ viewId }).delete();
	}

	static async removeForProject(projectId: number) {
		await db.cornerRadii.where({ projectId }).delete();
	}
}
