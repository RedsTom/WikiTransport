<script lang="ts">
	import { locales } from '$lib/paraglide/runtime';
	import { setLocale, useLocale } from '$lib/locale.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { Button as ShadcnButton } from '$lib/components/ui/button';
	import DropdownMenu from './DropdownMenu.svelte';
	import Tooltip from './Tooltip.svelte';
	import Icon from './Icon.svelte';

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
		<ShadcnButton variant="outline" class="gap-1.5 font-medium">
			<Icon name="language" class="size-4 text-muted-foreground" />
			<span>{LOCALE_LABELS[currentLocale] ?? currentLocale.toUpperCase()}</span>
			<Icon name="expand_more" class="size-3.5 text-muted-foreground" />
		</ShadcnButton>
	</DropdownMenu>
</Tooltip>
