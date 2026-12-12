<script lang="ts">
	import * as ShadcnDialog from '$lib/components/ui/dialog';
	import { cn } from '$lib/utils/cn';

	let {
		open = $bindable(false),
		onclose,
		children,
		title,
		icon,
		actions,
		class: className = '',
		...rest
	}: {
		open?: boolean;
		onclose?: () => void;
		children?: import('svelte').Snippet;
		title?: import('svelte').Snippet;
		icon?: import('svelte').Snippet;
		actions?: import('svelte').Snippet;
		class?: string;
		[key: string]: unknown;
	} = $props();

	function handleOpenChange(nextOpen: boolean) {
		open = nextOpen;
		if (!nextOpen) {
			onclose?.();
		}
	}
</script>

<ShadcnDialog.Root bind:open onOpenChange={handleOpenChange}>
	<ShadcnDialog.Content class={cn('sm:max-w-[35rem]', className)} showCloseButton={false} {...rest}>
		<ShadcnDialog.Header class="flex-row items-center gap-3 space-y-0">
			{#if icon}
				<div
					class="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
				>
					{@render icon()}
				</div>
			{/if}
			{#if title}
				<ShadcnDialog.Title class="text-lg font-semibold text-foreground">
					{@render title()}
				</ShadcnDialog.Title>
			{/if}
		</ShadcnDialog.Header>
		{#if children}
			<div class="text-sm text-muted-foreground">
				{@render children()}
			</div>
		{/if}
		{#if actions}
			<ShadcnDialog.Footer>
				{@render actions()}
			</ShadcnDialog.Footer>
		{/if}
	</ShadcnDialog.Content>
</ShadcnDialog.Root>
