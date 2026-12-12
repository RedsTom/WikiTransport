<script lang="ts">
	import Icon from './Icon.svelte';
	import * as ShadcnDropdownMenu from '$lib/components/ui/dropdown-menu';

	let {
		items = [] as {
			label: string;
			icon?: string;
			action: () => void;
			disabled?: boolean;
			separator?: boolean;
		}[],
		children,
		class: className = '',
		...rest
	}: {
		items: {
			label: string;
			icon?: string;
			action: () => void;
			disabled?: boolean;
			separator?: boolean;
		}[];
		children?: import('svelte').Snippet;
		class?: string;
		[key: string]: unknown;
	} = $props();
</script>

<div class={className} {...rest}>
	<ShadcnDropdownMenu.Root>
		<ShadcnDropdownMenu.Trigger>
			{#snippet child({ props })}
				<span {...props} class="inline-flex">
					{@render children?.()}
				</span>
			{/snippet}
		</ShadcnDropdownMenu.Trigger>

		<ShadcnDropdownMenu.Content align="start">
			{#each items as entry, i (i)}
				{#if entry.separator}
					<ShadcnDropdownMenu.Separator />
				{:else}
					<ShadcnDropdownMenu.Item disabled={entry.disabled} onSelect={entry.action}>
						{#if entry.icon}
							<Icon name={entry.icon} class="size-4" />
						{/if}
						{entry.label}
					</ShadcnDropdownMenu.Item>
				{/if}
			{/each}
		</ShadcnDropdownMenu.Content>
	</ShadcnDropdownMenu.Root>
</div>
