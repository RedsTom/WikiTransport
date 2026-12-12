<script lang="ts">
	import { Button as ShadcnButton, type ButtonVariant } from '$lib/components/ui/button';

	let {
		variant = 'filled',
		disabled = false,
		onclick,
		type = 'button',
		href,
		children,
		class: className = '',
		...rest
	}: {
		variant?: 'filled' | 'tonal' | 'outlined' | 'text';
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		type?: 'button' | 'submit' | 'reset';
		href?: string;
		children?: import('svelte').Snippet;
		class?: string;
		[key: string]: unknown;
	} = $props();

	const variantMap: Record<'filled' | 'tonal' | 'outlined' | 'text', ButtonVariant> = {
		filled: 'default',
		tonal: 'secondary',
		outlined: 'outline',
		text: 'ghost'
	};

	let mappedVariant = $derived(variantMap[variant]);
</script>

<ShadcnButton
	variant={mappedVariant}
	{disabled}
	{onclick}
	{type}
	{href}
	class={className}
	{...rest}
>
	{@render children?.()}
</ShadcnButton>
