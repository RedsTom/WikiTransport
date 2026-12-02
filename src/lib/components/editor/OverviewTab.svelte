<script lang="ts">
	import type { DndEvent } from 'svelte-dnd-action';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { LineService } from '$lib/services/LineService';
	import { EditorService } from '$lib/services/EditorService';
	import { TransitTypeService } from '$lib/services/TransitTypeService';
	import { StationService } from '$lib/services/StationService';
	import type { Line } from '$lib/types';
	import { IconButton, ContextMenu, Dialog, Button } from '$lib/components/ui';
	import { useContextMenu } from '$lib/utils/useContextMenu.svelte';
	import type { ContextMenuItem } from '$lib/components/ui/ContextMenu.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import OverviewLineItem, { type LineStationDndItem } from './OverviewLineItem.svelte';

	let stationDndItems = $state<Record<number, LineStationDndItem[]>>({});
	let isDraggingStation = $state(false);

	let lineStationsMap = $derived.by(() => {
		const map: Record<number, LineStationDndItem[]> = {};
		for (const rp of editorState.routePoints) {
			if (!map[rp.lineId]) map[rp.lineId] = [];
			const st = editorState.stationMap.get(rp.stationId);
			map[rp.lineId].push({ ...rp, stationName: st?.name || m.unknown_station() });
		}
		for (const key of Object.keys(map)) {
			map[Number(key)].sort((a, b) => a.order - b.order);
		}
		return map;
	});

	$effect(() => {
		if (isDraggingStation) return;
		stationDndItems = lineStationsMap;
	});

	let collapsedTypes = new SvelteSet<number>();
	let expandedLines = new SvelteSet<number>();

	function toggleCollapse(typeId: number) {
		if (collapsedTypes.has(typeId)) collapsedTypes.delete(typeId);
		else collapsedTypes.add(typeId);
	}

	function toggleLineExpand(id: number) {
		if (expandedLines.has(id)) expandedLines.delete(id);
		else expandedLines.add(id);
	}

	async function removeStationFromLine(rpId: number) {
		await StationService.deleteRoutePoint(rpId);
		await editorState.loadRoutePoints();
	}

	async function addStationToLine(lineId: number, stationId: number) {
		const rps = editorState.routePoints.filter((rp) => rp.lineId === lineId);
		const maxOrder = rps.length > 0 ? Math.max(...rps.map((rp) => rp.order)) : 0;
		await StationService.addStationToLine(lineId, stationId, maxOrder + 1);
		await editorState.loadRoutePoints();
	}

	async function handleAddLine(typeId: number) {
		if (editorState.project?.id) {
			const newLineId = await LineService.createLine(
				editorState.project.id,
				typeId,
				`${m.lines()} ${editorState.lines.length + 1}`
			);
			await editorState.loadLines();
			editorState.selectedLineId = newLineId;
			editorState.clearSelection();
			editorState.selectedTransitTypeId = null;
		}
	}

	function handleStationDndConsider(e: CustomEvent<DndEvent<LineStationDndItem>>) {
		isDraggingStation = true;
		const items = e.detail.items;
		const lineId = items[0]?.lineId;
		if (lineId != null) {
			stationDndItems[lineId] = items;
		}
	}

	async function handleStationDndFinalize(e: CustomEvent<DndEvent<LineStationDndItem>>) {
		const items = e.detail.items;
		const lineId = items[0]?.lineId;
		await EditorService.reorderLineStations(editorState, lineId, items);
		isDraggingStation = false;
	}

	async function changeLineType(line: Line, newTypeId: number) {
		if (newTypeId === line.transitTypeId) return;
		await LineService.updateLine(line.id!, { transitTypeId: newTypeId });
		await editorState.loadLines();
	}

	function selectLine(id: number) {
		editorState.selectedLineId = id;
		editorState.selectedTransitTypeId = null;
		editorState.rightTab = 'line';
	}

	function selectStationOnLine(stationId: number, lineId: number) {
		editorState.selectedLineId = lineId;
		editorState.setSelection(stationId);
		editorState.selectedAnchorId = null;
		editorState.rightTab = 'station';
	}

	function selectType(id: number) {
		editorState.selectedTransitTypeId = id;
		editorState.selectedLineId = null;
		editorState.clearSelection();
		editorState.rightTab = 'type';
	}

	let ctxMenu = useContextMenu();
	let deleteTypeConfirmOpen = $state(false);

	function buildTypeContextMenu(typeId: number): ContextMenuItem[] {
		return [
			{ label: m.edit_type(), icon: 'edit', action: () => selectType(typeId) },
			{ label: m.add_line(), icon: 'add', action: () => handleAddLine(typeId) },
			{ separator: true, label: '', action: () => {} },
			{
				label: m.delete(),
				icon: 'delete',
				action: () => {
					editorState.selectedTransitTypeId = typeId;
					deleteTypeConfirmOpen = true;
				}
			}
		];
	}

	function buildLineContextMenu(lineId: number): ContextMenuItem[] {
		return [
			{ label: m.edit_line(), icon: 'edit', action: () => selectLine(lineId) },
			...(!editorState.isGlobalView
				? [
						{
							label: editorState.effectiveHiddenLineIds.has(lineId) ? m.show_line() : m.hide_line(),
							icon: editorState.effectiveHiddenLineIds.has(lineId)
								? 'visibility'
								: 'visibility_off',
							action: () => EditorService.toggleLineVisibility(editorState, lineId)
						}
					]
				: []),
			{ separator: true, label: '', action: () => {} },
			{
				label: m.delete_line(),
				icon: 'delete',
				action: () => {
					editorState.lineToDelete = lineId;
					editorState.deleteLineOpen = true;
				}
			}
		];
	}

	function buildStationMenuItem(
		stationId: number,
		lineId: number,
		rpId: number | undefined
	): ContextMenuItem[] {
		return [
			{
				label: m.edit_station(),
				icon: 'edit',
				action: () => selectStationOnLine(stationId, lineId)
			},
			{ separator: true, label: '', action: () => {} },
			{
				label: m.remove_from_line(),
				icon: 'remove_circle',
				disabled: !rpId,
				action: async () => {
					if (rpId) await removeStationFromLine(rpId);
				}
			},
			{
				label: m.delete_station(),
				icon: 'delete',
				action: () => {
					editorState.stationToDelete = stationId;
					editorState.deleteStationOpen = true;
				}
			}
		];
	}

	async function handleDeleteTypeConfirm() {
		if (editorState.selectedTransitTypeId) {
			await TransitTypeService.deleteType(editorState.selectedTransitTypeId);
			editorState.selectedTransitTypeId = null;
			await EditorService.reloadAll(editorState);
		}
		deleteTypeConfirmOpen = false;
	}
</script>

{#if editorState.transitTypes.length === 0}
	<div
		class="flex items-center justify-center p-6 text-center text-sm text-on-surface-variant opacity-70"
	>
		{m.create_line_type_first()}
	</div>
{/if}

{#each editorState.transitTypes as type (type.id)}
	{@const linesOfType = editorState.lines
		.filter((l) => l.transitTypeId === type.id)
		.sort((a, b) => a.name.localeCompare(b.name))}
	{@const isCollapsed = collapsedTypes.has(type.id!)}

	<div class="mb-2">
		<div
			class="mb-1 flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-1.5 transition-colors {editorState.selectedTransitTypeId ===
			type.id
				? 'bg-secondary-container text-on-secondary-container'
				: 'hover:bg-surface-variant'}"
			onclick={() => selectType(type.id!)}
			oncontextmenu={(e: MouseEvent) => {
				e.preventDefault();
				e.stopPropagation();
				ctxMenu.show(e, buildTypeContextMenu(type.id!));
			}}
			role="button"
			tabindex="0"
			onkeydown={(e) => e.key === 'Enter' && selectType(type.id!)}
			ondragover={(e) => e.preventDefault()}
			ondrop={async (e) => {
				e.preventDefault();
				const lineId = Number(e.dataTransfer?.getData('text/plain'));
				if (lineId && lineId !== type.id) {
					const line = editorState.lineMap.get(lineId);
					if (line && line.transitTypeId !== type.id) {
						await changeLineType(line, type.id!);
					}
				}
			}}
		>
			<div class="flex min-w-0 flex-1 items-center gap-2">
				<span
					class="material-symbols-outlined text-sm text-on-surface-variant"
					role="button"
					tabindex="0"
					onclick={(e: MouseEvent) => {
						e.stopPropagation();
						toggleCollapse(type.id!);
					}}
					onkeydown={(e: KeyboardEvent) => {
						if (e.key === 'Enter') {
							e.stopPropagation();
							toggleCollapse(type.id!);
						}
					}}
				>
					{isCollapsed ? 'chevron_right' : 'expand_more'}
				</span>
				{#if type.icon}
					<span class="material-symbols-outlined text-base text-on-surface-variant"
						>{type.icon}</span
					>
				{/if}
				<h3 class="truncate text-sm font-bold text-on-surface-variant">{type.name}</h3>
				<span class="shrink-0 text-xs text-on-surface-variant/60">({linesOfType.length})</span>
			</div>
			<div
				class="flex items-center gap-0.5"
				role="none"
				onclick={(e: MouseEvent) => e.stopPropagation()}
			>
				<IconButton onclick={() => handleAddLine(type.id!)}>
					<span class="material-symbols-outlined text-sm">add</span>
				</IconButton>
			</div>
		</div>

		{#if !isCollapsed}
			<div class="flex flex-col gap-0.5">
				{#each linesOfType as line (line.id)}
					<OverviewLineItem
						{line}
						isExpanded={expandedLines.has(line.id!)}
						items={stationDndItems[line.id!] ?? []}
						onToggleExpand={toggleLineExpand}
						onSelectLine={selectLine}
						onSelectStationOnLine={selectStationOnLine}
						onChangeLineType={changeLineType}
						onRemoveRoutePoint={removeStationFromLine}
						onAddStationToLine={addStationToLine}
						onDndConsider={handleStationDndConsider}
						onDndFinalize={handleStationDndFinalize}
						onLineContextMenu={(e, lid) => ctxMenu.show(e, buildLineContextMenu(lid))}
						onStationContextMenu={(e, sid, lid, rpId) =>
							ctxMenu.show(e, buildStationMenuItem(sid, lid, rpId))}
					/>
				{/each}
			</div>
		{/if}
	</div>
{/each}

{#if ctxMenu.open}
	<ContextMenu
		open={ctxMenu.open}
		x={ctxMenu.x}
		y={ctxMenu.y}
		items={ctxMenu.items}
		onclose={() => ctxMenu.close()}
	/>
{/if}

{#if deleteTypeConfirmOpen}
	<Dialog bind:open={deleteTypeConfirmOpen}>
		{#snippet icon()}
			<span class="material-symbols-outlined">delete</span>
		{/snippet}
		{#snippet title()}{m.delete()}{/snippet}
		<p>{m.delete_type_confirm()}</p>
		{#snippet actions()}
			<Button variant="text" onclick={() => (deleteTypeConfirmOpen = false)}>
				{m.cancel()}
			</Button>
			<Button variant="filled" autofocus onclick={handleDeleteTypeConfirm}>
				{m.delete()}
			</Button>
		{/snippet}
	</Dialog>
{/if}
