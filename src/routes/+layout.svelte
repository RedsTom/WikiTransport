<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { page } from '$app/state';
	import { useLocale } from '$lib/locale.svelte';
	import { CookieBanner } from '$lib/components/ui';
	import { TooltipProvider } from '$lib/components/ui/tooltip';
	import './layout.css';
	import './theme.css';

	let { children } = $props();

	$effect(() => {
		const locale = useLocale();
		document.documentElement.lang = locale;
	});
</script>

<svelte:head>
	<meta property="og:title" content={m.app_title()} />
	<meta property="og:description" content={m.og_description()} />
	<meta property="og:url" content={page.url.origin} />
	<meta property="og:image" content={`${page.url.origin}/assets/Global%20View.png`} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={m.app_title()} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={m.app_title()} />
	<meta name="twitter:description" content={m.og_description()} />
	<meta name="twitter:image" content={`${page.url.origin}/assets/Global%20View.png`} />
</svelte:head>

{#key useLocale()}
	<TooltipProvider delayDuration={300}>
		<div class="min-h-screen bg-background font-sans text-foreground">
			{@render children()}
			<CookieBanner />
		</div>
	</TooltipProvider>
{/key}
