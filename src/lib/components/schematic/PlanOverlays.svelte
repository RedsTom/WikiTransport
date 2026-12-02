<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { StationService } from '$lib/services/StationService';
	import {
		ContextMenu,
		CircularProgress,
		LinePicker,
		Dialog,
		Button,
		TextField
	} from '$lib/components/ui';
	import type { ContextMenuItem } from '$lib/components/ui/ContextMenu.svelte';

	let {
		isTooFar,
		ctxMenuOpen,
		ctxMenuX,
		ctxMenuY,
		ctxMenuItems,
		pendingContextStationId,
		stationNameDialogOpen = $bindable(false),
		pendingStationName = $bindable(''),
		onCloseCtxMenu,
		onConfirmStationName
	}: {
		isTooFar: boolean;
		ctxMenuOpen: boolean;
		ctxMenuX: number;
		ctxMenuY: number;
		ctxMenuItems: ContextMenuItem[];
		pendingContextStationId: number | null;
		stationNameDialogOpen: boolean;
		pendingStationName: string;
		onCloseCtxMenu: () => void;
		onConfirmStationName: () => void;
	} = $props();
</script>

{#if editorState.isSwitchingView}
	<div class="absolute inset-0 z-30 flex items-center justify-center bg-surface-variant">
		<CircularProgress indeterminate class="h-8 w-8" />
	</div>
{/if}

{#if isTooFar}
	<div class="pointer-events-none absolute inset-0 z-20 flex items-start justify-center pt-8">
		<div
			class="rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-500 shadow-lg"
		>
			<span class="material-symbols-outlined align-middle text-sm">explore</span>
			{m.too_far()}
			{m.recenter_before_key()}
			<kbd class="rounded bg-blue-500/20 px-1.5 py-0.5 text-xs">{m.key_space()}</kbd>
			{m.recenter_after_key()}
		</div>
	</div>
{/if}

{#if ctxMenuOpen}
	<ContextMenu
		open={ctxMenuOpen}
		x={ctxMenuX}
		y={ctxMenuY}
		items={ctxMenuItems}
		onclose={onCloseCtxMenu}
	>
		{#snippet submenu(item, close)}
			{#if item.searchable && pendingContextStationId !== null}
				{@const routePointLines = new Set(
					(editorState.routePointsByStation.get(pendingContextStationId) ?? [])
						.map((rp) => rp.lineId)
						.filter((id) => id !== null)
				)}
				{#if item.icon === 'add_circle'}
					<LinePicker
						onSelect={async (lineId) => {
							const rps = editorState.routePointsByLine.get(lineId) ?? [];
							const maxOrder = rps.reduce((max, rp) => Math.max(max, rp.order), 0);
							await StationService.addStationToLine(lineId, pendingContextStationId, maxOrder + 1);
							await editorState.loadRoutePoints();
							close();
						}}
						excludeLineIds={routePointLines}
					/>
				{:else if item.icon === 'remove_circle'}
					<LinePicker
						onSelect={async (lineId) => {
							await StationService.removeStationFromLine(lineId, pendingContextStationId);
							await editorState.loadRoutePoints();
							close();
						}}
						onlyShowLineIds={routePointLines}
					/>
				{/if}
			{/if}
		{/snippet}
	</ContextMenu>
{/if}

<Dialog
	bind:open={stationNameDialogOpen}
	onclose={() => {
		stationNameDialogOpen = false;
	}}
>
	{#snippet icon()}
		<span class="material-symbols-outlined text-blue-500">add_location</span>
	{/snippet}
	{#snippet title()}{m.new_station()}{/snippet}

	<TextField
		label={m.name()}
		bind:value={pendingStationName}
		autofocus
		onkeydown={(e: KeyboardEvent) => {
			if (e.key === 'Enter') onConfirmStationName();
		}}
	/>

	{#snippet actions()}
		<Button
			variant="text"
			onclick={() => {
				stationNameDialogOpen = false;
			}}
		>
			{m.cancel()}
		</Button>
		<Button variant="filled" disabled={!pendingStationName.trim()} onclick={onConfirmStationName}>
			{m.create()}
		</Button>
	{/snippet}
</Dialog>
