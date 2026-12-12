<script lang="ts">
	import { Button as ShadcnButton } from '$lib/components/ui/button';
	import { cn } from '$lib/utils/cn';

	let {
		disabled = false,
		onclick,
		type = 'button',
		children,
		class: className = '',
		...rest
	}: {
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		type?: 'button' | 'submit' | 'reset';
		children?: import('svelte').Snippet;
		class?: string;
		[key: string]: unknown;
	} = $props();
</script>

<ShadcnButton
	variant="ghost"
	size="icon"
	{type}
	{disabled}
	{onclick}
	class={cn('text-muted-foreground hover:text-foreground', className)}
	{...rest}
>
	{@render children?.()}
</ShadcnButton>
