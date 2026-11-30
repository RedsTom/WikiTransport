<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import { editorState } from '$lib/store/editor.svelte';
	import { measureText } from '$lib/utils/textMeasure';
	import { getLabelLayout } from '$lib/utils/schematic';
	import { getBadgeLayout } from '$lib/utils/svg-export/badge-layout';
	import { DIR_CFG, POINT_RADIUS } from '$lib/constants/schematic';
	import {
		buildPillPath,
		computeStationPill,
		stationLabelOrigin,
		type StationPill
	} from '$lib/utils/station-pill';
	import {
		computeInterchanges,
		interchangeConnectorInnerWidth
	} from '$lib/utils/interchange-links';
	import type { IconShape, Station } from '$lib/types';
	import type { Point } from '$lib/utils/schematic';
	import SchematicBadges from './SchematicBadges.svelte';

	let {
		onstartdragstation = () => {}
	}: {
		onstartdragstation: (e: MouseEvent, id: number) => void;
	} = $props();

	const BORDER_W = 2;

	function sortLineIds(lineIds: number[]): number[] {
		return [...lineIds].sort((a, b) => {
			const la = editorState.lineMap.get(a);
			const lb = editorState.lineMap.get(b);
			if (!la || !lb) return a - b;
			if (la.transitTypeId !== lb.transitTypeId)
				return (la.transitTypeId ?? -1) - (lb.transitTypeId ?? -1);
			return (la.name ?? '').localeCompare(lb.name ?? '');
		});
	}

	type VisibleStationItem = {
		station: Station;
		pos: Point;
		pill: StationPill;
		isSelected: boolean;
		servingLineIds: number[];
	};

	let visibleItems = $derived.by<VisibleStationItem[]>(() => {
		const hiddenLineIdsSet = editorState.effectiveHiddenLineIds;
		const lineWidths = new SvelteMap<number, number>();
		for (const line of editorState.lines) {
			if (line.id != null && line.strokeWidth != null) lineWidths.set(line.id, line.strokeWidth);
		}
		const items: VisibleStationItem[] = [];
		for (const station of editorState.stations) {
			if (station.id == null) continue;
			const isHidden =
				!editorState.isGlobalView && editorState.effectiveHiddenStationIds.has(station.id);
			if (isHidden) continue;
			const pos = editorState.stationPosition(station);
			const servingLineIds = [
				...new Set((editorState.routePointsByStation.get(station.id) ?? []).map((rp) => rp.lineId))
			].filter((id) => editorState.lineMap.has(id));
			const visibleServingLineIds = servingLineIds.filter((id) => !hiddenLineIdsSet.has(id));
			const pill = computeStationPill(
				station.id,
				pos,
				visibleServingLineIds,
				editorState.renderingData.basePaths,
				editorState.renderingData.tunnelOffsets,
				editorState.cornerRadii,
				POINT_RADIUS,
				lineWidths
			);
			items.push({
				station,
				pos,
				pill,
				isSelected: editorState.selectedStationIds.includes(station.id),
				servingLineIds
			});
		}
		return items;
	});

	let interchanges = $derived.by(() => {
		const nodes = new SvelteMap<number, { id: number; x: number; y: number }>();
		for (const item of visibleItems) {
			nodes.set(item.station.id!, { id: item.station.id!, x: item.pill.x, y: item.pill.y });
		}
		return computeInterchanges(editorState.effectiveInterchangeGroups, nodes);
	});

	let groupedItems = $derived(
		visibleItems.filter((item) => interchanges.activeStationIds.has(item.station.id!))
	);
	let standaloneItems = $derived(
		visibleItems.filter((item) => !interchanges.activeStationIds.has(item.station.id!))
	);

	function edgeInnerWidth(edge: {
		style: 'narrow' | 'pill';
		stationIdA: number;
		stationIdB: number;
	}) {
		const a = visibleItems.find((i) => i.station.id === edge.stationIdA);
		const b = visibleItems.find((i) => i.station.id === edge.stationIdB);
		const baseR = Math.min(a?.pill.r ?? POINT_RADIUS, b?.pill.r ?? POINT_RADIUS);
		return interchangeConnectorInnerWidth(edge.style, baseR, BORDER_W);
	}
</script>

{#if groupedItems.length > 0}
	<g id="interchange-groups">
		{#each interchanges.edges as edge, idx (`halo-${edge.groupId}-${edge.stationIdA}-${edge.stationIdB}-${idx}`)}
			{#if editorState.selectedInterchangeGroupId === edge.groupId}
				{@const innerW = edgeInnerWidth(edge)}
				<line
					x1={edge.x1}
					y1={edge.y1}
					x2={edge.x2}
					y2={edge.y2}
					stroke="rgba(100, 200, 255, 0.5)"
					stroke-width={innerW + BORDER_W * 2 + 8}
					stroke-linecap="round"
					pointer-events="none"
				/>
			{/if}
		{/each}

		{#each interchanges.edges as edge, idx (`out-${edge.groupId}-${edge.stationIdA}-${edge.stationIdB}-${idx}`)}
			{@const innerW = edgeInnerWidth(edge)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke={editorState.selectedInterchangeGroupId === edge.groupId ? 'black' : 'currentColor'}
				stroke-width={innerW + BORDER_W * 2}
				stroke-linecap="round"
				class="text-on-surface"
				pointer-events="none"
			/>
		{/each}

		{#each groupedItems as item (item.station.id)}
			{#if item.pill.connectorNodes && item.pill.connectorEdges}
				{@const innerW = interchangeConnectorInnerWidth('pill', item.pill.r, BORDER_W)}
				{#each item.pill.connectorEdges as edge, ei (ei)}
					<line
						x1={edge.x1}
						y1={edge.y1}
						x2={edge.x2}
						y2={edge.y2}
						stroke="currentColor"
						stroke-width={innerW + BORDER_W * 2}
						stroke-linecap="round"
						class="text-on-surface"
						pointer-events="none"
					/>
				{/each}
				{#each item.pill.connectorNodes as node, ni (ni)}
					<circle
						cx={node.x}
						cy={node.y}
						r={item.pill.r}
						fill="currentColor"
						stroke="currentColor"
						stroke-width={BORDER_W}
						class="text-on-surface"
						pointer-events="none"
					/>
				{/each}
			{:else if item.pill.isPill}
				<path
					d={item.pill.path}
					fill="currentColor"
					stroke="currentColor"
					stroke-width={BORDER_W}
					class="text-on-surface"
					pointer-events="none"
				/>
			{:else}
				<circle
					cx={item.pill.x}
					cy={item.pill.y}
					r={item.pill.r}
					fill="currentColor"
					stroke="currentColor"
					stroke-width={BORDER_W}
					class="text-on-surface"
					pointer-events="none"
				/>
			{/if}
		{/each}

		{#each interchanges.edges as edge, idx (`in-${edge.groupId}-${edge.stationIdA}-${edge.stationIdB}-${idx}`)}
			{@const innerW = edgeInnerWidth(edge)}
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

		{#each groupedItems as item (item.station.id)}
			{#if item.pill.connectorNodes && item.pill.connectorEdges}
				{@const innerW = interchangeConnectorInnerWidth('pill', item.pill.r, BORDER_W)}
				{#each item.pill.connectorEdges as edge, ei (ei)}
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
				{#each item.pill.connectorNodes as node, ni (ni)}
					<circle
						cx={node.x}
						cy={node.y}
						r={Math.max(1, item.pill.r - BORDER_W / 2)}
						fill="white"
						pointer-events="none"
					/>
				{/each}
			{:else if item.pill.isPill && item.pill.pA && item.pill.pB}
				<path
					d={buildPillPath(item.pill.pA, item.pill.pB, Math.max(1, item.pill.r - BORDER_W / 2))}
					fill="white"
					pointer-events="none"
				/>
			{:else}
				<circle
					cx={item.pill.x}
					cy={item.pill.y}
					r={Math.max(1, item.pill.r - BORDER_W / 2)}
					fill="white"
					pointer-events="none"
				/>
			{/if}
		{/each}

		{#each groupedItems as item (item.station.id)}
			{#if item.isSelected}
				{#if item.pill.connectorNodes}
					{#each item.pill.connectorNodes as node, ni (ni)}
						<circle
							cx={node.x}
							cy={node.y}
							r={item.pill.r}
							fill="none"
							stroke="black"
							stroke-width={4}
							pointer-events="none"
						/>
					{/each}
				{:else if item.pill.isPill}
					<path
						d={item.pill.path}
						fill="none"
						stroke="black"
						stroke-width={4}
						pointer-events="none"
					/>
				{:else}
					<circle
						cx={item.pill.x}
						cy={item.pill.y}
						r={item.pill.r}
						fill="none"
						stroke="black"
						stroke-width={4}
						pointer-events="none"
					/>
				{/if}
			{/if}
		{/each}

		{#each interchanges.edges as edge, idx (`hit-${edge.groupId}-${edge.stationIdA}-${edge.stationIdB}-${idx}`)}
			{@const innerW = edgeInnerWidth(edge)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke="transparent"
				stroke-width={innerW + BORDER_W * 2 + 4}
				stroke-linecap="round"
				class="cursor-pointer"
				data-interchange-group-id={edge.groupId}
			/>
		{/each}

		{#each groupedItems as item (item.station.id)}
			{#if item.pill.connectorNodes}
				{#each item.pill.connectorNodes as node, ni (ni)}
					<circle
						cx={node.x}
						cy={node.y}
						r={item.pill.r + 1}
						fill="transparent"
						class="cursor-pointer"
						role="button"
						tabindex="-1"
						onmousedown={(e) => onstartdragstation(e, item.station.id!)}
						data-station-id={item.station.id}
					/>
				{/each}
			{:else if item.pill.isPill}
				<path
					d={item.pill.path}
					fill="transparent"
					stroke="transparent"
					stroke-width={BORDER_W + 2}
					class="cursor-pointer"
					role="button"
					tabindex="-1"
					onmousedown={(e) => onstartdragstation(e, item.station.id!)}
					data-station-id={item.station.id}
				/>
			{:else}
				<circle
					cx={item.pill.x}
					cy={item.pill.y}
					r={item.pill.r + 1}
					fill="transparent"
					class="cursor-pointer"
					role="button"
					tabindex="-1"
					onmousedown={(e) => onstartdragstation(e, item.station.id!)}
					data-station-id={item.station.id}
				/>
			{/if}
		{/each}
	</g>
{/if}

{#each standaloneItems as item (item.station.id)}
	{#if item.pill.connectorNodes && item.pill.connectorEdges}
		{@const innerW = interchangeConnectorInnerWidth('pill', item.pill.r, BORDER_W)}
		<g>
			{#each item.pill.connectorEdges as edge, ei (ei)}
				<line
					x1={edge.x1}
					y1={edge.y1}
					x2={edge.x2}
					y2={edge.y2}
					stroke="currentColor"
					stroke-width={innerW + BORDER_W * 2}
					stroke-linecap="round"
					class="text-on-surface"
					pointer-events="none"
				/>
			{/each}
			{#each item.pill.connectorNodes as node, ni (ni)}
				<circle
					cx={node.x}
					cy={node.y}
					r={item.pill.r}
					fill="currentColor"
					stroke="currentColor"
					stroke-width={BORDER_W}
					class="text-on-surface"
					pointer-events="none"
				/>
			{/each}
			{#each item.pill.connectorEdges as edge, ei (ei)}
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
			{#each item.pill.connectorNodes as node, ni (ni)}
				<circle
					cx={node.x}
					cy={node.y}
					r={Math.max(1, item.pill.r - BORDER_W / 2)}
					fill="white"
					pointer-events="none"
				/>
			{/each}
			{#if item.isSelected}
				{#each item.pill.connectorNodes as node, ni (ni)}
					<circle
						cx={node.x}
						cy={node.y}
						r={item.pill.r}
						fill="none"
						stroke="black"
						stroke-width={4}
						pointer-events="none"
					/>
				{/each}
			{/if}
			{#each item.pill.connectorEdges as edge, ei (ei)}
				<line
					x1={edge.x1}
					y1={edge.y1}
					x2={edge.x2}
					y2={edge.y2}
					stroke="transparent"
					stroke-width={innerW + BORDER_W * 2 + 4}
					stroke-linecap="round"
					class="cursor-pointer"
					role="button"
					tabindex="-1"
					onmousedown={(e) => onstartdragstation(e, item.station.id!)}
					data-station-id={item.station.id}
				/>
			{/each}
			{#each item.pill.connectorNodes as node, ni (ni)}
				<circle
					cx={node.x}
					cy={node.y}
					r={item.pill.r + 1}
					fill="transparent"
					class="cursor-pointer"
					role="button"
					tabindex="-1"
					onmousedown={(e) => onstartdragstation(e, item.station.id!)}
					data-station-id={item.station.id}
				/>
			{/each}
		</g>
	{:else if item.pill.isPill}
		<path
			d={item.pill.path}
			fill="white"
			stroke={item.isSelected ? 'black' : 'currentColor'}
			stroke-width={item.isSelected ? 4 : BORDER_W}
			class="cursor-pointer text-on-surface {item.isSelected ? '' : 'hover:stroke-primary'}"
			role="button"
			tabindex="-1"
			onmousedown={(e) => onstartdragstation(e, item.station.id!)}
			data-station-id={item.station.id}
		/>
	{:else}
		<circle
			cx={item.pill.x}
			cy={item.pill.y}
			r={item.pill.r}
			fill="white"
			stroke={item.isSelected ? 'black' : 'currentColor'}
			stroke-width={item.isSelected ? 4 : BORDER_W}
			class="cursor-pointer text-on-surface {item.isSelected ? '' : 'hover:stroke-primary'}"
			role="button"
			tabindex="-1"
			onmousedown={(e) => onstartdragstation(e, item.station.id!)}
			data-station-id={item.station.id}
		/>
	{/if}
{/each}

{#each visibleItems as item (item.station.id)}
	{@const station = item.station}
	{@const pill = item.pill}
	{@const labelDir = editorState.stationLabelDirection(station)}
	{@const labelAnchor = editorState.stationLabelAnchor(station)}
	{@const dCfg = DIR_CFG[labelDir] ?? DIR_CFG.E}
	{@const subAlign = editorState.stationSubtitleAlign(station)}
	{@const anchorDx = editorState.stationAnchorDx(station)}
	{@const anchorDy = editorState.stationAnchorDy(station)}
	{@const hiddenLineIdsSet = editorState.effectiveHiddenLineIds}
	{@const hasSubtitle = !!station.subtitle}
	{@const hiddenInterchangeIds = editorState.stationHiddenInterchangeLineIds(station)}
	{@const hiddenInterchangeIdsSet = new Set(hiddenInterchangeIds)}
	{@const linkedIds = editorState.linkedStationIds(station.id!)}
	{@const visibleAtStation = new Set(item.servingLineIds.filter((id) => !hiddenLineIdsSet.has(id)))}
	{@const allLinkedLineIds = [
		...new Set(
			linkedIds.flatMap((sid) =>
				(editorState.routePointsByStation.get(sid) ?? []).map((rp) => rp.lineId)
			)
		)
	].filter((id) => editorState.lineMap.has(id))}
	{@const rawBadgeLineIds = allLinkedLineIds.filter(
		(id) =>
			hiddenLineIdsSet.has(id) && !visibleAtStation.has(id) && !hiddenInterchangeIdsSet.has(id)
	)}
	{@const interchangeBadgeLineIds = sortLineIds(rawBadgeLineIds)}
	{@const badgeMode = editorState.stationInterchangeBadgeMode(station)}
	{@const badgeDirection = editorState.stationInterchangeBadgeDirection(station)}
	{@const labelOrigin = stationLabelOrigin(pill, labelAnchor)}
	{@const badgeOrigin = stationLabelOrigin(pill, badgeDirection)}
	{@const layout = getLabelLayout(
		labelAnchor,
		anchorDx,
		anchorDy,
		labelOrigin.x,
		labelOrigin.y,
		hasSubtitle,
		labelDir
	)}
	{@const titleFontSize = hasSubtitle ? 11 : 12}
	{@const subFontSize = 9}
	{@const titleW = measureText(station.name, titleFontSize, true)}
	{@const subW = hasSubtitle ? measureText(station.subtitle!, subFontSize) : 0}
	{@const badgeLayout = getBadgeLayout(
		badgeMode,
		badgeDirection,
		badgeOrigin.x,
		badgeOrigin.y,
		labelDir,
		layout,
		interchangeBadgeLineIds.length,
		Math.max(titleW, subW),
		dCfg.anchor,
		hasSubtitle
	)}
	{@const centeringOffset = badgeLayout.centeringOffset}
	{@const rawTitleX =
		dCfg.anchor === 'end'
			? layout.x - titleW
			: dCfg.anchor === 'middle'
				? layout.x - titleW / 2
				: layout.x}
	{@const rawSubX =
		subAlign === 'left'
			? rawTitleX
			: subAlign === 'center'
				? rawTitleX + (titleW - subW) / 2
				: subAlign === 'right'
					? rawTitleX + titleW - subW
					: dCfg.anchor === 'end'
						? layout.x - subW
						: dCfg.anchor === 'middle'
							? layout.x - subW / 2
							: layout.x}
	{@const titleX = rawTitleX + centeringOffset}
	{@const subX = rawSubX + centeringOffset}
	{@const tx = dCfg.rotation
		? `rotate(${dCfg.rotation}, ${layout.pivotX}, ${layout.pivotY})`
		: undefined}
	{#if !interchanges.hiddenLabelStationIds.has(station.id!)}
		<g transform={tx ? `${tx}` : undefined}>
			<text
				x={titleX}
				y={layout.y}
				font-size={titleFontSize}
				font-family="sans-serif"
				font-weight="bold"
				fill="currentColor"
				text-anchor="start"
				class="pointer-events-none text-on-surface"
			>
				{station.name}
			</text>
			{#if hasSubtitle}
				<text
					x={subX}
					y={layout.subtitleY}
					font-size={subFontSize}
					font-family="sans-serif"
					fill="currentColor"
					text-anchor="start"
					class="pointer-events-none text-on-surface-variant/70"
				>
					{station.subtitle}
				</text>
			{/if}
		</g>
	{/if}

	{#if interchangeBadgeLineIds.length > 0}
		{#each interchangeBadgeLineIds as lid, i (lid)}
			{@const line = editorState.lineMap.get(lid)}
			{@const tt = line ? editorState.transitTypeMap.get(line.transitTypeId!) : undefined}
			{@const shape = (tt?.iconShape ?? 'square') as IconShape}
			{@const cx = badgeLayout.horizontal
				? badgeLayout.startX + i * 23 + 10
				: badgeLayout.startX + 10}
			{@const cy = badgeLayout.horizontal
				? badgeLayout.startY + 10
				: badgeLayout.startY + i * 23 + 10}
			{#if line}
				<SchematicBadges {shape} {cx} {cy} color={line.color} label={line.name} />
			{/if}
		{/each}
	{/if}
{/each}
