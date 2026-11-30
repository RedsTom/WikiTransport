<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { EditorService } from '$lib/services/EditorService';
	import {
		collectGroupStationIds,
		wouldCreateInterchangeCycle
	} from '$lib/utils/interchange-links';
	import { Button, TextField, IconButton, Tooltip, StationSelector } from '$lib/components/ui';
	import type { InterchangeGroup, InterchangeStyle, Station } from '$lib/types';

	let group = $derived(editorState.selectedInterchangeGroup);

	let groupName = $state('');
	let selectedChildToAdd = $state('');

	$effect(() => {
		groupName = group?.name ?? '';
		selectedChildToAdd = '';
	});

	let directStations = $derived.by<Station[]>(() => {
		if (!group) return [];
		return group.stationIds
			.map((id) => editorState.stationMap.get(id))
			.filter((s): s is Station => s != null)
			.sort((a, b) => a.name.localeCompare(b.name));
	});

	let nestedGroups = $derived.by<InterchangeGroup[]>(() => {
		if (!group) return [];
		return group.childGroupIds
			.map((id) => editorState.interchangeGroupMap.get(id))
			.filter((g): g is InterchangeGroup => g != null);
	});

	let nestedOnlyStations = $derived.by<Station[]>(() => {
		if (!group?.id) return [];
		const directSet = new Set(group.stationIds);
		const allIds = collectGroupStationIds(editorState.interchangeGroups, group.id);
		return allIds
			.filter((id) => !directSet.has(id))
			.map((id) => editorState.stationMap.get(id))
			.filter((s): s is Station => s != null)
			.sort((a, b) => a.name.localeCompare(b.name));
	});

	let availableGroupsToNest = $derived.by<InterchangeGroup[]>(() => {
		if (!group?.id) return [];
		const gid = group.id;
		return editorState.interchangeGroups.filter(
			(g) =>
				g.id != null &&
				g.id !== gid &&
				!group.childGroupIds.includes(g.id) &&
				!wouldCreateInterchangeCycle(editorState.interchangeGroups, gid, g.id)
		);
	});

	function stationLineColors(stationId: number): string[] {
		const rps = editorState.routePointsByStation.get(stationId) ?? [];
		const colors: string[] = [];
		const seen: number[] = [];
		for (const rp of rps) {
			if (seen.includes(rp.lineId)) continue;
			seen.push(rp.lineId);
			const line = editorState.lineMap.get(rp.lineId);
			if (line?.color) colors.push(line.color);
		}
		return colors;
	}

	function groupDisplayLabel(g: InterchangeGroup): string {
		if (g.name) return g.name;
		const ids = g.id != null ? collectGroupStationIds(editorState.interchangeGroups, g.id) : [];
		const names = ids
			.map((id) => editorState.stationMap.get(id)?.name)
			.filter((n): n is string => Boolean(n));
		if (names.length > 0) return names.slice(0, 2).join(' / ') + (names.length > 2 ? '…' : '');
		return m.interchange_unnamed();
	}

	async function commitName() {
		if (!group?.id) return;
		await EditorService.setInterchangeName(editorState, group.id, groupName);
	}

	async function setStyle(style: InterchangeStyle) {
		if (!group?.id || group.style === style) return;
		await EditorService.setInterchangeStyle(editorState, group.id, style);
	}

	async function handleAddStation(stationId: number) {
		if (!group?.id) return;
		await EditorService.addStationToInterchange(editorState, group.id, stationId);
	}

	async function handleRemoveStation(stationId: number) {
		if (!group?.id) return;
		await EditorService.removeStationFromInterchange(editorState, group.id, stationId);
	}

	async function handleToggleLabel(stationId: number) {
		if (!group?.id) return;
		await EditorService.toggleInterchangeStationLabel(editorState, group.id, stationId);
	}

	async function handleNestSelected() {
		if (!group?.id || !selectedChildToAdd) return;
		const childId = Number(selectedChildToAdd);
		selectedChildToAdd = '';
		if (!Number.isFinite(childId)) return;
		await EditorService.nestInterchangeGroup(editorState, group.id, childId);
	}

	async function handleUnnest(childId: number) {
		if (!group?.id) return;
		await EditorService.unnestInterchangeGroup(editorState, group.id, childId);
	}

	async function handleDelete() {
		if (!group?.id) return;
		await EditorService.deleteInterchangeGroup(editorState, group.id);
	}
</script>

{#if group}
	<div class="flex flex-col gap-4">
		<h3 class="flex items-center gap-2 text-sm font-bold tracking-wider text-primary uppercase">
			<span class="material-symbols-outlined text-base">hub</span>
			{m.interchange_group()}
		</h3>

		<div class="flex flex-col gap-3 rounded-lg bg-surface-variant/40 p-3">
			<TextField label={m.interchange_name()} bind:value={groupName} onchange={commitName} />
		</div>

		<div class="flex flex-col gap-2 rounded-lg bg-surface-variant/40 p-3">
			<div
				class="flex items-center justify-between text-xs font-bold tracking-wider text-on-surface-variant uppercase"
			>
				<span>{m.interchange_style()}</span>
				<Tooltip text={m.view_specific_property()}>
					<span class="material-symbols-outlined text-xs text-outline">tune</span>
				</Tooltip>
			</div>
			<div class="grid grid-cols-2 gap-1.5">
				<button
					type="button"
					class="flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors {group.style ===
					'narrow'
						? 'border-primary bg-secondary-container text-on-secondary-container'
						: 'border-outline/20 text-on-surface-variant hover:bg-surface-variant/60'}"
					onclick={() => setStyle('narrow')}
				>
					<span class="material-symbols-outlined text-sm">link</span>
					{m.interchange_style_narrow()}
				</button>
				<button
					type="button"
					class="flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors {group.style ===
					'pill'
						? 'border-primary bg-secondary-container text-on-secondary-container'
						: 'border-outline/20 text-on-surface-variant hover:bg-surface-variant/60'}"
					onclick={() => setStyle('pill')}
				>
					<span class="material-symbols-outlined text-sm">pill</span>
					{m.interchange_style_pill()}
				</button>
			</div>
		</div>

		<div class="flex flex-col gap-2 rounded-lg bg-surface-variant/40 p-3">
			<span class="text-xs font-bold tracking-wider text-on-surface-variant uppercase">
				{m.interchange_members()}
			</span>

			{#if directStations.length > 0 || nestedOnlyStations.length > 0}
				<div class="flex flex-col gap-1">
					{#each directStations as st (st.id)}
						{@const isLabelHidden = group.hiddenLabelStationIds.includes(st.id!)}
						{@const colors = stationLineColors(st.id!)}
						<div class="flex items-center gap-1.5 rounded bg-surface-variant/60 px-2 py-1 text-sm">
							{#if colors.length > 0}
								<div class="flex shrink-0 items-center gap-0.5">
									{#each colors as color, ci (ci)}
										<span class="block h-2.5 w-2.5 rounded-full" style="background:{color}"></span>
									{/each}
								</div>
							{/if}
							<button
								type="button"
								class="flex-1 truncate text-left transition-colors hover:text-primary"
								onclick={() => {
									editorState.setSelection(st.id!);
									editorState.rightTab = 'station';
								}}
							>
								{st.name}
							</button>
							<Tooltip
								text={isLabelHidden ? m.interchange_show_label() : m.interchange_hide_label()}
							>
								<IconButton class="!h-6 !w-6 shrink-0" onclick={() => handleToggleLabel(st.id!)}>
									<span
										class="material-symbols-outlined text-sm {isLabelHidden
											? 'text-on-surface-variant/40'
											: ''}"
									>
										{isLabelHidden ? 'visibility_off' : 'visibility'}
									</span>
								</IconButton>
							</Tooltip>
							<Tooltip text={m.interchange_remove_station()}>
								<IconButton class="!h-6 !w-6 shrink-0" onclick={() => handleRemoveStation(st.id!)}>
									<span class="material-symbols-outlined text-sm">close</span>
								</IconButton>
							</Tooltip>
						</div>
					{/each}

					{#each nestedOnlyStations as st (st.id)}
						{@const isLabelHidden = group.hiddenLabelStationIds.includes(st.id!)}
						{@const colors = stationLineColors(st.id!)}
						<div class="flex items-center gap-1.5 rounded bg-surface-variant/30 px-2 py-1 text-sm">
							<span class="material-symbols-outlined text-xs text-on-surface-variant/60">
								subdirectory_arrow_right
							</span>
							{#if colors.length > 0}
								<div class="flex shrink-0 items-center gap-0.5">
									{#each colors as color, ci (ci)}
										<span class="block h-2 w-2 rounded-full" style="background:{color}"></span>
									{/each}
								</div>
							{/if}
							<button
								type="button"
								class="flex-1 truncate text-left text-xs transition-colors hover:text-primary"
								onclick={() => {
									editorState.setSelection(st.id!);
									editorState.rightTab = 'station';
								}}
							>
								{st.name}
							</button>
							<Tooltip
								text={isLabelHidden ? m.interchange_show_label() : m.interchange_hide_label()}
							>
								<IconButton class="!h-6 !w-6 shrink-0" onclick={() => handleToggleLabel(st.id!)}>
									<span
										class="material-symbols-outlined text-sm {isLabelHidden
											? 'text-on-surface-variant/40'
											: ''}"
									>
										{isLabelHidden ? 'visibility_off' : 'visibility'}
									</span>
								</IconButton>
							</Tooltip>
						</div>
					{/each}
				</div>
			{:else}
				<p class="text-xs text-on-surface-variant/70">{m.interchange_empty()}</p>
			{/if}

			<StationSelector
				label={m.interchange_add_station()}
				excludeIds={group.stationIds}
				onSelect={handleAddStation}
				includeIcon={true}
				class="w-full"
			/>
		</div>

		<div class="flex flex-col gap-2 rounded-lg bg-surface-variant/40 p-3">
			<span class="text-xs font-bold tracking-wider text-on-surface-variant uppercase">
				{m.interchange_nested()}
			</span>

			{#if nestedGroups.length > 0}
				<div class="flex flex-col gap-1">
					{#each nestedGroups as child (child.id)}
						<div class="flex items-center gap-1.5 rounded bg-surface-variant/60 px-2 py-1 text-sm">
							<span class="material-symbols-outlined shrink-0 text-sm text-primary">hub</span>
							<button
								type="button"
								class="flex-1 truncate text-left text-xs font-medium transition-colors hover:text-primary"
								onclick={() => editorState.selectInterchangeGroup(child.id!)}
							>
								{groupDisplayLabel(child)}
							</button>
							<span class="rounded bg-surface px-1.5 py-0.5 text-[10px] text-on-surface-variant">
								{child.style === 'pill' ? m.interchange_style_pill() : m.interchange_style_narrow()}
							</span>
							<Tooltip text={m.interchange_remove_station()}>
								<IconButton class="!h-6 !w-6 shrink-0" onclick={() => handleUnnest(child.id!)}>
									<span class="material-symbols-outlined text-sm">close</span>
								</IconButton>
							</Tooltip>
						</div>
					{/each}
				</div>
			{/if}

			{#if availableGroupsToNest.length > 0}
				<select
					bind:value={selectedChildToAdd}
					onchange={handleNestSelected}
					class="w-full rounded-md border border-outline/20 bg-transparent px-2.5 py-1.5 text-sm"
				>
					<option value="">{m.interchange_add_group()}</option>
					{#each availableGroupsToNest as candidate (candidate.id)}
						<option value={String(candidate.id)}>{groupDisplayLabel(candidate)}</option>
					{/each}
				</select>
			{/if}
		</div>

		<Button variant="filled" onclick={handleDelete}>
			<span class="material-symbols-outlined">link_off</span>
			{m.interchange_delete()}
		</Button>
	</div>
{/if}
