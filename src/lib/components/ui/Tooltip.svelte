<script lang="ts">
	import * as ShadcnTooltip from '$lib/components/ui/tooltip';
	import { cn } from '$lib/utils/cn';

	let {
		text = '',
		children,
		class: className = ''
	}: {
		text: string;
		children?: import('svelte').Snippet;
		class?: string;
	} = $props();
</script>

<ShadcnTooltip.Root>
	<ShadcnTooltip.Trigger>
		{#snippet child({ props })}
			<span {...props} class={cn('inline-flex', className)}>
				{@render children?.()}
			</span>
		{/snippet}
	</ShadcnTooltip.Trigger>
	{#if text}
		<ShadcnTooltip.Content>
			{text}
		</ShadcnTooltip.Content>
	{/if}
</ShadcnTooltip.Root>
