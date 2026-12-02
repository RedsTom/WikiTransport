import { db } from './Database';
import type { InterchangeGroup, InterchangeStyle } from '../types';

export class InterchangeGroupService {
	static async getForView(projectId: number, viewId: number): Promise<InterchangeGroup[]> {
		return await db.interchangeGroups.where({ projectId, viewId }).toArray();
	}

	static async getGlobal(projectId: number): Promise<InterchangeGroup[]> {
		return await db.interchangeGroups
			.where({ projectId })
			.filter((g) => g.viewId === undefined)
			.toArray();
	}

	static async create(
		projectId: number,
		stationIds: number[],
		options?: {
			viewId?: number;
			name?: string;
			style?: InterchangeStyle;
			childGroupIds?: number[];
			hiddenLabelStationIds?: number[];
		}
	): Promise<number> {
		return (await db.interchangeGroups.add({
			projectId,
			viewId: options?.viewId,
			name: options?.name,
			style: options?.style ?? 'narrow',
			stationIds: [...new Set(stationIds)],
			childGroupIds: [...new Set(options?.childGroupIds ?? [])],
			hiddenLabelStationIds: [...new Set(options?.hiddenLabelStationIds ?? [])]
		})) as number;
	}

	static async update(
		id: number,
		changes: Partial<Omit<InterchangeGroup, 'id' | 'projectId' | 'viewId'>>
	): Promise<void> {
		await db.interchangeGroups.update(id, changes);
	}

	static async delete(id: number): Promise<void> {
		await db.transaction('rw', db.interchangeGroups, async () => {
			const group = await db.interchangeGroups.get(id);
			if (!group) return;
			const siblings =
				group.viewId !== undefined
					? await db.interchangeGroups
							.where({ projectId: group.projectId, viewId: group.viewId })
							.toArray()
					: await db.interchangeGroups
							.where({ projectId: group.projectId })
							.filter((g) => g.viewId === undefined)
							.toArray();
			for (const parent of siblings) {
				if (parent.id != null && parent.childGroupIds.includes(id)) {
					await db.interchangeGroups.update(parent.id, {
						childGroupIds: parent.childGroupIds.filter((cid) => cid !== id)
					});
				}
			}
			await db.interchangeGroups.delete(id);
		});
	}

	static async removeStationFromAll(projectId: number, stationId: number): Promise<void> {
		await db.transaction('rw', db.interchangeGroups, async () => {
			const groups = await db.interchangeGroups.where({ projectId }).toArray();
			const deletedGroupIds = new Set<number>();
			for (const g of groups) {
				if (g.id == null) continue;
				const hasStation = g.stationIds.includes(stationId);
				const hasHidden = g.hiddenLabelStationIds.includes(stationId);
				if (!hasStation && !hasHidden) continue;
				const nextStations = g.stationIds.filter((sid) => sid !== stationId);
				const nextHidden = g.hiddenLabelStationIds.filter((sid) => sid !== stationId);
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
		});
	}

	static async cloneGlobalToView(projectId: number, viewId: number): Promise<void> {
		const globalGroups = await this.getGlobal(projectId);
		if (globalGroups.length === 0) return;
		await db.transaction('rw', db.interchangeGroups, async () => {
			const idMap = new Map<number, number>();
			for (const g of globalGroups) {
				const newId = (await db.interchangeGroups.add({
					projectId,
					viewId,
					name: g.name,
					style: g.style,
					stationIds: [...g.stationIds],
					childGroupIds: [],
					hiddenLabelStationIds: [...g.hiddenLabelStationIds]
				})) as number;
				if (g.id != null) idMap.set(g.id, newId);
			}
			for (const g of globalGroups) {
				if (g.id == null || g.childGroupIds.length === 0) continue;
				const newId = idMap.get(g.id);
				if (newId == null) continue;
				const remapped = g.childGroupIds
					.map((cid) => idMap.get(cid))
					.filter((cid): cid is number => cid != null);
				await db.interchangeGroups.update(newId, { childGroupIds: remapped });
			}
		});
	}

	static async removeForView(viewId: number): Promise<void> {
		await db.interchangeGroups.where({ viewId }).delete();
	}

	static async removeForProject(projectId: number): Promise<void> {
		await db.interchangeGroups.where({ projectId }).delete();
	}
}
