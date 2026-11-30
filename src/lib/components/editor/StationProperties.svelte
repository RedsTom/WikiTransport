<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { StationService } from '$lib/services/StationService';
	import { ViewStationService } from '$lib/services/ViewStationService';
	import { EditorService } from '$lib/services/EditorService';

	import {
		Button,
		TextField,
		Dialog,
		NumberInput,
		Tooltip,
		IconButton,
		StationSelector
	} from '$lib/components/ui';
	import { SNAP_SIZE } from '$lib/constants/schematic';
	import { snapToGrid } from '$lib/utils/schematic';
	import StationLabelControls from './properties/StationLabelControls.svelte';
	import InterchangeBadgeControls from './properties/InterchangeBadgeControls.svelte';
	import AnchorProperties from './properties/AnchorProperties.svelte';
	import {
		collectGroupStationIds,
		findStationInterchangeGroups
	} from '$lib/utils/interchange-links';
	import type {
		InterchangeBadgeMode,
		InterchangeBadgeDirection,
		InterchangeGroup,
		Line
	} from '$lib/types';

	let stationName = $state('');
	let stationSubtitle = $state('');
	let labelDir = $state('E');
	let labelAnchor = $state('E');
	let subtitleAlign = $state('');
	let anchorDx = $state(14);
	let anchorDy = $state(14);
	let interchangeBadgeMode = $state<InterchangeBadgeMode>('station');
	let interchangeBadgeDir = $state<InterchangeBadgeDirection>('S');
	let posX = $state(0);
	let posY = $state(0);
	let ratioLocked = $state(false);
	let lockedRatio = $state(1);
	let deleteConfirmOpen = $state(false);

	let selectedStation = $derived(
		editorState.stations.find((s) => s.id === editorState.selectedStationId)
	);

	let isMultiStation = $derived(editorState.selectedStationIds.length > 1);

	let targetStationIds = $derived(
		editorState.selectedStationIds.length > 0
			? editorState.selectedStationIds
			: selectedStation?.id != null
				? [selectedStation.id]
				: []
	);

	let anySelectedHasSubtitle = $derived(
		targetStationIds.some((sid) => Boolean(editorState.stationMap.get(sid)?.subtitle))
	);

	let servingLinesAtStation = $derived.by(() => {
		if (targetStationIds.length === 0) return [];
		const linkedIds = targetStationIds.flatMap((sid) => editorState.linkedStationIds(sid));
		const lineIds = [
			...new Set(
				editorState.routePoints
					.filter((rp) => linkedIds.includes(rp.stationId))
					.map((rp) => rp.lineId)
			)
		];
		return lineIds
			.map((id) => editorState.lines.find((l) => l.id === id))
			.filter(Boolean) as Line[];
	});

	let hiddenBadgeLineIds = $derived.by(() => {
		if (!selectedStation) return new Set<number>();
		return new Set(editorState.stationHiddenInterchangeLineIds(selectedStation));
	});

	let effectiveHiddenLines = $derived.by(() => {
		if (!selectedStation) return new Set<number>();
		return editorState.effectiveHiddenLineIds;
	});

	let hasInterchangeBadges = $derived.by(() => {
		if (!selectedStation || editorState.isGlobalView) return false;
		return servingLinesAtStation.some((line) => effectiveHiddenLines.has(line.id!));
	});

	$effect(() => {
		if (selectedStation) {
			stationName = selectedStation.name;
			stationSubtitle = selectedStation.subtitle ?? '';
			labelDir = editorState.stationLabelDirection(selectedStation);
			labelAnchor = editorState.stationLabelAnchor(selectedStation);
			subtitleAlign = editorState.stationSubtitleAlign(selectedStation) ?? '';
			anchorDx = editorState.stationAnchorDx(selectedStation);
			anchorDy = editorState.stationAnchorDy(selectedStation);
			interchangeBadgeMode = editorState.stationInterchangeBadgeMode(selectedStation);
			interchangeBadgeDir = editorState.stationInterchangeBadgeDirection(selectedStation);
			const p = editorState.stationPosition(selectedStation);
			posX = p.x;
			posY = p.y;
		}
	});

	function applyViewStationsInMemory(
		viewId: number,
		ids: number[],
		updates: Partial<import('$lib/types').ViewStation>
	) {
		const additions: import('$lib/types').ViewStation[] = [];
		for (const sid of ids) {
			const existing = editorState.viewStations.find(
				(vs) => vs.viewId === viewId && vs.stationId === sid
			);
			if (existing) {
				Object.assign(existing, updates);
			} else {
				const station = editorState.stations.find((s) => s.id === sid);
				if (station) {
					additions.push({
						id: undefined,
						viewId,
						stationId: sid,
						schematicX: station.schematicX,
						schematicY: station.schematicY,
						...updates
					} as import('$lib/types').ViewStation);
				}
			}
		}
		if (additions.length > 0) {
			editorState.viewStations = [...editorState.viewStations, ...additions];
		}
	}

	async function setInterchangeBadgeMode(mode: InterchangeBadgeMode) {
		interchangeBadgeMode = mode;
		if (editorState.activeViewId === null) return;
		const viewId = editorState.activeViewId;
		const ids = [...targetStationIds];
		applyViewStationsInMemory(viewId, ids, { interchangeBadgeMode: mode });
		await ViewStationService.bulkUpdateViewStations(viewId, ids, { interchangeBadgeMode: mode });
	}

	async function setInterchangeBadgeDirection(dir: InterchangeBadgeDirection) {
		interchangeBadgeDir = dir;
		if (editorState.activeViewId === null) return;
		const viewId = editorState.activeViewId;
		const ids = [...targetStationIds];
		applyViewStationsInMemory(viewId, ids, { interchangeBadgeDirection: dir });
		await ViewStationService.bulkUpdateViewStations(viewId, ids, {
			interchangeBadgeDirection: dir
		});
	}

	async function toggleInterchangeBadgeLine(lineId: number, hidden: boolean) {
		if (editorState.activeViewId === null) return;
		const viewId = editorState.activeViewId;
		const ids = [...targetStationIds];
		for (const sid of ids) {
			await ViewStationService.toggleInterchangeLine(viewId, sid, lineId, hidden);
			const existing = editorState.viewStations.find(
				(vs) => vs.viewId === viewId && vs.stationId === sid
			);
			if (existing) {
				const hiddenIds = existing.hiddenInterchangeLineIds ?? [];
				if (hidden && !hiddenIds.includes(lineId)) {
					existing.hiddenInterchangeLineIds = [...hiddenIds, lineId];
				} else if (!hidden && hiddenIds.includes(lineId)) {
					existing.hiddenInterchangeLineIds = hiddenIds.filter((id) => id !== lineId);
				}
			}
		}
	}

	async function updateStation(name: string) {
		if (selectedStation?.id) {
			try {
				selectedStation.name = name;
				await StationService.updateStation(selectedStation.id, { name });
			} catch (err) {
				console.error('updateStation failed', err);
			}
		}
	}

	async function updateSubtitle(subtitle: string) {
		if (selectedStation?.id) {
			try {
				selectedStation.subtitle = subtitle || undefined;
				await StationService.updateStation(selectedStation.id, { subtitle: subtitle || undefined });
			} catch (err) {
				console.error('updateSubtitle failed', err);
			}
		}
	}

	async function applyStationUpdate(
		partialStation: Partial<import('$lib/types').Station>,
		viewUpdates?: Partial<import('$lib/types').ViewStation>
	) {
		const ids = [...targetStationIds];
		if (ids.length === 0) return;

		try {
			if (editorState.isGlobalView) {
				for (const sid of ids) {
					const st = editorState.stations.find((s) => s.id === sid);
					if (st) Object.assign(st, partialStation);
				}
				await StationService.bulkUpdateStations(ids, partialStation);
			} else if (editorState.activeViewId !== null && viewUpdates) {
				const viewId = editorState.activeViewId;
				applyViewStationsInMemory(viewId, ids, viewUpdates);
				await ViewStationService.bulkUpdateViewStations(viewId, ids, viewUpdates);
			}
		} catch (err) {
			console.error('applyStationUpdate failed', err);
		}
	}

	async function setLabelDirection(dir: string) {
		labelDir = dir;
		await applyStationUpdate({ labelDirection: dir }, { labelDirection: dir });
	}

	async function setSubtitleAlign(align: string) {
		subtitleAlign = align;
		const val = align || undefined;
		await applyStationUpdate({ subtitleAlign: val }, { subtitleAlign: val });
	}

	async function setLabelAnchor(anchor: string) {
		labelAnchor = anchor;
		await applyStationUpdate({ labelAnchor: anchor }, { labelAnchor: anchor });
	}

	async function setPositionX(x: number) {
		const snappedX = snapToGrid(x);
		posX = snappedX;
		const ids = [...targetStationIds];
		for (const sid of ids) {
			const st = editorState.stations.find((s) => s.id === sid);
			if (!st) continue;
			const cur = editorState.stationPosition(st);
			await EditorService.updateViewStationPosition(editorState, sid, snappedX, cur.y);
		}
	}

	async function setPositionY(y: number) {
		const snappedY = snapToGrid(y);
		posY = snappedY;
		const ids = [...targetStationIds];
		for (const sid of ids) {
			const st = editorState.stations.find((s) => s.id === sid);
			if (!st) continue;
			const cur = editorState.stationPosition(st);
			await EditorService.updateViewStationPosition(editorState, sid, cur.x, snappedY);
		}
	}

	function toggleRatioLock() {
		if (!ratioLocked && anchorDx !== 0 && anchorDy !== 0) {
			lockedRatio = anchorDx / anchorDy;
		}
		ratioLocked = !ratioLocked;
	}

	async function setAnchorDx(d: number) {
		if (ratioLocked) {
			const newDy = Math.round(d / lockedRatio);
			anchorDy = newDy;
			await commitAnchorPair(d, newDy);
		} else {
			await commitAnchorDx(d);
		}
	}

	async function setAnchorDy(d: number) {
		if (ratioLocked) {
			const newDx = Math.round(d * lockedRatio);
			anchorDx = newDx;
			await commitAnchorPair(newDx, d);
		} else {
			await commitAnchorDy(d);
		}
	}

	async function commitAnchorPair(dx: number, dy: number) {
		await applyStationUpdate({ anchorDx: dx, anchorDy: dy }, { anchorDx: dx, anchorDy: dy });
	}

	async function commitAnchorDx(d: number) {
		anchorDx = d;
		await applyStationUpdate({ anchorDx: d }, { anchorDx: d });
	}

	async function commitAnchorDy(d: number) {
		anchorDy = d;
		await applyStationUpdate({ anchorDy: d }, { anchorDy: d });
	}

	let stationInterchangeGroups = $derived<InterchangeGroup[]>(
		selectedStation?.id != null
			? findStationInterchangeGroups(editorState.interchangeGroups, selectedStation.id)
			: []
	);

	let interchangeExcludeIds = $derived.by(() => {
		const ids: number[] = [];
		if (selectedStation?.id != null) ids.push(selectedStation.id);
		const primary = stationInterchangeGroups[0];
		if (primary) {
			for (const sid of primary.stationIds) {
				if (!ids.includes(sid)) ids.push(sid);
			}
		}
		return ids;
	});

	function groupDisplayLabel(g: InterchangeGroup): string {
		if (g.name) return g.name;
		const ids = g.id != null ? collectGroupStationIds(editorState.interchangeGroups, g.id) : [];
		const names = ids
			.map((id) => editorState.stationMap.get(id)?.name)
			.filter((n): n is string => Boolean(n));
		if (names.length > 0) return names.slice(0, 2).join(' / ') + (names.length > 2 ? '…' : '');
		return m.interchange_unnamed();
	}

	async function addStationToInterchangeGroup(otherStationId: number) {
		if (!selectedStation?.id) return;
		const primary = stationInterchangeGroups[0];
		if (primary?.id != null) {
			await EditorService.addStationToInterchange(editorState, primary.id, otherStationId);
		} else {
			await EditorService.createInterchangeGroup(editorState, [selectedStation.id, otherStationId]);
		}
	}

	async function removeFromGroup(groupId: number) {
		if (!selectedStation?.id) return;
		await EditorService.removeStationFromInterchange(editorState, groupId, selectedStation.id);
	}

	async function handleDeleteStation() {
		const ids = [...targetStationIds];
		for (const sid of ids) {
			await EditorService.deleteStation(editorState, sid);
		}
	}
</script>

{#if selectedStation}
	<div class="flex flex-col gap-4">
		<h3 class="text-sm font-bold tracking-wider text-primary uppercase">
			{isMultiStation ? `${editorState.selectedStationIds.length} ${m.stations()}` : m.station()}
		</h3>

		{#if !isMultiStation}
			<div class="flex flex-col gap-3 rounded-lg bg-surface-variant/40 p-3">
				<TextField
					label={m.name()}
					bind:value={stationName}
					onchange={() => updateStation(stationName)}
				/>
				<TextField
					label={m.subtitle()}
					bind:value={stationSubtitle}
					onchange={() => updateSubtitle(stationSubtitle)}
				/>
			</div>
		{/if}

		<div class="flex flex-col gap-2 rounded-lg bg-surface-variant/40 p-3">
			<div class="flex items-center justify-between text-sm text-on-surface-variant">
				<span>{m.position()}</span>
			</div>
			<div class="flex gap-2">
				<NumberInput
					label="X"
					step={SNAP_SIZE}
					bind:value={posX}
					onchange={() => setPositionX(posX)}
					class="flex-1"
				/>
				<NumberInput
					label="Y"
					step={SNAP_SIZE}
					bind:value={posY}
					onchange={() => setPositionY(posY)}
					class="flex-1"
				/>
			</div>
		</div>

		{#if isMultiStation}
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
				<Button
					variant="outlined"
					onclick={() =>
						EditorService.groupStationsAsInterchange(editorState, editorState.selectedStationIds)}
				>
					<span class="material-symbols-outlined text-base">link</span>
					{m.group_interchange()}
				</Button>
			</div>
		{:else}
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
								{#if g.stationIds.includes(selectedStation.id!)}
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
			</div>
		{/if}

		<StationLabelControls
			subtitle={isMultiStation ? (anySelectedHasSubtitle ? '1' : '') : stationSubtitle}
			{subtitleAlign}
			{labelDir}
			{labelAnchor}
			{anchorDx}
			{anchorDy}
			{ratioLocked}
			onsubtitlealign={setSubtitleAlign}
			onlabeldir={setLabelDirection}
			onlabelanchor={setLabelAnchor}
			onanchordx={setAnchorDx}
			onanchordy={setAnchorDy}
			ontoggleratio={toggleRatioLock}
		/>

		{#if hasInterchangeBadges}
			<InterchangeBadgeControls
				mode={interchangeBadgeMode}
				direction={interchangeBadgeDir}
				servingLines={servingLinesAtStation}
				hiddenLineIds={effectiveHiddenLines}
				{hiddenBadgeLineIds}
				onchangeMode={setInterchangeBadgeMode}
				onchangeDirection={setInterchangeBadgeDirection}
				ontoggleLine={toggleInterchangeBadgeLine}
			/>
		{/if}

		<Button variant="filled" onclick={() => (deleteConfirmOpen = true)}>
			<span class="material-symbols-outlined">delete</span>
			{m.delete()}
		</Button>

		<Dialog bind:open={deleteConfirmOpen}>
			{#snippet icon()}
				<span class="material-symbols-outlined">delete</span>
			{/snippet}
			{#snippet title()}{m.delete()}{/snippet}
			<p>{m.delete_station_confirm()}</p>
			{#snippet actions()}
				<Button variant="text" onclick={() => (deleteConfirmOpen = false)}>{m.cancel()}</Button>
				<Button
					variant="filled"
					autofocus
					onclick={async () => {
						await handleDeleteStation();
						deleteConfirmOpen = false;
					}}
				>
					{m.delete()}
				</Button>
			{/snippet}
		</Dialog>
	</div>
{:else if editorState.selectedAnchorId !== null}
	<AnchorProperties />
{/if}
