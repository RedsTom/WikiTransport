import type { EditorState } from '$lib/store/editor.svelte';
import type { InterchangeStyle } from '$lib/types';
import { InterchangeGroupService } from './InterchangeGroupService';
import { wouldCreateInterchangeCycle } from '$lib/utils/interchange-links';

export class EditorInterchangeService {
	static async createInterchangeGroup(
		state: EditorState,
		stationIds: number[],
		options?: { name?: string; style?: InterchangeStyle; childGroupIds?: number[] }
	): Promise<number | null> {
		const projectId = state.project?.id;
		if (!projectId) return null;
		const viewId = state.isGlobalView ? undefined : (state.activeViewId ?? undefined);
		const id = await InterchangeGroupService.create(projectId, stationIds, {
			viewId,
			name: options?.name,
			style: options?.style ?? 'narrow',
			childGroupIds: options?.childGroupIds ?? []
		});
		await state.loadInterchangeGroups();
		state.selectInterchangeGroup(id);
		return id;
	}

	static async addStationToInterchange(
		state: EditorState,
		groupId: number,
		stationId: number
	): Promise<void> {
		const group = state.interchangeGroupMap.get(groupId);
		if (!group || group.stationIds.includes(stationId)) return;
		await InterchangeGroupService.update(groupId, {
			stationIds: [...group.stationIds, stationId]
		});
		await state.loadInterchangeGroups();
	}

	static async removeStationFromInterchange(
		state: EditorState,
		groupId: number,
		stationId: number
	): Promise<void> {
		const group = state.interchangeGroupMap.get(groupId);
		if (!group) return;
		await InterchangeGroupService.update(groupId, {
			stationIds: group.stationIds.filter((sid) => sid !== stationId),
			hiddenLabelStationIds: group.hiddenLabelStationIds.filter((sid) => sid !== stationId)
		});
		await state.loadInterchangeGroups();
	}

	static async nestInterchangeGroup(
		state: EditorState,
		parentId: number,
		childId: number
	): Promise<void> {
		const parent = state.interchangeGroupMap.get(parentId);
		if (!parent || parent.childGroupIds.includes(childId)) return;
		if (wouldCreateInterchangeCycle(state.interchangeGroups, parentId, childId)) return;
		await InterchangeGroupService.update(parentId, {
			childGroupIds: [...parent.childGroupIds, childId]
		});
		await state.loadInterchangeGroups();
	}

	static async unnestInterchangeGroup(
		state: EditorState,
		parentId: number,
		childId: number
	): Promise<void> {
		const parent = state.interchangeGroupMap.get(parentId);
		if (!parent) return;
		await InterchangeGroupService.update(parentId, {
			childGroupIds: parent.childGroupIds.filter((cid) => cid !== childId)
		});
		await state.loadInterchangeGroups();
	}

	static async setInterchangeStyle(
		state: EditorState,
		groupId: number,
		style: InterchangeStyle
	): Promise<void> {
		await InterchangeGroupService.update(groupId, { style });
		await state.loadInterchangeGroups();
	}

	static async setInterchangeName(
		state: EditorState,
		groupId: number,
		name: string
	): Promise<void> {
		await InterchangeGroupService.update(groupId, { name: name.trim() || undefined });
		await state.loadInterchangeGroups();
	}

	static async toggleInterchangeStationLabel(
		state: EditorState,
		groupId: number,
		stationId: number
	): Promise<void> {
		const group = state.interchangeGroupMap.get(groupId);
		if (!group) return;
		const isHidden = group.hiddenLabelStationIds.includes(stationId);
		const next = isHidden
			? group.hiddenLabelStationIds.filter((sid) => sid !== stationId)
			: [...group.hiddenLabelStationIds, stationId];
		await InterchangeGroupService.update(groupId, { hiddenLabelStationIds: next });
		await state.loadInterchangeGroups();
	}

	static async deleteInterchangeGroup(state: EditorState, groupId: number): Promise<void> {
		await InterchangeGroupService.delete(groupId);
		if (state.selectedInterchangeGroupId === groupId) {
			state.selectedInterchangeGroupId = null;
			if (state.rightTab === 'interchange') state.rightTab = null;
		}
		await state.loadInterchangeGroups();
	}

	static async groupStationsAsInterchange(state: EditorState, stationIds: number[]): Promise<void> {
		const uniqueIds = [...new Set(stationIds)];
		if (uniqueIds.length < 2) return;
		await this.createInterchangeGroup(state, uniqueIds);
	}

	static async ungroupStationsFromInterchange(
		state: EditorState,
		stationIds: number[]
	): Promise<void> {
		const idSet = new Set(stationIds);
		for (const g of state.interchangeGroups) {
			if (g.id == null || !g.stationIds.some((sid) => idSet.has(sid))) continue;
			const nextStations = g.stationIds.filter((sid) => !idSet.has(sid));
			const nextHidden = g.hiddenLabelStationIds.filter((sid) => !idSet.has(sid));
			if (nextStations.length + g.childGroupIds.length < 2) {
				await InterchangeGroupService.delete(g.id);
				if (state.selectedInterchangeGroupId === g.id) {
					state.selectedInterchangeGroupId = null;
				}
			} else {
				await InterchangeGroupService.update(g.id, {
					stationIds: nextStations,
					hiddenLabelStationIds: nextHidden
				});
			}
		}
		await state.loadInterchangeGroups();
	}
}
