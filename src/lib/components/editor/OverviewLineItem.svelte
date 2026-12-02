<script lang="ts">
	import { dndzone, type DndEvent } from 'svelte-dnd-action';
	import { flip } from 'svelte/animate';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { EditorService } from '$lib/services/EditorService';
	import type { Line, RoutePoint } from '$lib/types';
	import { IconButton, Tooltip, StationSelector } from '$lib/components/ui';
	import { DND_DROP_TARGET_STYLE } from '$lib/constants/schematic';

	export type LineStationDndItem = RoutePoint & { stationName: string };

	let {
		line,
		isExpanded,
		items = [],
		onToggleExpand,
		onSelectLine,
		onSelectStationOnLine,
		onChangeLineType,
		onRemoveRoutePoint,
		onAddStationToLine,
		onDndConsider,
		onDndFinalize,
		onLineContextMenu,
		onStationContextMenu
	}: {
		line: Line;
		isExpanded: boolean;
		items: LineStationDndItem[];
		onToggleExpand: (lineId: number) => void;
		onSelectLine: (lineId: number) => void;
		onSelectStationOnLine: (stationId: number, lineId: number) => void;
		onChangeLineType: (line: Line, newTypeId: number) => void;
		onRemoveRoutePoint: (rpId: number) => void;
		onAddStationToLine: (lineId: number, stationId: number) => void;
		onDndConsider: (e: CustomEvent<DndEvent<LineStationDndItem>>) => void;
		onDndFinalize: (e: CustomEvent<DndEvent<LineStationDndItem>>) => void;
		onLineContextMenu: (e: MouseEvent, lineId: number) => void;
		onStationContextMenu: (
			e: MouseEvent,
			stationId: number,
			lineId: number,
			rpId: number | undefined
		) => void;
	} = $props();

	const flipDurationMs = 200;

	let isSelected = $derived(editorState.selectedLineId === line.id);
	let transitType = $derived(editorState.transitTypes.find((t) => t.id === line.transitTypeId));
	let lineRps = $derived(
		[...editorState.routePoints]
			.filter((rp) => rp.lineId === line.id)
			.sort((a, b) => a.order - b.order)
	);
</script>

<div class="flex flex-col gap-0.5">
	<div
		class="group flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1.5 transition-colors {isSelected
			? 'bg-secondary-container text-on-secondary-container'
			: 'hover:bg-surface-variant'}"
		onclick={() => onSelectLine(line.id!)}
		oncontextmenu={(e: MouseEvent) => {
			e.preventDefault();
			e.stopPropagation();
			onLineContextMenu(e, line.id!);
		}}
		role="button"
		tabindex="0"
		onkeydown={(e) => e.key === 'Enter' && onSelectLine(line.id!)}
		draggable="true"
		ondragstart={(e) => {
			e.dataTransfer?.setData('text/plain', String(line.id!));
		}}
	>
		<span
			class="material-symbols-outlined text-sm text-on-surface-variant"
			role="button"
			tabindex="0"
			onclick={(e: MouseEvent) => {
				e.stopPropagation();
				onToggleExpand(line.id!);
			}}
			onkeydown={(e: KeyboardEvent) => {
				if (e.key === 'Enter') {
					e.stopPropagation();
					onToggleExpand(line.id!);
				}
			}}
		>
			{isExpanded ? 'expand_more' : 'chevron_right'}
		</span>
		<div
			class="h-4 w-4 shrink-0 border border-outline/20"
			style="background-color: {line.color}; border-radius: {transitType?.iconShape === 'square'
				? '4px'
				: transitType?.iconShape === 'circle'
					? '50%'
					: '8px'}; transform: {transitType?.iconShape === 'diamond' ? 'rotate(45deg)' : 'none'};"
		></div>
		<span class="flex-1 truncate text-sm font-medium">{line.name}</span>
		<div
			class="opacity-0 transition-opacity group-hover:opacity-100"
			onclick={(e: MouseEvent) => e.stopPropagation()}
			role="none"
		>
			<div class="flex items-center gap-0.5">
				{#if !editorState.isGlobalView}
					<Tooltip
						text={editorState.effectiveHiddenLineIds.has(line.id!) ? m.show_line() : m.hide_line()}
					>
						<IconButton onclick={() => EditorService.toggleLineVisibility(editorState, line.id!)}>
							<span class="material-symbols-outlined text-sm">
								{editorState.effectiveHiddenLineIds.has(line.id!) ? 'visibility_off' : 'visibility'}
							</span>
						</IconButton>
					</Tooltip>
				{/if}
				<select
					value={line.transitTypeId}
					onchange={(e: Event) =>
						onChangeLineType(line, Number((e.target as HTMLSelectElement).value))}
					onclick={(e: MouseEvent) => e.stopPropagation()}
					class="w-20 rounded-md border border-outline/20 bg-transparent px-1.5 py-0.5 text-xs"
				>
					{#each editorState.transitTypes as t (t.id)}
						<option value={t.id}>{t.name}</option>
					{/each}
				</select>
			</div>
		</div>
	</div>
	{#if isExpanded}
		<div class="ml-2 flex flex-col gap-0.5 border-l-2 border-outline/10 pl-2">
			{#if items.length > 0}
				<div
					use:dndzone={{
						items,
						flipDurationMs,
						dropTargetStyle: DND_DROP_TARGET_STYLE
					}}
					onconsider={onDndConsider}
					onfinalize={onDndFinalize}
					class="flex flex-col gap-0.5"
				>
					{#each items as rp (rp.id)}
						{@const st = editorState.stationMap.get(rp.stationId)}
						{@const isStationSelected =
							editorState.selectedStationId === rp.stationId &&
							editorState.selectedLineId === line.id}
						<div
							animate:flip={{ duration: flipDurationMs }}
							class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors {isStationSelected
								? 'bg-secondary-container text-on-secondary-container'
								: 'hover:bg-surface-variant'}"
							onclick={() => onSelectStationOnLine(rp.stationId, line.id!)}
							oncontextmenu={(e: MouseEvent) => {
								e.preventDefault();
								e.stopPropagation();
								onStationContextMenu(e, rp.stationId, line.id!, rp.id);
							}}
							role="button"
							tabindex="0"
							onkeydown={(e) => e.key === 'Enter' && onSelectStationOnLine(rp.stationId, line.id!)}
						>
							<span class="material-symbols-outlined text-sm text-on-surface-variant"
								>location_on</span
							>
							<span class="flex-1 truncate">{st?.name || m.unknown_station()}</span>
							<div onclick={(e: MouseEvent) => e.stopPropagation()} role="none">
								<IconButton class="!h-6 !w-6" onclick={() => rp.id && onRemoveRoutePoint(rp.id)}>
									<span class="material-symbols-outlined text-sm">remove</span>
								</IconButton>
							</div>
						</div>
					{/each}
				</div>
			{/if}
			<div class="w-full px-1 pt-0.5">
				<StationSelector
					label={m.add_station()}
					variant="outlined"
					class="w-full"
					includeIcon={true}
					excludeIds={lineRps.map((rp) => rp.stationId).filter((id): id is number => id != null)}
					onSelect={(id: number) => onAddStationToLine(line.id!, id)}
				/>
			</div>
		</div>
	{/if}
</div>
