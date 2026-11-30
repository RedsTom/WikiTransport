<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { EditorService } from '$lib/services/EditorService';
	import { collectGroupStationIds, getRootInterchangeGroups } from '$lib/utils/interchange-links';
	import type { InterchangeGroup } from '$lib/types';

	import { TextField, IconButton, Tooltip } from '$lib/components/ui';

	let stationSearch = $state('');

	let q = $derived(stationSearch.trim().toLowerCase());

	let rootGroups = $derived.by(() => {
		const roots = getRootInterchangeGroups(editorState.interchangeGroups);
		if (!q) return roots;
		return roots.filter((g) => {
			if (g.name?.toLowerCase().includes(q)) return true;
			const sids = g.id != null ? collectGroupStationIds(editorState.interchangeGroups, g.id) : [];
			return sids.some((sid) => editorState.stationMap.get(sid)?.name.toLowerCase().includes(q));
		});
	});

	let filteredStations = $derived(
		editorState.stations.filter((s) => s.id && (!q || s.name.toLowerCase().includes(q)))
	);

	function groupLabel(g: InterchangeGroup): string {
		if (g.name) return g.name;
		const ids = g.id != null ? collectGroupStationIds(editorState.interchangeGroups, g.id) : [];
		const names = ids
			.map((id) => editorState.stationMap.get(id)?.name)
			.filter((n): n is string => Boolean(n));
		if (names.length > 0) return names.slice(0, 2).join(' / ') + (names.length > 2 ? '…' : '');
		return m.interchange_unnamed();
	}

	function selectStation(id: number) {
		editorState.setSelection(id);
		editorState.selectedAnchorId = null;
		editorState.selectedInterchangeGroupId = null;
		editorState.rightTab = 'station';
	}

	function selectGroup(id: number) {
		editorState.selectInterchangeGroup(id);
	}

	async function createNewInterchange() {
		const initialIds =
			editorState.selectedStationIds.length >= 2
				? editorState.selectedStationIds
				: editorState.selectedStationId != null
					? [editorState.selectedStationId]
					: [];
		await EditorService.createInterchangeGroup(editorState, initialIds);
	}
</script>

{#snippet groupRow(group: InterchangeGroup, depth: number)}
	{@const children = group.childGroupIds
		.map((cid) => editorState.interchangeGroupMap.get(cid))
		.filter((c): c is InterchangeGroup => c != null)}
	{@const stationCount =
		group.id != null ? collectGroupStationIds(editorState.interchangeGroups, group.id).length : 0}
	<div
		class="mb-1 flex cursor-pointer items-center gap-2 rounded-md p-2 transition-colors {editorState.selectedInterchangeGroupId ===
		group.id
			? 'bg-secondary-container text-on-secondary-container'
			: 'hover:bg-surface-variant'}"
		style="padding-left: {8 + depth * 14}px"
		onclick={() => selectGroup(group.id!)}
		role="button"
		tabindex="0"
		onkeydown={(e) => e.key === 'Enter' && selectGroup(group.id!)}
	>
		<span class="material-symbols-outlined shrink-0 text-sm text-primary">hub</span>
		<span class="flex-1 truncate text-sm font-medium">{groupLabel(group)}</span>
		<span class="rounded bg-surface-variant px-1.5 py-0.5 text-[10px] text-on-surface-variant">
			{group.style === 'pill' ? m.interchange_style_pill() : m.interchange_style_narrow()}
		</span>
		<span class="text-xs text-on-surface-variant/60">{stationCount}</span>
	</div>
	{#each children as child (child.id)}
		{@render groupRow(child, depth + 1)}
	{/each}
{/snippet}

<div class="mb-2">
	<TextField label={m.search_stations()} bind:value={stationSearch} />
</div>

<div class="mb-3">
	<div class="mb-1 flex items-center justify-between px-1">
		<h3 class="text-xs font-bold tracking-wider text-on-surface-variant uppercase">
			{m.interchanges()}
		</h3>
		<Tooltip text={m.interchange_new()}>
			<IconButton class="!h-6 !w-6" onclick={createNewInterchange}>
				<span class="material-symbols-outlined text-sm">add</span>
			</IconButton>
		</Tooltip>
	</div>
	{#each rootGroups as group (group.id)}
		{@render groupRow(group, 0)}
	{/each}
</div>

<h3 class="mb-1 px-1 text-xs font-bold tracking-wider text-on-surface-variant uppercase">
	{m.stations()}
</h3>

{#each filteredStations as station (station.id)}
	<div
		class="group mb-1 flex cursor-pointer items-center gap-3 rounded-md p-2.5 transition-colors {editorState.selectedStationId ===
		station.id
			? 'bg-secondary-container text-on-secondary-container'
			: 'hover:bg-surface-variant'}"
		onclick={() => selectStation(station.id!)}
		role="button"
		tabindex="0"
		onkeydown={(e) => e.key === 'Enter' && selectStation(station.id!)}
	>
		<span class="material-symbols-outlined text-sm">location_on</span>
		<span class="flex-1 truncate text-sm font-medium">{station.name}</span>
		{#if !editorState.isGlobalView}
			<div
				class="opacity-0 transition-opacity group-hover:opacity-100"
				onclick={(e: MouseEvent) => e.stopPropagation()}
				role="none"
			>
				<Tooltip
					text={editorState.effectiveHiddenStationIds.has(station.id!)
						? m.show_line()
						: m.hide_line()}
				>
					<IconButton
						onclick={() => {
							editorState.toggleStationVisibility(station.id!);
						}}
					>
						<span class="material-symbols-outlined text-sm">
							{editorState.effectiveHiddenStationIds.has(station.id!)
								? 'visibility_off'
								: 'visibility'}
						</span>
					</IconButton>
				</Tooltip>
			</div>
		{/if}
	</div>
{/each}
{#if filteredStations.length === 0 && rootGroups.length === 0}
	<div
		class="flex items-center justify-center p-6 text-center text-sm text-on-surface-variant opacity-70"
	>
		{stationSearch ? m.nothing_matches() : m.no_stations_or_anchors()}
	</div>
{/if}
