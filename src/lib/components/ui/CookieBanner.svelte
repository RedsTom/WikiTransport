<script lang="ts">
	import Icon from './Icon.svelte';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import Button from './Button.svelte';
	import {
		getStoredConsent,
		setAnalyticsConsent,
		type AnalyticsConsent
	} from '$lib/utils/analytics-consent';

	let visible = $state(false);

	onMount(() => {
		visible = getStoredConsent() === null;
	});

	function handleChoice(choice: AnalyticsConsent) {
		setAnalyticsConsent(choice);
		visible = false;
	}
</script>

{#if visible}
	<aside
		aria-label={m.cookie_consent_title()}
		class="fixed bottom-4 left-4 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-popover p-3.5 text-popover-foreground shadow-lg"
	>
		<div class="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-on-surface">
			<Icon name="cookie" class="size-4 text-primary" />
			<span>{m.cookie_consent_title()}</span>
		</div>
		<p class="mb-3 text-xs leading-relaxed text-on-surface-variant">
			{m.cookie_consent_message()}
		</p>
		<div class="flex items-center justify-end gap-1.5">
			<Button
				variant="text"
				class="px-2.5! py-1.5! text-xs! text-on-surface-variant!"
				onclick={() => handleChoice('denied')}
			>
				{m.cookie_consent_decline()}
			</Button>
			<Button
				variant="filled"
				class="px-3! py-1.5! text-xs!"
				onclick={() => handleChoice('granted')}
			>
				{m.cookie_consent_accept()}
			</Button>
		</div>
	</aside>
{/if}
