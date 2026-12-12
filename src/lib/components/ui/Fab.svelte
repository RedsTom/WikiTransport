<script lang="ts">
	import { Button as ShadcnButton } from '$lib/components/ui/button';
	import { cn } from '$lib/utils/cn';

	let {
		extended = false,
		disabled = false,
		onclick,
		type = 'button',
		children,
		class: className = '',
		...rest
	}: {
		extended?: boolean;
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		type?: 'button' | 'submit' | 'reset';
		children?: import('svelte').Snippet;
		class?: string;
		[key: string]: unknown;
	} = $props();
</script>

<ShadcnButton
	variant="default"
	size={extended ? 'lg' : 'icon-lg'}
	{type}
	{disabled}
	{onclick}
	class={cn(
		'rounded-lg shadow-md hover:shadow-lg',
		extended ? 'h-9 gap-2 px-4' : 'size-11',
		className
	)}
	{...rest}
>
	{@render children?.()}
</ShadcnButton>
