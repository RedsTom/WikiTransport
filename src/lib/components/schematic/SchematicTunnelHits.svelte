<script lang="ts">
	import { editorState } from '$lib/store/editor.svelte';
	import type { Tunnel } from '$lib/utils/schematic';
	import { tunnelBandWidth } from '$lib/utils/schematic';

	let { tunnels, interactive }: { tunnels: Map<string, Tunnel>; interactive: boolean } = $props();

	let hoverTunnel = $derived(
		editorState.hovered?.kind === 'tunnel' ? tunnels.get(editorState.hovered.key) : undefined
	);
	let selectTunnel = $derived(
		editorState.selectedTunnelKey ? tunnels.get(editorState.selectedTunnelKey) : undefined
	);
</script>

{#if interactive}
	{#each Array.from(tunnels.values()) as tunnel (tunnel.key)}
		<path
			d={`M ${tunnel.u.x} ${tunnel.u.y} L ${tunnel.v.x} ${tunnel.v.y}`}
			fill="none"
			stroke="transparent"
			stroke-width={tunnelBandWidth(tunnel.lines.size, editorState.tunnelSpacings[tunnel.key])}
			stroke-linecap="butt"
			pointer-events="stroke"
			class="cursor-pointer"
			data-tunnel-key={tunnel.key}
		/>
	{/each}
{/if}

{#if hoverTunnel && hoverTunnel.key !== selectTunnel?.key}
	<path
		d={`M ${hoverTunnel.u.x} ${hoverTunnel.u.y} L ${hoverTunnel.v.x} ${hoverTunnel.v.y}`}
		fill="none"
		stroke="rgba(100, 200, 255, 0.25)"
		stroke-width={tunnelBandWidth(
			hoverTunnel.lines.size,
			editorState.tunnelSpacings[hoverTunnel.key]
		) + 6}
		stroke-linecap="round"
		pointer-events="none"
	/>
{/if}

{#if selectTunnel}
	<path
		d={`M ${selectTunnel.u.x} ${selectTunnel.u.y} L ${selectTunnel.v.x} ${selectTunnel.v.y}`}
		fill="none"
		stroke="rgba(100, 200, 255, 0.55)"
		stroke-width={tunnelBandWidth(
			selectTunnel.lines.size,
			editorState.tunnelSpacings[selectTunnel.key]
		) + 6}
		stroke-linecap="round"
		pointer-events="none"
	/>
{/if}
