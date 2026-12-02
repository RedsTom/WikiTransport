<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { EditorService } from '$lib/services/EditorService';
	import { Button, Tooltip, IconButton, StationSelector } from '$lib/components/ui';
	import {
		findStationInterchangeGroups,
		formatInterchangeGroupName
	} from '$lib/utils/interchange-links';
	import type { InterchangeGroup } from '$lib/types';

	let {
		stationId,
		isMultiStation
	}: {
		stationId: number | undefined;
		isMultiStation: boolean;
	} = $props();

	let stationInterchangeGroups = $derived<InterchangeGroup[]>(
		stationId != null ? findStationInterchangeGroups(editorState.interchangeGroups, stationId) : []
	);

	let interchangeExcludeIds = $derived.by(() => {
		const ids: number[] = [];
		if (stationId != null) ids.push(stationId);
		const primary = stationInterchangeGroups[0];
		if (primary) {
			for (const sid of primary.stationIds) {
				if (!ids.includes(sid)) ids.push(sid);
			}
		}
		return ids;
	});

	function groupDisplayLabel(g: InterchangeGroup): string {
		return formatInterchangeGroupName(
			g,
			editorState.interchangeGroups,
			editorState.stationMap,
			m.interchange_unnamed()
		);
	}

	async function addStationToInterchangeGroup(otherStationId: number) {
		if (!stationId) return;
		const primary = stationInterchangeGroups[0];
		if (primary?.id != null) {
			await EditorService.addStationToInterchange(editorState, primary.id, otherStationId);
		} else {
			await EditorService.createInterchangeGroup(editorState, [stationId, otherStationId]);
		}
	}

	async function removeFromGroup(groupId: number) {
		if (!stationId) return;
		await EditorService.removeStationFromInterchange(editorState, groupId, stationId);
	}
</script>

<div class="flex flex-col gap-2 rounded-lg bg-surface-variant/40 p-3">
	<div class="flex items-center justify-between text-sm text-on-surface-variant">
		<span class="flex items-center gap-1">
			<span class="material-symbols-outlined text-base">hub</span>
			{m.interchange_group()}
		</span>
		<Tooltip text={m.view_specific_property()}>
			<span class="material-symbols-outlined text-xs text-outline">tune</span>
		</Tooltip>
	</div>

	{#if isMultiStation}
		<Button
			variant="outlined"
			onclick={() =>
				EditorService.groupStationsAsInterchange(editorState, editorState.selectedStationIds)}
		>
			<span class="material-symbols-outlined text-base">link</span>
			{m.group_interchange()}
		</Button>
	{:else}
		{#if stationInterchangeGroups.length > 0}
			<div class="flex flex-col gap-1">
				{#each stationInterchangeGroups as g (g.id)}
					<div
						class="flex items-center justify-between gap-1.5 rounded bg-surface-variant/60 px-2 py-1 text-sm"
					>
						<button
							type="button"
							class="flex-1 truncate text-left font-medium transition-colors hover:text-primary"
							onclick={() => editorState.selectInterchangeGroup(g.id!)}
						>
							{groupDisplayLabel(g)}
						</button>
						<Tooltip text={m.interchange_open()}>
							<IconButton
								class="!h-6 !w-6 shrink-0"
								onclick={() => editorState.selectInterchangeGroup(g.id!)}
							>
								<span class="material-symbols-outlined text-sm">chevron_right</span>
							</IconButton>
						</Tooltip>
						{#if stationId != null && g.stationIds.includes(stationId)}
							<Tooltip text={m.interchange_remove_station()}>
								<IconButton class="!h-6 !w-6 shrink-0" onclick={() => removeFromGroup(g.id!)}>
									<span class="material-symbols-outlined text-sm">close</span>
								</IconButton>
							</Tooltip>
						{/if}
					</div>
				{/each}
			</div>
		{:else}
			<p class="text-xs text-on-surface-variant/70">{m.interchange_empty()}</p>
		{/if}

		<StationSelector
			label={m.interchange_add_station()}
			excludeIds={interchangeExcludeIds}
			onSelect={addStationToInterchangeGroup}
			includeIcon={true}
			class="w-full"
		/>
	{/if}
</div>
