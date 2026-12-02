import type { Table } from 'dexie';
import { db } from './Database';

export interface ScopedKeyRecord {
	id?: number;
	projectId: number;
	viewId?: number;
	updatedAt?: number;
}

export function createScopedKeySettingService<
	T extends ScopedKeyRecord,
	K extends keyof T & string,
	V extends keyof T & string
>(table: Table<T, number>, keyField: K, valueField: V) {
	return {
		async getForView(projectId: number, viewId: number): Promise<T[]> {
			return await table.where({ projectId, viewId } as Record<string, unknown>).toArray();
		},

		async getGlobal(projectId: number): Promise<T[]> {
			return await table
				.where({ projectId } as Record<string, unknown>)
				.filter((e) => e.viewId === undefined)
				.toArray();
		},

		async set(projectId: number, key: string, value: T[V], viewId?: number) {
			await db.transaction('rw', table, async () => {
				const existing = await table
					.where({ projectId, [keyField]: key } as Record<string, unknown>)
					.filter((e) => e.viewId === viewId)
					.first();
				if (existing) {
					await table.update(existing.id!, {
						[valueField]: value,
						updatedAt: Date.now()
					} as never);
				} else {
					await table.add({
						projectId,
						viewId,
						[keyField]: key,
						[valueField]: value,
						updatedAt: Date.now()
					} as unknown as T);
				}
			});
		},

		async remove(projectId: number, key: string, viewId?: number) {
			await db.transaction('rw', table, async () => {
				await table
					.where({ projectId, [keyField]: key } as Record<string, unknown>)
					.filter((e) => e.viewId === viewId)
					.delete();
			});
		},

		async deleteByIds(ids: number[]) {
			if (ids.length === 0) return;
			await table.bulkDelete(ids);
		},

		async removeForView(viewId: number) {
			await table.where({ viewId } as Record<string, unknown>).delete();
		},

		async removeForProject(projectId: number) {
			await table.where({ projectId } as Record<string, unknown>).delete();
		}
	};
}
