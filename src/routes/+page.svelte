<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import LanguageSelector from '$lib/components/ui/LanguageSelector.svelte';
	import { Button, Icon } from '$lib/components/ui';
	import * as Card from '$lib/components/ui/card';
	import { goto } from '$app/navigation';
	import { resolve, base } from '$app/paths';
</script>

<svelte:head>
	<title>{m.app_title()}</title>
</svelte:head>

<div class="flex min-h-screen flex-col">
	<header
		class="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-border px-6 py-4"
	>
		<span class="flex items-center gap-2 text-xl font-bold text-foreground">
			<img src="/assets/logo.svg" alt="WikiTransport" class="h-8 w-8" />
			{m.app_title()}
		</span>
		<div class="flex items-center gap-4">
			<a
				href={resolve('/guide')}
				class="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
			>
				{m.guide()}
			</a>
			<a
				href={resolve('/changelogs')}
				class="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
			>
				{m.changelog()}
			</a>
			<LanguageSelector />
			<Button variant="filled" onclick={() => goto(resolve('/projects'))}>
				{m.landing_view_projects()}
			</Button>
		</div>
	</header>

	<main class="px-6">
		<section class="mx-auto mt-12 mb-20 flex max-w-6xl flex-col items-center gap-12 md:flex-row">
			<div class="flex-1 text-center md:text-left">
				<h2 class="mb-4 text-5xl font-bold tracking-tight text-foreground">{m.app_title()}</h2>
				<p class="mb-2 text-xl text-muted-foreground">{m.landing_subtitle()}</p>
				<p class="mb-8 text-base text-muted-foreground">{m.landing_tagline()}</p>
				<div class="flex flex-wrap items-center justify-center gap-3 md:justify-start">
					<Button variant="filled" onclick={() => goto(resolve('/projects'))}>
						<Icon name="arrow_forward" class="size-4" />
						{m.landing_get_started()}
					</Button>
					<Button
						variant="outlined"
						href="https://github.com/RedsTom/WikiTransport"
						target="_blank"
						rel="noopener noreferrer"
					>
						<svg class="size-4" viewBox="0 0 24 24" fill="currentColor">
							<path
								d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"
							/>
						</svg>
						GitHub
					</Button>
				</div>
			</div>
			<div class="flex-1">
				<img
					src="/assets/Global View.png"
					alt="WikiTransport editor screenshot"
					class="w-full rounded-lg border border-border shadow-md"
				/>
			</div>
		</section>

		<section class="mx-auto mb-20 max-w-6xl">
			<div class="grid gap-5 md:grid-cols-3">
				<Card.Root class="transition-shadow hover:shadow-md">
					<Card.Header class="gap-3">
						<div
							class="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary"
						>
							<Icon name="route" class="size-5" />
						</div>
						<Card.Title class="text-base font-semibold">{m.add_line()}</Card.Title>
						<Card.Description class="leading-relaxed">
							{m.landing_feature_octilinear()}
						</Card.Description>
					</Card.Header>
				</Card.Root>

				<Card.Root class="transition-shadow hover:shadow-md">
					<Card.Header class="gap-3">
						<div
							class="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary"
						>
							<Icon name="palette" class="size-5" />
						</div>
						<Card.Title class="text-base font-semibold">{m.line_types()}</Card.Title>
						<Card.Description class="leading-relaxed">
							{m.landing_feature_types()}
						</Card.Description>
					</Card.Header>
				</Card.Root>

				<Card.Root class="transition-shadow hover:shadow-md">
					<Card.Header class="gap-3">
						<div
							class="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary"
						>
							<Icon name="download" class="size-5" />
						</div>
						<Card.Title class="text-base font-semibold">{m.export()}</Card.Title>
						<Card.Description class="leading-relaxed">
							{m.landing_feature_svg()}
						</Card.Description>
					</Card.Header>
				</Card.Root>
			</div>
		</section>

		<section class="mx-auto mb-20 max-w-6xl">
			<h3 class="mb-6 text-center text-2xl font-bold text-foreground">
				{m.landing_showcase()}
			</h3>
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href="{base}/assets/Marseille-Global.svg"
				target="_blank"
				class="block overflow-hidden rounded-lg border border-border transition-shadow hover:shadow-md"
			>
				<img
					src="/assets/Marseille-Global.svg"
					alt="Marseille global view"
					class="w-full bg-white"
				/>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</section>

		<section class="mx-auto mb-20 max-w-6xl">
			<div class="grid gap-5 md:grid-cols-3">
				<Card.Root class="bg-muted/30 shadow-none">
					<Card.Header class="gap-3">
						<div
							class="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"
						>
							<Icon name="code" class="size-4" />
						</div>
						<Card.Description class="leading-relaxed">
							{m.landing_open_source()}
						</Card.Description>
						<div>
							<a
								href="https://github.com/RedsTom/WikiTransport"
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-opacity hover:opacity-80"
							>
								<svg class="size-4" viewBox="0 0 24 24" fill="currentColor">
									<path
										d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"
									/>
								</svg>
								{m.landing_view_github()}
							</a>
						</div>
					</Card.Header>
				</Card.Root>

				<Card.Root class="bg-muted/30 shadow-none">
					<Card.Header class="gap-3">
						<div
							class="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"
						>
							<Icon name="flag" class="size-4" />
						</div>
						<Card.Description class="leading-relaxed">
							{m.landing_made_in_france()}
						</Card.Description>
					</Card.Header>
				</Card.Root>

				<Card.Root class="bg-muted/30 shadow-none">
					<Card.Header class="gap-3">
						<div
							class="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"
						>
							<Icon name="offline_pin" class="size-4" />
						</div>
						<Card.Description class="leading-relaxed">
							{m.landing_local()}
						</Card.Description>
					</Card.Header>
				</Card.Root>
			</div>
		</section>
	</main>

	<footer class="border-t border-border px-6 py-4 text-center text-sm text-muted-foreground">
		{m.app_title()} &mdash; {m.landing_open_source()}
	</footer>
</div>
