<script lang="ts">
	import Icon from './Icon.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { SvelteMap } from 'svelte/reactivity';

	let {
		onSelect = () => {},
		excludeLineIds = new Set<number>(),
		onlyShowLineIds = undefined as Set<number> | undefined
	}: {
		onSelect: (lineId: number) => void;
		excludeLineIds?: Set<number>;
		onlyShowLineIds?: Set<number>;
	} = $props();

	let lineSearch = $state('');

	function stopProp(e: Event) {
		e.stopPropagation();
	}

	let linesToShow = $derived(
		editorState.lines.filter((l) => {
			if (l.id == null) return false;
			if (onlyShowLineIds && !onlyShowLineIds.has(l.id)) return false;
			if (excludeLineIds.has(l.id)) return false;
			return true;
		})
	);

	let linesByType = $derived.by(() => {
		const groups = new SvelteMap<string, typeof linesToShow>();
		const uncategorized: typeof linesToShow = [];
		const sorted = [...linesToShow].sort((a, b) => a.name.localeCompare(b.name));
		for (const line of sorted) {
			const type =
				line.transitTypeId != null
					? editorState.transitTypes.find((t) => t.id === line.transitTypeId)
					: null;
			if (type) {
				const key = type.name;
				if (!groups.has(key)) groups.set(key, []);
				groups.get(key)!.push(line);
			} else {
				uncategorized.push(line);
			}
		}
		return {
			groups: [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)),
			uncategorized
		};
	});

	let filteredLineGroups = $derived.by(() => {
		const q = lineSearch.toLowerCase();
		if (!q) return linesByType;
		const groups: [string, typeof linesToShow][] = [];
		for (const [name, lns] of linesByType.groups) {
			const fl = lns.filter((l) => l.name.toLowerCase().includes(q));
			if (fl.length) groups.push([name, fl]);
		}
		return {
			groups,
			uncategorized: linesByType.uncategorized.filter((l) => l.name.toLowerCase().includes(q))
		};
	});

	const typeIconMap = $derived(
		new SvelteMap(editorState.transitTypes.map((t) => [t.id, t.icon ?? 'directions_transit']))
	);
</script>

<div class="flex items-center gap-1.5 border-b border-border px-2.5 py-2">
	<Icon name="search" class="size-4 shrink-0 text-muted-foreground" />
	<input
		type="text"
		placeholder={m.search_lines()}
		bind:value={lineSearch}
		onclick={stopProp}
		onkeydown={stopProp}
		class="min-w-0 flex-1 border-none bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
	/>
</div>
<div class="max-h-48 overflow-y-auto p-1">
	{#each filteredLineGroups.groups as [typeName, lines] (typeName)}
		<div
			class="px-2 pt-1.5 pb-0.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
		>
			{typeName}
		</div>
		{#each lines as line (line.id)}
			<button
				type="button"
				class="flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-sm text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
				onclick={() => onSelect(line.id!)}
			>
				<div class="h-3 w-3 shrink-0 rounded-full" style="background-color: {line.color}"></div>
				<span class="flex-1 truncate">{line.name}</span>
				{#if line.transitTypeId != null && typeIconMap.has(line.transitTypeId)}
					<Icon
						name={typeIconMap.get(line.transitTypeId!)}
						class="ml-auto size-4 text-muted-foreground"
					/>
				{/if}
			</button>
		{/each}
	{/each}
	{#if filteredLineGroups.uncategorized.length}
		<div
			class="px-2 pt-1.5 pb-0.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
		>
			{m.other_lines()}
		</div>
		{#each filteredLineGroups.uncategorized as line (line.id)}
			<button
				type="button"
				class="flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-sm text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
				onclick={() => onSelect(line.id!)}
			>
				<div class="h-3 w-3 shrink-0 rounded-full" style="background-color: {line.color}"></div>
				<span class="flex-1 truncate">{line.name}</span>
			</button>
		{/each}
	{/if}
	{#if filteredLineGroups.groups.length === 0 && filteredLineGroups.uncategorized.length === 0}
		<div class="px-3 py-4 text-center text-xs text-muted-foreground">{m.no_lines_found()}</div>
	{/if}
</div>
