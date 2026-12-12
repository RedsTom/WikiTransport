<script lang="ts">
	import * as Popover from '$lib/components/ui/popover';
	import { Button as ShadcnButton } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { StationService } from '$lib/services/StationService';
	import { EditorService } from '$lib/services/EditorService';
	import { findStationInterchangeGroups } from '$lib/utils/interchange-links';

	import {
		IconButton,
		Tooltip,
		StationSelector,
		ModeButton,
		LinePicker,
		Icon
	} from '$lib/components/ui';

	let {
		onaddstation = () => {},
		onaddanchor = () => {}
	}: {
		onaddstation: () => void;
		onaddanchor: () => void;
	} = $props();

	let stationOnLine = $derived(
		editorState.selectedLineId !== null &&
			editorState.selectedStationId !== null &&
			editorState.routePoints.some(
				(rp) =>
					rp.lineId === editorState.selectedLineId && rp.stationId === editorState.selectedStationId
			)
	);

	let addToLineVisible = $derived(
		editorState.selectedLineId !== null && editorState.selectedStationId !== null && !stationOnLine
	);

	let beforeAfterVisible = $derived(
		editorState.selectedLineId !== null && editorState.selectedStationId !== null && stationOnLine
	);

	async function handleAddToLine() {
		if (editorState.selectedLineId === null || editorState.selectedStationId === null) return;
		const existing = editorState.routePoints.filter(
			(rp) => rp.lineId === editorState.selectedLineId
		);
		const maxOrder = existing.length > 0 ? Math.max(...existing.map((rp) => rp.order)) : 0;
		await StationService.addStationToLine(
			editorState.selectedLineId,
			editorState.selectedStationId,
			maxOrder + 1
		);
		await editorState.loadRoutePoints();
	}

	function startAddPlacement(before: boolean) {
		if (editorState.selectedLineId === null || editorState.selectedStationId === null) return;
		const rp = editorState.routePoints.find(
			(r) =>
				r.lineId === editorState.selectedLineId && r.stationId === editorState.selectedStationId
		);
		if (!rp) return;
		editorState.pendingLineInsert = { refStationId: editorState.selectedStationId, before };
		editorState.placementMode = 'station';
	}

	function handleStationShortcut(e: KeyboardEvent) {
		const target = e.target as HTMLElement;
		if (target.matches('input, textarea, select, [contenteditable]')) return;
		if (e.key === 's' || e.key === 'S') {
			e.preventDefault();
			if (editorState.placementMode === 'station') {
				editorState.placementMode = null;
				editorState.pendingLineInsert = null;
			} else if (beforeAfterVisible) {
				if (e.shiftKey) {
					startAddPlacement(true);
				} else {
					startAddPlacement(false);
				}
			} else {
				editorState.placementMode = 'station';
			}
		}
	}

	let linePickerOpen = $state(false);

	let selectedLineChip = $derived(
		editorState.lines.find((l) => l.id === editorState.selectedLineId)
	);

	let anySelectedStationGrouped = $derived(
		editorState.selectedStationIds.some(
			(sid) => findStationInterchangeGroups(editorState.interchangeGroups, sid).length > 0
		)
	);
</script>

<svelte:window onkeydown={handleStationShortcut} />

<div
	class="absolute bottom-4 left-1/2 z-30 flex max-w-[80vw] -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-popover/95 px-4 py-1.5 shadow-lg backdrop-blur-sm"
>
	<!-- Line selector -->
	<div class="relative flex shrink items-center gap-1">
		<div
			class="h-3 w-3 shrink-0 rounded-full"
			style="background-color: {selectedLineChip?.color || '#ccc'}"
		></div>
		<Popover.Root bind:open={linePickerOpen}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<ShadcnButton
						{...props}
						variant="ghost"
						size="sm"
						class="max-w-[12rem] gap-1 truncate font-medium"
					>
						<span class="truncate">{selectedLineChip?.name || m.no_line_selected()}</span>
						<Icon name="unfold_more" class="size-4 shrink-0 text-muted-foreground" />
					</ShadcnButton>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content side="top" align="start" class="w-60 p-0">
				<LinePicker
					onSelect={(id) => {
						editorState.selectedLineId = id;
						linePickerOpen = false;
					}}
				/>
			</Popover.Content>
		</Popover.Root>
		{#if selectedLineChip}
			<Tooltip text={`${m.deselect_line()} (D)`}>
				<IconButton
					class="shrink-0"
					onclick={() => {
						editorState.selectedLineId = null;
					}}
				>
					<Icon name="close" class="size-4" />
				</IconButton>
			</Tooltip>
		{/if}
	</div>

	<Separator orientation="vertical" class="h-5" />

	<!-- Station selector -->
	<div class="relative flex shrink items-center gap-1">
		<Icon name="location_on" class="size-4 shrink-0 text-on-surface-variant" />
		{#if editorState.isMultiSelecting}
			<span class="text-xs font-medium text-primary"
				>{editorState.selectedStationIds.length} {m.stations().toLowerCase()}</span
			>
			<Tooltip text={m.group_interchange()}>
				<IconButton
					class="shrink-0 !text-primary"
					onclick={() =>
						EditorService.groupStationsAsInterchange(editorState, editorState.selectedStationIds)}
				>
					<Icon name="link" class="size-4" />
				</IconButton>
			</Tooltip>
			{#if anySelectedStationGrouped}
				<Tooltip text={m.ungroup_interchange()}>
					<IconButton
						class="shrink-0"
						onclick={() =>
							EditorService.ungroupStationsFromInterchange(
								editorState,
								editorState.selectedStationIds
							)}
					>
						<Icon name="link_off" class="size-4" />
					</IconButton>
				</Tooltip>
			{/if}
			<Tooltip text={m.deselect_station()}>
				<IconButton
					class="shrink-0"
					onclick={() => {
						editorState.clearSelection();
					}}
				>
					<Icon name="close" class="size-4" />
				</IconButton>
			</Tooltip>
		{:else}
			<StationSelector
				selectedId={editorState.selectedStationId}
				label={m.no_station_selected()}
				onSelect={(id) => {
					editorState.setSelection(id);
				}}
				includeIcon={false}
				class="w-auto"
			/>
			{#if editorState.selectedStationId !== null}
				<Tooltip text={m.deselect_station()}>
					<IconButton
						class="shrink-0"
						onclick={() => {
							editorState.clearSelection();
						}}
					>
						<Icon name="close" class="size-4" />
					</IconButton>
				</Tooltip>
			{/if}
		{/if}
	</div>

	<Separator orientation="vertical" class="h-5" />

	<!-- Action buttons -->
	{#if addToLineVisible}
		<Tooltip text={m.add_station_to_line()}>
			<IconButton class="shrink-0 !text-primary" onclick={handleAddToLine}>
				<Icon name="add_circle" class="size-4" />
			</IconButton>
		</Tooltip>
	{:else if beforeAfterVisible}
		<ModeButton
			active={editorState.placementMode === 'station' &&
				editorState.pendingLineInsert?.before === true}
			inactiveIcon="new_label"
			iconStyle="transform: scaleX(-1)"
			tooltipInactive={`${m.add_station_before()} (⇧+S)`}
			tooltipActive={`${m.cancel()} (Esc)`}
			onactive={() => startAddPlacement(true)}
			oninactive={() => {
				editorState.placementMode = null;
				editorState.pendingLineInsert = null;
			}}
		/>
		<ModeButton
			active={editorState.placementMode === 'station' &&
				editorState.pendingLineInsert?.before === false}
			inactiveIcon="new_label"
			tooltipInactive={`${m.add_station_after()} (S)`}
			tooltipActive={`${m.cancel()} (Esc)`}
			onactive={() => startAddPlacement(false)}
			oninactive={() => {
				editorState.placementMode = null;
				editorState.pendingLineInsert = null;
			}}
		/>
	{:else}
		<ModeButton
			active={editorState.placementMode === 'station'}
			inactiveIcon="add_location"
			tooltipInactive={`${m.add_station()} (S)`}
			tooltipActive={`${m.cancel()} (Esc)`}
			onactive={onaddstation}
			oninactive={() => {
				editorState.placementMode = null;
				editorState.pendingLineInsert = null;
			}}
		/>
	{/if}

	<ModeButton
		active={editorState.placementMode === 'anchor'}
		inactiveIcon="anchor"
		tooltipInactive={`${m.add_anchor()} (A)`}
		tooltipActive={`${m.cancel()} (Esc)`}
		onactive={onaddanchor}
		oninactive={() => {
			editorState.placementMode = null;
			editorState.pendingLineInsert = null;
		}}
	/>
</div>
