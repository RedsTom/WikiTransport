<script lang="ts">
	import Icon from './Icon.svelte';
	import * as Popover from '$lib/components/ui/popover';
	import { Button as ShadcnButton } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as m from '$lib/paraglide/messages.js';
	import { editorState } from '$lib/store/editor.svelte';
	import { cn } from '$lib/utils/cn';

	let {
		onSelect = () => {},
		excludeIds = [] as number[],
		label = m.select_station(),
		variant = 'outlined' as 'outlined' | 'text',
		selectedId = null as number | null,
		class: className = '',
		includeIcon = true
	}: {
		onSelect: (id: number) => void;
		excludeIds?: number[];
		label?: string;
		variant?: 'outlined' | 'text';
		selectedId?: number | null;
		class?: string;
		includeIcon?: boolean;
	} = $props();

	let open = $state(false);
	let search = $state('');

	let selectedStation = $derived(
		selectedId ? editorState.stations.find((s) => s.id === selectedId) : null
	);

	let filtered = $derived(
		[...editorState.stations]
			.filter(
				(s) =>
					s.id && !excludeIds.includes(s.id) && s.name.toLowerCase().includes(search.toLowerCase())
			)
			.sort((a, b) => a.name.localeCompare(b.name))
	);

	$effect(() => {
		if (!open) search = '';
	});

	function handleSelect(id: number) {
		onSelect(id);
		open = false;
	}
</script>

<div class={cn('relative flex w-full min-w-0', className)}>
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<ShadcnButton
					{...props}
					variant={variant === 'outlined' ? 'outline' : 'ghost'}
					size="sm"
					class="w-full justify-between gap-1.5 font-medium"
				>
					<span class="flex min-w-0 items-center gap-1.5">
						{#if includeIcon}
							<Icon name="location_on" class="size-4 shrink-0" />
						{/if}
						<span class="truncate">{selectedStation?.name ?? label}</span>
					</span>
					<Icon name="unfold_more" class="size-4 shrink-0 text-muted-foreground" />
				</ShadcnButton>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-60 p-2" align="start">
			<div class="relative mb-1.5">
				<Icon
					name="search"
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					type="text"
					placeholder={m.search_stations()}
					bind:value={search}
					class="h-8 pl-8 text-xs"
				/>
			</div>
			<div class="flex max-h-40 flex-col gap-0.5 overflow-y-auto">
				{#each filtered as station (station.id)}
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
						onclick={() => handleSelect(station.id!)}
					>
						<Icon name="location_on" class="size-4 shrink-0 text-muted-foreground" />
						<span class="truncate">{station.name}</span>
					</button>
				{/each}
				{#if filtered.length === 0}
					<div class="p-2 text-center text-xs text-muted-foreground">
						{search ? m.no_stations_match() : m.no_stations_available()}
					</div>
				{/if}
			</div>
		</Popover.Content>
	</Popover.Root>
</div>
