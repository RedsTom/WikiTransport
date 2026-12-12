<script lang="ts">
	import Icon from './Icon.svelte';
	import { cn } from '$lib/utils/cn';

	let {
		value = $bindable(''),
		children,
		class: className = '',
		...rest
	}: {
		value?: string;
		children?: import('svelte').Snippet;
		class?: string;
		[key: string]: unknown;
	} = $props();
</script>

<div class={cn('relative flex w-full min-w-0 items-center', className)}>
	<select
		bind:value
		class="h-9 w-full cursor-pointer appearance-none rounded-md border border-input bg-background py-1 pr-7 pl-2.5 text-sm text-foreground shadow-xs transition-[color,box-shadow] outline-none hover:border-ring/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
		{...rest}
	>
		{@render children?.()}
	</select>
	<Icon
		name="unfold_more"
		class="pointer-events-none absolute right-1.5 size-4 text-muted-foreground"
	/>
</div>
