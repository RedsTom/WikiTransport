<script lang="ts">
	import { editorState } from '$lib/store/editor.svelte';

	let { interactive }: { interactive: boolean } = $props();

	let hoverCorner = $derived(
		editorState.hovered?.kind === 'corner'
			? editorState.cornerPointMap.get(editorState.hovered.key)
			: undefined
	);
	let selectCorner = $derived(
		editorState.selectedCornerKey
			? editorState.cornerPointMap.get(editorState.selectedCornerKey)
			: undefined
	);
</script>

{#if interactive}
	{#each editorState.cornerPoints as corner (corner.key)}
		<circle
			cx={corner.x}
			cy={corner.y}
			r="14"
			fill="transparent"
			pointer-events="fill"
			class="cursor-pointer"
			data-corner-key={corner.key}
		/>
	{/each}
{/if}

{#if hoverCorner && hoverCorner.key !== selectCorner?.key}
	<circle
		cx={hoverCorner.x}
		cy={hoverCorner.y}
		r="14"
		fill="rgba(100, 200, 255, 0.12)"
		stroke="rgba(100, 200, 255, 0.5)"
		stroke-width="3"
		pointer-events="none"
	/>
{/if}

{#if selectCorner}
	<circle
		cx={selectCorner.x}
		cy={selectCorner.y}
		r="14"
		fill="rgba(100, 200, 255, 0.18)"
		stroke="rgba(100, 200, 255, 0.9)"
		stroke-width="3"
		pointer-events="none"
	/>
	<circle
		cx={selectCorner.x}
		cy={selectCorner.y}
		r="4"
		fill="rgba(100, 200, 255, 0.9)"
		pointer-events="none"
	/>
{/if}
