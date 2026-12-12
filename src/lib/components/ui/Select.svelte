<script lang="ts">
	import * as ShadcnSelect from '$lib/components/ui/select';
	import { Label } from '$lib/components/ui/label';
	import { cn } from '$lib/utils/cn';

	let {
		label = '',
		value = $bindable(''),
		options = [] as { value: string; label: string }[],
		class: className = '',
		...rest
	}: {
		label?: string;
		value?: string;
		options?: { value: string; label: string }[];
		class?: string;
		[key: string]: unknown;
	} = $props();

	let selectedLabel = $derived(options.find((o) => o.value === value)?.label ?? label);
</script>

<div class={cn('flex w-full min-w-0 flex-col gap-1.5', className)} {...rest}>
	{#if label}
		<Label class="text-xs font-medium text-muted-foreground">{label}</Label>
	{/if}
	<ShadcnSelect.Root type="single" bind:value>
		<ShadcnSelect.Trigger class="w-full">
			{selectedLabel}
		</ShadcnSelect.Trigger>
		<ShadcnSelect.Content>
			{#each options as opt (opt.value)}
				<ShadcnSelect.Item value={opt.value} label={opt.label}>
					{opt.label}
				</ShadcnSelect.Item>
			{/each}
		</ShadcnSelect.Content>
	</ShadcnSelect.Root>
</div>
