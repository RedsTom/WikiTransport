<script lang="ts">
	import { Icon } from '$lib/components/ui';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import { resolve } from '$app/paths';
	import * as m from '$lib/paraglide/messages.js';
	import { changelogs, type LocalizedChangelog } from '$lib/data/changelogs';
	import { useLocale } from '$lib/locale.svelte';

	let currentLocale = $derived(useLocale());

	function localizeEntry(entry: LocalizedChangelog) {
		return {
			version: entry.version,
			date: entry.date,
			title: currentLocale === 'fr' ? entry.titleFr : entry.titleEn,
			summary: currentLocale === 'fr' ? entry.summaryFr : entry.summaryEn,
			content: currentLocale === 'fr' ? entry.contentFr : entry.contentEn
		};
	}
</script>

{#if changelogs.length > 0}
	<Separator class="my-8" />

	<div class="mb-4 flex items-center justify-between">
		<h2 class="text-xl text-muted-foreground">{m.changelog()}</h2>
		<a
			href={resolve('/changelogs')}
			class="flex items-center gap-1 text-sm font-medium text-primary transition-opacity hover:opacity-80"
		>
			{m.all_changelogs()}
			<Icon name="arrow_forward" class="size-4" />
		</a>
	</div>

	{#each [changelogs[0]] as latest (latest.version)}
		{@const loc = localizeEntry(latest)}
		<Card.Root class="py-0 transition-shadow hover:shadow-sm">
			<Card.Content class="gap-2.5 p-4">
				<div class="flex items-start justify-between gap-3">
					<div class="flex min-w-0 items-center gap-2.5">
						<Badge variant="secondary" class="shrink-0 font-mono text-xs text-primary">
							{m.version_badge({ version: loc.version })}
						</Badge>
						<h3 class="truncate text-base font-semibold text-foreground">{loc.title}</h3>
					</div>
					<span class="shrink-0 text-xs text-muted-foreground">{loc.date}</span>
				</div>

				<p class="text-sm leading-relaxed text-muted-foreground italic">
					{loc.summary}
				</p>
			</Card.Content>
		</Card.Root>
	{/each}
{/if}
