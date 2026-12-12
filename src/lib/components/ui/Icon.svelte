<script lang="ts">
	import { getFeatherIconBody } from '$lib/utils/icons';
	import { cn } from '$lib/utils/cn';

	let {
		name = '',
		class: className = '',
		style = ''
	}: {
		name?: string;
		class?: string;
		style?: string;
	} = $props();

	let body = $derived(getFeatherIconBody(name));
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	class={cn('inline-block size-4 shrink-0', className)}
	{style}
	aria-hidden="true"
>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html body}
</svg>
