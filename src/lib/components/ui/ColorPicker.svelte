<script lang="ts">
	import AwesomeColorPicker, { ChromeVariant } from 'svelte-awesome-color-picker';
	import * as Popover from '$lib/components/ui/popover';
	import { Button as ShadcnButton } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import Icon from './Icon.svelte';
	import { cn } from '$lib/utils/cn';

	let {
		value = $bindable('#0064B0'),
		label = '',
		id = 'color-picker',
		swatches = [] as string[],
		class: className = '',
		onchange
	}: {
		value?: string;
		label?: string;
		id?: string;
		swatches?: string[];
		class?: string;
		onchange?: (color: string) => void;
	} = $props();

	let open = $state(false);

	function handleInput(color: { hex: string | null }) {
		if (!color.hex) return;
		const normalized = color.hex.toLowerCase();
		if (normalized !== value.toLowerCase()) {
			value = normalized;
			onchange?.(normalized);
		}
	}
</script>

<div class={cn('flex w-full min-w-0 flex-col gap-1.5', className)}>
	{#if label}
		<Label for={id} class="text-xs font-medium text-muted-foreground">{label}</Label>
	{/if}
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<ShadcnButton
					{...props}
					{id}
					variant="outline"
					class="w-full justify-between px-2.5 font-normal"
				>
					<span class="flex items-center gap-2.5">
						<span
							class="size-4 shrink-0 rounded-sm border border-border shadow-xs"
							style="background-color: {value}"
						></span>
						<span class="font-mono text-xs uppercase">{value}</span>
					</span>
					<Icon name="palette" class="size-4 text-muted-foreground" />
				</ShadcnButton>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-auto p-1" align="start">
			<div class="shadcn-color-picker">
				<AwesomeColorPicker
					hex={value}
					components={ChromeVariant}
					sliderDirection="horizontal"
					isDialog={false}
					isAlpha={false}
					swatches={swatches.length > 0 ? swatches : undefined}
					onInput={handleInput}
				/>
			</div>
		</Popover.Content>
	</Popover.Root>
</div>

<style>
	.shadcn-color-picker {
		--cp-bg-color: var(--popover);
		--cp-border-color: transparent;
		--cp-text-color: var(--popover-foreground);
		--cp-input-color: var(--muted);
		--cp-button-hover-color: var(--accent);
		--focus-color: var(--ring);
		--picker-width: 232px;
		--picker-height: 150px;
	}

	.shadcn-color-picker :global(.wrapper) {
		margin: 0 !important;
		border: none !important;
		box-shadow: none !important;
	}
</style>
