<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { cn } from '$lib/utils/cn';

	let {
		label = '',
		value = $bindable(''),
		placeholder = '',
		disabled = false,
		oninput,
		onchange,
		inputId = '',
		class: className = '',
		...rest
	}: {
		label?: string;
		value?: string;
		placeholder?: string;
		disabled?: boolean;
		oninput?: (e: Event) => void;
		onchange?: (e: Event) => void;
		inputId?: string;
		class?: string;
		[key: string]: unknown;
	} = $props();

	let id = $derived(inputId || `tf-${Math.random().toString(36).slice(2, 9)}`);
</script>

<div class={cn('flex w-full min-w-0 flex-col gap-1.5', className)}>
	{#if label}
		<Label for={id} class="text-xs font-medium text-muted-foreground">{label}</Label>
	{/if}
	<Input {id} {disabled} {placeholder} bind:value {oninput} {onchange} {...rest} />
</div>
