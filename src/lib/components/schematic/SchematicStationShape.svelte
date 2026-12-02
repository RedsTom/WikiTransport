<script lang="ts">
	import { buildPillPath, type StationPill } from '$lib/utils/station-pill';
	import { interchangeConnectorInnerWidth } from '$lib/utils/interchange-links';

	let {
		pill,
		mode,
		borderWidth = 2,
		stationId,
		includeConnectorEdges = false,
		onstartdragstation
	}: {
		pill: StationPill;
		mode: 'outer' | 'inner' | 'selected' | 'hit';
		borderWidth?: number;
		stationId?: number;
		includeConnectorEdges?: boolean;
		onstartdragstation?: (e: MouseEvent, id: number) => void;
	} = $props();
</script>

{#if mode === 'outer'}
	{#if pill.connectorNodes && pill.connectorEdges}
		{@const innerW = interchangeConnectorInnerWidth('pill', pill.r, borderWidth)}
		{#each pill.connectorEdges as edge, ei (ei)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke="currentColor"
				stroke-width={innerW + borderWidth * 2}
				stroke-linecap="round"
				class="text-on-surface"
				pointer-events="none"
			/>
		{/each}
		{#each pill.connectorNodes as node, ni (ni)}
			<circle
				cx={node.x}
				cy={node.y}
				r={pill.r}
				fill="currentColor"
				stroke="currentColor"
				stroke-width={borderWidth}
				class="text-on-surface"
				pointer-events="none"
			/>
		{/each}
	{:else if pill.isPill}
		<path
			d={pill.path}
			fill="currentColor"
			stroke="currentColor"
			stroke-width={borderWidth}
			class="text-on-surface"
			pointer-events="none"
		/>
	{:else}
		<circle
			cx={pill.x}
			cy={pill.y}
			r={pill.r}
			fill="currentColor"
			stroke="currentColor"
			stroke-width={borderWidth}
			class="text-on-surface"
			pointer-events="none"
		/>
	{/if}
{:else if mode === 'inner'}
	{#if pill.connectorNodes && pill.connectorEdges}
		{@const innerW = interchangeConnectorInnerWidth('pill', pill.r, borderWidth)}
		{#each pill.connectorEdges as edge, ei (ei)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke="white"
				stroke-width={innerW}
				stroke-linecap="round"
				pointer-events="none"
			/>
		{/each}
		{#each pill.connectorNodes as node, ni (ni)}
			<circle
				cx={node.x}
				cy={node.y}
				r={Math.max(1, pill.r - borderWidth / 2)}
				fill="white"
				pointer-events="none"
			/>
		{/each}
	{:else if pill.isPill && pill.pA && pill.pB}
		<path
			d={buildPillPath(pill.pA, pill.pB, Math.max(1, pill.r - borderWidth / 2))}
			fill="white"
			pointer-events="none"
		/>
	{:else}
		<circle
			cx={pill.x}
			cy={pill.y}
			r={Math.max(1, pill.r - borderWidth / 2)}
			fill="white"
			pointer-events="none"
		/>
	{/if}
{:else if mode === 'selected'}
	{#if pill.connectorNodes}
		{#each pill.connectorNodes as node, ni (ni)}
			<circle
				cx={node.x}
				cy={node.y}
				r={pill.r}
				fill="none"
				stroke="black"
				stroke-width={4}
				pointer-events="none"
			/>
		{/each}
	{:else if pill.isPill}
		<path d={pill.path} fill="none" stroke="black" stroke-width={4} pointer-events="none" />
	{:else}
		<circle
			cx={pill.x}
			cy={pill.y}
			r={pill.r}
			fill="none"
			stroke="black"
			stroke-width={4}
			pointer-events="none"
		/>
	{/if}
{:else if mode === 'hit' && stationId != null}
	{#if pill.connectorNodes}
		{#if includeConnectorEdges && pill.connectorEdges}
			{@const innerW = interchangeConnectorInnerWidth('pill', pill.r, borderWidth)}
			{#each pill.connectorEdges as edge, ei (ei)}
				<line
					x1={edge.x1}
					y1={edge.y1}
					x2={edge.x2}
					y2={edge.y2}
					stroke="transparent"
					stroke-width={innerW + borderWidth * 2 + 4}
					stroke-linecap="round"
					class="cursor-pointer"
					role="button"
					tabindex="-1"
					onmousedown={(e) => onstartdragstation?.(e, stationId)}
					data-station-id={stationId}
				/>
			{/each}
		{/if}
		{#each pill.connectorNodes as node, ni (ni)}
			<circle
				cx={node.x}
				cy={node.y}
				r={pill.r + 1}
				fill="transparent"
				class="cursor-pointer"
				role="button"
				tabindex="-1"
				onmousedown={(e) => onstartdragstation?.(e, stationId)}
				data-station-id={stationId}
			/>
		{/each}
	{:else if pill.isPill}
		<path
			d={pill.path}
			fill="transparent"
			stroke="transparent"
			stroke-width={borderWidth + 2}
			class="cursor-pointer"
			role="button"
			tabindex="-1"
			onmousedown={(e) => onstartdragstation?.(e, stationId)}
			data-station-id={stationId}
		/>
	{:else}
		<circle
			cx={pill.x}
			cy={pill.y}
			r={pill.r + 1}
			fill="transparent"
			class="cursor-pointer"
			role="button"
			tabindex="-1"
			onmousedown={(e) => onstartdragstation?.(e, stationId)}
			data-station-id={stationId}
		/>
	{/if}
{/if}
