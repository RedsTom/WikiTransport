<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { StationService } from '$lib/services/StationService';
	import { ViewStationService } from '$lib/services/ViewStationService';
	import { EditorService } from '$lib/services/EditorService';
	import { Button, TextField, Dialog, NumberInput } from '$lib/components/ui';
	import { SNAP_SIZE } from '$lib/constants/schematic';
	import { snapToGrid } from '$lib/utils/schematic';
	import StationLabelControls from './properties/StationLabelControls.svelte';
	import InterchangeBadgeControls from './properties/InterchangeBadgeControls.svelte';
	import StationInterchangeControls from './properties/StationInterchangeControls.svelte';
	import AnchorProperties from './properties/AnchorProperties.svelte';
	import type {
		InterchangeBadgeMode,
		InterchangeBadgeDirection,
		Line,
		Station,
		ViewStation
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
		editorState.selectedStationId != null
			? editorState.stationMap.get(editorState.selectedStationId)
			: undefined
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
		return lineIds.map((id) => editorState.lineMap.get(id)).filter((l): l is Line => l != null);
	});

	let hiddenBadgeLineIds = $derived(
		selectedStation
			? new Set(editorState.stationHiddenInterchangeLineIds(selectedStation))
			: new Set<number>()
	);

	let effectiveHiddenLines = $derived(
		selectedStation ? editorState.effectiveHiddenLineIds : new Set<number>()
	);

	let hasInterchangeBadges = $derived(
		Boolean(selectedStation) &&
			!editorState.isGlobalView &&
			servingLinesAtStation.some((line) => effectiveHiddenLines.has(line.id!))
	);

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

	async function setInterchangeBadgeMode(mode: InterchangeBadgeMode) {
		interchangeBadgeMode = mode;
		if (editorState.activeViewId === null) return;
		const viewId = editorState.activeViewId;
		const ids = [...targetStationIds];
		EditorService.applyViewStationsInMemory(editorState, viewId, ids, {
			interchangeBadgeMode: mode
		});
		await ViewStationService.bulkUpdateViewStations(viewId, ids, { interchangeBadgeMode: mode });
	}

	async function setInterchangeBadgeDirection(dir: InterchangeBadgeDirection) {
		interchangeBadgeDir = dir;
		if (editorState.activeViewId === null) return;
		const viewId = editorState.activeViewId;
		const ids = [...targetStationIds];
		EditorService.applyViewStationsInMemory(editorState, viewId, ids, {
			interchangeBadgeDirection: dir
		});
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
			const hiddenIds = existing?.hiddenInterchangeLineIds ?? [];
			const nextHiddenIds =
				hidden && !hiddenIds.includes(lineId)
					? [...hiddenIds, lineId]
					: !hidden
						? hiddenIds.filter((id) => id !== lineId)
						: hiddenIds;
			EditorService.applyViewStationsInMemory(editorState, viewId, [sid], {
				hiddenInterchangeLineIds: nextHiddenIds
			});
		}
	}

	async function updateStation(name: string) {
		if (selectedStation?.id) {
			selectedStation.name = name;
			await StationService.updateStation(selectedStation.id, { name });
		}
	}

	async function updateSubtitle(subtitle: string) {
		if (selectedStation?.id) {
			selectedStation.subtitle = subtitle || undefined;
			await StationService.updateStation(selectedStation.id, { subtitle: subtitle || undefined });
		}
	}

	async function applyStationUpdate(
		partialStation: Partial<Station>,
		viewUpdates?: Partial<ViewStation>
	) {
		const ids = [...targetStationIds];
		if (ids.length === 0) return;

		if (editorState.isGlobalView) {
			for (const sid of ids) {
				const st = editorState.stationMap.get(sid);
				if (st) Object.assign(st, partialStation);
			}
			await StationService.bulkUpdateStations(ids, partialStation);
		} else if (editorState.activeViewId !== null && viewUpdates) {
			const viewId = editorState.activeViewId;
			EditorService.applyViewStationsInMemory(editorState, viewId, ids, viewUpdates);
			await ViewStationService.bulkUpdateViewStations(viewId, ids, viewUpdates);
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
		for (const sid of targetStationIds) {
			const st = editorState.stationMap.get(sid);
			if (!st) continue;
			const cur = editorState.stationPosition(st);
			await EditorService.updateViewStationPosition(editorState, sid, snappedX, cur.y);
		}
	}

	async function setPositionY(y: number) {
		const snappedY = snapToGrid(y);
		posY = snappedY;
		for (const sid of targetStationIds) {
			const st = editorState.stationMap.get(sid);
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
		anchorDx = d;
		if (ratioLocked) {
			anchorDy = Math.round(d / lockedRatio);
			await applyStationUpdate({ anchorDx: d, anchorDy }, { anchorDx: d, anchorDy });
		} else {
			await applyStationUpdate({ anchorDx: d }, { anchorDx: d });
		}
	}

	async function setAnchorDy(d: number) {
		anchorDy = d;
		if (ratioLocked) {
			anchorDx = Math.round(d * lockedRatio);
			await applyStationUpdate({ anchorDx, anchorDy: d }, { anchorDx, anchorDy: d });
		} else {
			await applyStationUpdate({ anchorDy: d }, { anchorDy: d });
		}
	}

	async function handleDeleteStation() {
		await EditorService.deleteStations(editorState, [...targetStationIds]);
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

		<StationInterchangeControls stationId={selectedStation.id} {isMultiStation} />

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
