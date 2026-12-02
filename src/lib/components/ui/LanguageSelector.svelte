<script lang="ts">
	import { locales } from '$lib/paraglide/runtime';
	import { setLocale, useLocale } from '$lib/locale.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import DropdownMenu from './DropdownMenu.svelte';
	import Tooltip from './Tooltip.svelte';

	const LOCALE_LABELS: Record<string, string> = {
		en: 'English',
		fr: 'Français',
		ja: '日本語'
	};

	let currentLocale = $derived(useLocale());

	let items = $derived(
		locales.map((l) => ({
			label: LOCALE_LABELS[l] ?? l.toUpperCase(),
			icon: currentLocale === l ? 'check' : undefined,
			action: () => setLocale(l)
		}))
	);
</script>

<Tooltip text={m.language_select()}>
	<DropdownMenu {items}>
		<span
			class="border-outline-variant hover:bg-surface-container-high inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border bg-surface px-2.5 text-xs font-medium text-on-surface transition-colors"
		>
			<span class="material-symbols-outlined text-base text-on-surface-variant">language</span>
			<span>{LOCALE_LABELS[currentLocale] ?? currentLocale.toUpperCase()}</span>
			<span class="material-symbols-outlined text-sm text-on-surface-variant">expand_more</span>
		</span>
	</DropdownMenu>
</Tooltip>
