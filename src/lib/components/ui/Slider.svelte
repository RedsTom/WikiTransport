<script lang="ts">
	import { Slider as ShadcnSlider } from '$lib/components/ui/slider';

	let {
		value = $bindable(6),
		min = 1,
		max = 20,
		step = 1,
		onchange,
		oninput,
		class: className = '',
		...rest
	}: {
		value?: number;
		min?: number;
		max?: number;
		step?: number;
		onchange?: (e?: Event) => void;
		oninput?: (e?: Event) => void;
		class?: string;
		[key: string]: unknown;
	} = $props();
</script>

<ShadcnSlider
	type="single"
	bind:value
	{min}
	{max}
	{step}
	onValueChange={() => {
		oninput?.();
		onchange?.();
	}}
	class={className}
	{...rest}
/>
