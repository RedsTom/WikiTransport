<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { useLocale } from '$lib/locale.svelte';
	import { getSections } from '$lib/data/guide';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import LanguageSelector from '$lib/components/ui/LanguageSelector.svelte';
	import { IconButton, Icon } from '$lib/components/ui';

	let locale = $derived(useLocale());
	let sections = $derived(getSections(locale));
</script>

<svelte:head>
	<title>{m.app_title()} - {m.guide()}</title>
</svelte:head>

<div class="mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-6">
	<header class="mb-6 flex items-center gap-3">
		<IconButton onclick={() => goto(resolve('/projects'))} aria-label={m.back()}>
			<Icon name="arrow_back" />
		</IconButton>
		<h1 class="flex-1 text-xl font-bold text-on-surface">{m.guide()}</h1>
		<LanguageSelector />
	</header>

	<div class="grid gap-2">
		{#each sections as section (section.id)}
			<button
				class="flex w-full items-center gap-3 rounded-lg border border-outline/10 px-4 py-3 text-left transition-colors hover:bg-surface-variant/40"
				onclick={() => goto(resolve(`/guide/${section.id}`))}
			>
				<Icon name="article" class="size-5 shrink-0 text-primary" />
				<div class="min-w-0 flex-1">
					<div class="truncate font-medium text-on-surface">{section.title}</div>
					{#if section.updated}
						<div class="text-xs text-on-surface-variant/60">
							{m.last_updated()}: {section.updated}
						</div>
					{/if}
				</div>
				<Icon name="chevron_right" class="size-4 shrink-0 text-on-surface-variant/40" />
			</button>
		{/each}
	</div>
</div>
