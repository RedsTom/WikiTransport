<script lang="ts">
	import { dragHandleZone, dragHandle, type DndEvent } from 'svelte-dnd-action';
	import { flip } from 'svelte/animate';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { DND_DROP_TARGET_STYLE, LINE_SPACING } from '$lib/constants/schematic';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import NumberInput from '$lib/components/ui/NumberInput.svelte';
	import IconButton from '$lib/components/ui/IconButton.svelte';

	const flipDurationMs = 200;
	const CORNER_RADIUS_MAX = 60;
	const CORNER_RADIUS_STEP = 2;
	const LINE_SPACING_MIN = 6;
	const LINE_SPACING_MAX = 36;

	type DndItem = { id: string; lineId: number };

	let dndItems = $state<DndItem[]>([]);
	let isDragging = $state(false);

	let tunnel = $derived(
		editorState.selectedSegment?.kind === 'tunnel' ? editorState.selectedTunnel : null
	);
	let tunnelKey = $derived(tunnel?.key ?? '');

	let corner = $derived(
		editorState.selectedSegment?.kind === 'corner' ? editorState.selectedCorner : null
	);
	let cornerKey = $derived(corner?.key ?? '');

	// eslint-disable-next-line svelte/prefer-writable-derived
	let radius = $state(0);
	// eslint-disable-next-line svelte/prefer-writable-derived
	let spacing = $state(LINE_SPACING);

	$effect(() => {
		spacing = editorState.tunnelSpacings[tunnelKey] ?? LINE_SPACING;
	});

	$effect(() => {
		const key = tunnelKey;
		return () => {
			if (key) void editorState.flushSpacingWrites();
		};
	});

	$effect(() => {
		if (isDragging) return;
		const t = tunnel;
		if (!t) {
			dndItems = [];
			return;
		}
		const order = editorState.tunnelOrder[t.key];
		const sortLines = (ids: number[]) =>
			[...ids].sort((a, b) => {
				const ta = editorState.lineMap.get(a)?.transitTypeId ?? 0;
				const tb = editorState.lineMap.get(b)?.transitTypeId ?? 0;
				return ta - tb || a - b;
			});
		let sortedIds: number[];
		if (order && order.length > 0) {
			const custom = order.filter((id) => t.lineIds.includes(id));
			const remaining = sortLines(t.lineIds.filter((id) => !custom.includes(id)));
			sortedIds = [...custom, ...remaining];
		} else {
			sortedIds = sortLines(t.lineIds);
		}
		dndItems = sortedIds.map((lineId) => ({ id: `l-${lineId}`, lineId }));
	});

	$effect(() => {
		radius = editorState.cornerRadii[cornerKey] ?? 0;
	});

	$effect(() => {
		const key = cornerKey;
		return () => {
			if (key) void editorState.flushRadiusWrites();
		};
	});

	function handleDndConsider(e: CustomEvent<DndEvent<DndItem>>) {
		isDragging = true;
		dndItems = e.detail.items;
	}

	async function handleDndFinalize(e: CustomEvent<DndEvent<DndItem>>) {
		dndItems = e.detail.items;
		isDragging = false;
		const orderedIds = dndItems.map((item) => item.lineId);
		await editorState.setTunnelOrder(tunnelKey, orderedIds);
	}

	function handleSpacingChange() {
		if (spacing !== LINE_SPACING) {
			editorState.setTunnelSpacing(tunnelKey, spacing);
		} else {
			editorState.setTunnelSpacing(tunnelKey, undefined);
		}
	}

	function resetSpacing() {
		spacing = LINE_SPACING;
		editorState.setTunnelSpacing(tunnelKey, undefined);
	}

	function handleRadiusChange() {
		if (radius > 0) {
			editorState.setCornerRadius(cornerKey, radius);
		} else {
			editorState.setCornerRadius(cornerKey, undefined);
		}
	}

	function resetRadius() {
		radius = 0;
		editorState.setCornerRadius(cornerKey, undefined);
	}
</script>

<div class="flex flex-col gap-4">
	{#if tunnel}
		<div class="rounded-md bg-surface-variant/60 p-3">
			<p class="text-xs text-on-surface-variant">{m.position()}</p>
			<p class="text-sm">
				({tunnel.u.x}, {tunnel.u.y}) → ({tunnel.v.x}, {tunnel.v.y})
			</p>
		</div>

		{#if dndItems.length >= 2}
			<h4
				class="flex items-center justify-between text-xs font-bold tracking-wider text-on-surface-variant uppercase"
			>
				{m.tunnel_arrangement()}
				<Tooltip text={m.view_specific_property()}>
					<span class="material-symbols-outlined text-xs text-outline">tune</span>
				</Tooltip>
			</h4>

			<div
				use:dragHandleZone={{
					items: dndItems,
					flipDurationMs,
					dropTargetStyle: DND_DROP_TARGET_STYLE
				}}
				onconsider={handleDndConsider}
				onfinalize={handleDndFinalize}
				class="flex flex-col gap-0.5"
			>
				{#each dndItems as item (item.id)}
					{@const line = editorState.lineMap.get(item.lineId)}
					<div
						animate:flip={{ duration: flipDurationMs }}
						role="none"
						class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface-variant/40"
					>
						<span use:dragHandle class="cursor-grab text-on-surface-variant active:cursor-grabbing">
							<span class="material-symbols-outlined text-base">menu</span>
						</span>
						<span
							class="block h-3 w-3 shrink-0 rounded-full"
							style="background:{line?.color ?? '#888'}"
						></span>
						<span class="flex-1 truncate">{line?.name ?? m.no_line_selected()}</span>
					</div>
				{/each}
			</div>

			<h4
				class="mt-2 flex items-center justify-between text-xs font-bold tracking-wider text-on-surface-variant uppercase"
			>
				{m.line_spacing()}
				<Tooltip text={m.view_specific_property()}>
					<span class="material-symbols-outlined text-xs text-outline">tune</span>
				</Tooltip>
			</h4>

			<div class="flex items-center gap-2">
				<NumberInput
					bind:value={spacing}
					min={LINE_SPACING_MIN}
					max={LINE_SPACING_MAX}
					step={1}
					onchange={handleSpacingChange}
					class="flex-1"
				/>
				<Tooltip text={m.reset_default()}>
					<IconButton onclick={resetSpacing} disabled={spacing === LINE_SPACING} class="!text-xs">
						<span
							class="material-symbols-outlined text-sm {spacing === LINE_SPACING
								? 'text-outline/40'
								: ''}">undo</span
						>
					</IconButton>
				</Tooltip>
			</div>
		{:else if dndItems.length === 1}
			{@const line = editorState.lineMap.get(dndItems[0].lineId)}
			<div class="rounded-md bg-surface-variant/60 p-3">
				<p class="text-xs text-on-surface-variant">{m.line()}</p>
				<div class="flex items-center gap-2 text-sm">
					<span
						class="block h-3 w-3 shrink-0 rounded-full"
						style="background:{line?.color ?? '#888'}"
					></span>
					<span>{line?.name ?? m.no_line_selected()}</span>
				</div>
			</div>
		{:else}
			<p class="text-sm text-on-surface-variant">{m.nothing_matches()}</p>
		{/if}
	{:else if corner}
		<div class="rounded-md bg-surface-variant/60 p-3">
			<p class="text-xs text-on-surface-variant">{m.position()}</p>
			<p class="text-sm">({corner.x}, {corner.y})</p>
		</div>

		{@const line = editorState.lineMap.get(corner.lineId)}
		<div class="rounded-md bg-surface-variant/60 p-3">
			<p class="text-xs text-on-surface-variant">{m.line()}</p>
			<div class="flex items-center gap-2 text-sm">
				<span class="block h-3 w-3 shrink-0 rounded-full" style="background:{line?.color ?? '#888'}"
				></span>
				<span>{line?.name ?? m.no_line_selected()}</span>
			</div>
		</div>

		<h4
			class="flex items-center justify-between text-xs font-bold tracking-wider text-on-surface-variant uppercase"
		>
			{m.corner_rounding()}
			<Tooltip text={m.view_specific_property()}>
				<span class="material-symbols-outlined text-xs text-outline">tune</span>
			</Tooltip>
		</h4>

		<div class="flex items-center gap-2">
			<NumberInput
				bind:value={radius}
				min={0}
				max={CORNER_RADIUS_MAX}
				step={CORNER_RADIUS_STEP}
				onchange={handleRadiusChange}
				class="flex-1"
			/>
			<Tooltip text={m.reset_default()}>
				<IconButton onclick={resetRadius} disabled={radius === 0} class="!text-xs">
					<span class="material-symbols-outlined text-sm {radius === 0 ? 'text-outline/40' : ''}"
						>undo</span
					>
				</IconButton>
			</Tooltip>
		</div>
	{/if}
</div>
