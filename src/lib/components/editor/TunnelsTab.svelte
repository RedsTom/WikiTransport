<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { tunnelKeyOf } from '$lib/utils/schematic';
	import type { PathVertex } from '$lib/types';

	let search = $state('');
	let collapsed = new SvelteSet<number>();
	let initialCollapsedSet = $state(false);

	$effect(() => {
		if (initialCollapsedSet || singleGroups.length === 0) return;
		for (const g of singleGroups) collapsed.add(g.lineId);
		initialCollapsedSet = true;
	});

	$effect(() => {
		return () => editorState.setHovered(null);
	});

	function selectTunnel(key: string) {
		editorState.selectSegment({ kind: 'tunnel', key });
		editorState.rightTab = 'segment';
	}

	function selectCorner(key: string) {
		editorState.selectSegment({ kind: 'corner', key });
		editorState.rightTab = 'segment';
	}

	function toggleCollapse(lineId: number) {
		if (collapsed.has(lineId)) {
			collapsed.delete(lineId);
		} else {
			collapsed.add(lineId);
		}
	}

	function stationNameFor(v: PathVertex): string | null {
		if (v.stationId == null) return null;
		return editorState.stationMap.get(v.stationId)?.name ?? null;
	}

	function endpointLabel(v: PathVertex): string {
		return stationNameFor(v) ?? `(${Math.round(v.x)}, ${Math.round(v.y)})`;
	}

	$effect(() => {
		const seg = editorState.selectedSegment;
		if (!seg) return;
		const selector =
			seg.kind === 'tunnel'
				? `[data-tunnel-key-selected="${seg.key}"]`
				: `[data-corner-key-selected="${seg.key}"]`;
		document.querySelector(selector)?.scrollIntoView({ block: 'nearest' });
	});

	let q = $derived(search.trim().toLowerCase());

	function lineMatches(lineId: number): boolean {
		if (!q) return true;
		const line = editorState.lineMap.get(lineId);
		return line != null && line.name.toLowerCase().includes(q);
	}

	type SharedItem = {
		key: string;
		u: PathVertex;
		v: PathVertex;
		lineIds: number[];
	};

	let sharedSegments = $derived.by<SharedItem[]>(() => {
		const items: SharedItem[] = [];
		for (const t of editorState.tunnelInfo) {
			if (t.lineIds.length < 2) continue;
			const endpointHit =
				stationNameFor(t.u)?.toLowerCase().includes(q) ||
				stationNameFor(t.v)?.toLowerCase().includes(q);
			const lineHit = t.lineIds.some(lineMatches);
			if (q && !endpointHit && !lineHit) continue;
			items.push({ key: t.key, u: t.u, v: t.v, lineIds: t.lineIds });
		}
		items.sort((a, b) => a.key.localeCompare(b.key));
		return items;
	});

	type SingleItem = { key: string; x1: number; y1: number; x2: number; y2: number; label: string };
	type SingleGroup = { lineId: number; items: SingleItem[] };

	let singleGroups = $derived.by<SingleGroup[]>(() => {
		const { basePaths } = editorState.tunnelData;
		const tunnelInfoMap = editorState.tunnelInfoMap;
		const sortedLines = editorState.lines
			.filter((l) => l.id != null && basePaths.has(l.id))
			.sort((a, b) => a.name.localeCompare(b.name));

		const groups: SingleGroup[] = [];
		for (const line of sortedLines) {
			if (!lineMatches(line.id!)) continue;
			const path = basePaths.get(line.id!)!;
			const items: SingleItem[] = [];
			const seenKeys: string[] = [];
			for (let i = 0; i < path.length - 1; i++) {
				const u = path[i];
				const v = path[i + 1];
				if (u.token === v.token) continue;
				const key = tunnelKeyOf(u, v);
				if (seenKeys.includes(key)) continue;
				seenKeys.push(key);
				const tunnel = tunnelInfoMap.get(key);
				if (tunnel && tunnel.lineIds.length >= 2) continue;
				const label = `${endpointLabel(u)} → ${endpointLabel(v)}`;
				if (q && !label.toLowerCase().includes(q)) continue;
				items.push({ key, x1: u.x, y1: u.y, x2: v.x, y2: v.y, label });
			}
			if (items.length > 0) groups.push({ lineId: line.id!, items });
		}
		return groups;
	});

	type CornerItem = {
		key: string;
		x: number;
		y: number;
		radius: number;
		label: string;
		lineId: number;
	};

	let cornerItems = $derived.by<CornerItem[]>(() => {
		const items: CornerItem[] = [];
		for (const c of editorState.cornerPoints) {
			const name =
				c.stationId != null ? (editorState.stationMap.get(c.stationId)?.name ?? null) : null;
			const label = name ?? `(${Math.round(c.x)}, ${Math.round(c.y)})`;
			if (q && !(label.toLowerCase().includes(q) || lineMatches(c.lineId))) continue;
			items.push({
				key: c.key,
				x: c.x,
				y: c.y,
				radius: editorState.cornerRadii[c.key] ?? 0,
				label,
				lineId: c.lineId
			});
		}
		items.sort((a, b) => a.key.localeCompare(b.key));
		return items;
	});

	let hasResults = $derived(
		sharedSegments.length > 0 || singleGroups.length > 0 || cornerItems.length > 0
	);
</script>

<div class="flex flex-col gap-2" data-tunnels-tab>
	<div class="relative">
		<span
			class="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-on-surface-variant"
		>
			<span class="material-symbols-outlined text-sm">search</span>
		</span>
		<input
			type="text"
			placeholder={m.segments_search_placeholder()}
			bind:value={search}
			class="w-full rounded-md border border-outline/20 bg-transparent py-1.5 pr-3 pl-8 text-sm"
		/>
	</div>

	{#if !hasResults}
		<p class="px-2 text-sm text-on-surface-variant">{m.nothing_matches()}</p>
	{/if}

	{#if sharedSegments.length > 0}
		<h3 class="px-2 pt-1 text-xs font-bold tracking-wider text-on-surface-variant uppercase">
			{m.segments_shared()}
		</h3>
		<div class="flex flex-col gap-0.5">
			{#each sharedSegments as item (item.key)}
				<button
					data-tunnel-key-selected={item.key === editorState.selectedTunnelKey || undefined}
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-surface-variant/60 {editorState.selectedTunnelKey ===
					item.key
						? 'bg-secondary-container text-on-secondary-container'
						: ''}"
					onclick={() => selectTunnel(item.key)}
					onmouseenter={() => editorState.setHovered({ kind: 'tunnel', key: item.key })}
					onmouseleave={() => editorState.setHovered(null)}
				>
					<span class="material-symbols-outlined text-sm text-on-surface-variant/60"
						>linear_scale</span
					>
					<span class="truncate text-xs">{endpointLabel(item.u)} → {endpointLabel(item.v)}</span>
					<div class="ml-auto flex items-center gap-0.5">
						{#each item.lineIds as lid (lid)}
							{@const otherLine = editorState.lineMap.get(lid)}
							{#if otherLine}
								<span
									class="block h-2.5 w-2.5 shrink-0 rounded-full"
									style="background:{otherLine.color}"
								></span>
							{/if}
						{/each}
					</div>
				</button>
			{/each}
		</div>
	{/if}

	{#if singleGroups.length > 0}
		<h3 class="px-2 pt-2 text-xs font-bold tracking-wider text-on-surface-variant uppercase">
			{m.segments_single()}
		</h3>
		<div class="flex flex-col gap-0.5">
			{#each singleGroups as group (group.lineId)}
				{@const line = editorState.lineMap.get(group.lineId)}
				<div class="flex flex-col gap-0.5">
					<button
						class="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left text-sm transition-colors hover:bg-surface-variant/60"
						onclick={() => toggleCollapse(group.lineId)}
					>
						<span
							class="material-symbols-outlined text-base transition-transform {collapsed.has(
								group.lineId
							)
								? '-rotate-90'
								: ''}"
						>
							expand_more
						</span>
						<span
							class="block h-3 w-3 shrink-0 rounded-full"
							style="background:{line?.color ?? '#888'}"
						></span>
						<span class="truncate text-xs font-medium">{line?.name ?? ''}</span>
						<span class="ml-auto text-xs text-on-surface-variant/60">{group.items.length}</span>
					</button>
					{#if !collapsed.has(group.lineId)}
						{#each group.items as item (item.key)}
							<button
								data-tunnel-key-selected={item.key === editorState.selectedTunnelKey || undefined}
								class="flex w-full items-center gap-2 rounded-md py-1.5 pr-2 pl-8 text-left text-sm transition-colors hover:bg-surface-variant/60 {editorState.selectedTunnelKey ===
								item.key
									? 'bg-secondary-container text-on-secondary-container'
									: ''}"
								onclick={() => selectTunnel(item.key)}
								onmouseenter={() => editorState.setHovered({ kind: 'tunnel', key: item.key })}
								onmouseleave={() => editorState.setHovered(null)}
							>
								<span class="truncate text-xs">{item.label}</span>
							</button>
						{/each}
					{/if}
				</div>
			{/each}
		</div>
	{/if}

	{#if cornerItems.length > 0}
		<h3 class="px-2 pt-2 text-xs font-bold tracking-wider text-on-surface-variant uppercase">
			{m.corners()}
		</h3>
		<div class="flex flex-col gap-0.5">
			{#each cornerItems as item (item.key)}
				<button
					data-corner-key-selected={item.key === editorState.selectedCornerKey || undefined}
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-surface-variant/60 {editorState.selectedCornerKey ===
					item.key
						? 'bg-secondary-container text-on-secondary-container'
						: ''}"
					onclick={() => selectCorner(item.key)}
					onmouseenter={() => editorState.setHovered({ kind: 'corner', key: item.key })}
					onmouseleave={() => editorState.setHovered(null)}
				>
					<span class="material-symbols-outlined text-sm text-on-surface-variant/60"
						>trip_origin</span
					>
					<span class="truncate text-xs">{item.label}</span>
					<span class="ml-auto text-xs text-on-surface-variant/60">
						{item.radius > 0 ? `${item.radius}px` : '—'}
					</span>
				</button>
			{/each}
		</div>
	{/if}
</div>
