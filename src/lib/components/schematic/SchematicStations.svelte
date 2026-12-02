<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import { editorState } from '$lib/store/editor.svelte';
	import { POINT_RADIUS } from '$lib/constants/schematic';
	import { computeStationPill, type StationPill } from '$lib/utils/station-pill';
	import { computeStationLabelPlacement } from '$lib/utils/station-label-layout';
	import {
		computeInterchanges,
		interchangeConnectorInnerWidth
	} from '$lib/utils/interchange-links';
	import type { IconShape, Station } from '$lib/types';
	import type { Point } from '$lib/utils/schematic';
	import SchematicBadges from './SchematicBadges.svelte';
	import SchematicStationShape from './SchematicStationShape.svelte';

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
			<SchematicStationShape pill={item.pill} mode="outer" borderWidth={BORDER_W} />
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
			<SchematicStationShape pill={item.pill} mode="inner" borderWidth={BORDER_W} />
		{/each}

		{#each groupedItems as item (item.station.id)}
			{#if item.isSelected}
				<SchematicStationShape pill={item.pill} mode="selected" />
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
			<SchematicStationShape
				pill={item.pill}
				mode="hit"
				borderWidth={BORDER_W}
				stationId={item.station.id!}
				{onstartdragstation}
			/>
		{/each}
	</g>
{/if}

{#each standaloneItems as item (item.station.id)}
	{#if item.pill.connectorNodes && item.pill.connectorEdges}
		<g>
			<SchematicStationShape pill={item.pill} mode="outer" borderWidth={BORDER_W} />
			<SchematicStationShape pill={item.pill} mode="inner" borderWidth={BORDER_W} />
			{#if item.isSelected}
				<SchematicStationShape pill={item.pill} mode="selected" />
			{/if}
			<SchematicStationShape
				pill={item.pill}
				mode="hit"
				borderWidth={BORDER_W}
				stationId={item.station.id!}
				includeConnectorEdges
				{onstartdragstation}
			/>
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
	{@const hiddenLineIdsSet = editorState.effectiveHiddenLineIds}
	{@const hiddenInterchangeIdsSet = new Set(editorState.stationHiddenInterchangeLineIds(station))}
	{@const linkedIds = editorState.linkedStationIds(station.id!)}
	{@const visibleAtStation = new Set(item.servingLineIds.filter((id) => !hiddenLineIdsSet.has(id)))}
	{@const allLinkedLineIds = [
		...new Set(
			linkedIds.flatMap((sid) =>
				(editorState.routePointsByStation.get(sid) ?? []).map((rp) => rp.lineId)
			)
		)
	].filter((id) => editorState.lineMap.has(id))}
	{@const interchangeBadgeLineIds = sortLineIds(
		allLinkedLineIds.filter(
			(id) =>
				hiddenLineIdsSet.has(id) && !visibleAtStation.has(id) && !hiddenInterchangeIdsSet.has(id)
		)
	)}
	{@const placement = computeStationLabelPlacement({
		station,
		pill: item.pill,
		labelDir: editorState.stationLabelDirection(station),
		labelAnchor: editorState.stationLabelAnchor(station),
		subAlign: editorState.stationSubtitleAlign(station),
		anchorDx: editorState.stationAnchorDx(station),
		anchorDy: editorState.stationAnchorDy(station),
		badgeMode: editorState.stationInterchangeBadgeMode(station),
		badgeDirection: editorState.stationInterchangeBadgeDirection(station),
		badgeCount: interchangeBadgeLineIds.length
	})}
	{#if !interchanges.hiddenLabelStationIds.has(station.id!)}
		<g transform={placement.transform}>
			<text
				x={placement.titleX}
				y={placement.y}
				font-size={placement.titleFontSize}
				font-family="sans-serif"
				font-weight="bold"
				fill="currentColor"
				text-anchor="start"
				class="pointer-events-none text-on-surface"
			>
				{station.name}
			</text>
			{#if placement.hasSubtitle}
				<text
					x={placement.subX}
					y={placement.subtitleY}
					font-size={placement.subFontSize}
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
			{@const cx = placement.badgeLayout.horizontal
				? placement.badgeLayout.startX + i * 23 + 10
				: placement.badgeLayout.startX + 10}
			{@const cy = placement.badgeLayout.horizontal
				? placement.badgeLayout.startY + 10
				: placement.badgeLayout.startY + i * 23 + 10}
			{#if line}
				<SchematicBadges {shape} {cx} {cy} color={line.color} label={line.name} />
			{/if}
		{/each}
	{/if}
{/each}
