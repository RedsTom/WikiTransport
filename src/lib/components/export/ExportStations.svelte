<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import type { ExportData } from '$lib/utils/svg-export';
	import { partitionLineIdsByVisibility } from '$lib/utils/schematic';
	import {
		stationPos,
		stationLabelDir,
		stationLabelAnchor,
		stationAnchorDx,
		stationAnchorDy,
		stationSubAlign,
		getInterchangeBadgeModeForStation,
		getInterchangeBadgeDirectionForStation,
		getHiddenInterchangeLineIdsForStation
	} from '$lib/utils/svg-export';
	import { POINT_RADIUS } from '$lib/constants/schematic';
	import { buildPillPath, computeStationPill, type StationPill } from '$lib/utils/station-pill';
	import { computeStationLabelPlacement } from '$lib/utils/station-label-layout';
	import {
		computeInterchanges,
		getLinkedStationIds,
		interchangeConnectorInnerWidth
	} from '$lib/utils/interchange-links';
	import type { PathVertex, Point, Tunnel } from '$lib/utils/schematic';
	import type { Station } from '$lib/types';

	let {
		data,
		isGlobal,
		renderingData
	}: {
		data: ExportData;
		isGlobal: boolean;
		renderingData?: {
			basePaths: Map<number, PathVertex[]>;
			tunnels: Map<string, Tunnel>;
			tunnelOffsets: Map<string, Map<number, Point>>;
		};
	} = $props();

	const INTERCHANGE_STROKE_W = 2.5;
	const INTERCHANGE_STROKE_COLOR = '#666';
	const INTERCHANGE_RADIUS = POINT_RADIUS + 2;

	type ExportStationItem = {
		station: Station;
		pos: Point;
		pill: StationPill;
		visibleLineIds: number[];
		rawHiddenIds: number[];
		circleColor: string;
		strokeColor: string;
		strokeWidth: number;
		radius: number;
		inGroup: boolean;
	};

	let computed = $derived.by(() => {
		const hiddenStations = new Set(data.hiddenStationIds);
		const hiddenLines = new Set(data.hiddenLineIds);
		const groups = data.interchangeGroups ?? [];
		const linkedGroups = data.linkedInterchangeGroups ?? groups;

		const preNodes = new SvelteMap<number, { id: number; x: number; y: number }>();
		for (const station of data.stations) {
			if (station.id == null || hiddenStations.has(station.id)) continue;
			const pos = stationPos(station, data.viewStations, isGlobal);
			preNodes.set(station.id, { id: station.id, x: pos.x, y: pos.y });
		}
		const preInterchanges = computeInterchanges(groups, preNodes);

		const items: ExportStationItem[] = [];
		const pillNodes = new SvelteMap<number, { id: number; x: number; y: number }>();
		const lineWidths = new SvelteMap<number, number>();
		for (const line of data.lines) {
			if (line.id != null && line.strokeWidth != null) lineWidths.set(line.id, line.strokeWidth);
		}

		for (const station of data.stations) {
			if (station.id == null || hiddenStations.has(station.id)) continue;
			const pos = stationPos(station, data.viewStations, isGlobal);
			const linkedIds = getLinkedStationIds(linkedGroups, station.id);
			const { visibleLineIds, hiddenLineIds: rawHiddenIds } = partitionLineIdsByVisibility(
				data.routePoints,
				station.id,
				hiddenLines,
				linkedIds
			);
			const inGroup = preInterchanges.activeStationIds.has(station.id);
			const isInterchange = visibleLineIds.length > 1 || inGroup;
			const hasHidden = rawHiddenIds.length > 0;
			const circleColor =
				visibleLineIds.length === 1 && !hasHidden && !inGroup
					? (data.lines.find((l) => l.id === visibleLineIds[0])?.color ?? 'white')
					: 'white';
			const strokeColor =
				visibleLineIds.length === 1 && !hasHidden && !inGroup ? 'white' : INTERCHANGE_STROKE_COLOR;
			const strokeWidth = isInterchange || hasHidden ? INTERCHANGE_STROKE_W : 2;
			const radius = isInterchange || hasHidden ? INTERCHANGE_RADIUS : POINT_RADIUS;
			const pill = computeStationPill(
				station.id,
				pos,
				visibleLineIds,
				renderingData?.basePaths ?? new Map(),
				renderingData?.tunnelOffsets ?? new Map(),
				data.cornerRadii,
				radius,
				lineWidths
			);
			items.push({
				station,
				pos,
				pill,
				visibleLineIds,
				rawHiddenIds,
				circleColor,
				strokeColor,
				strokeWidth,
				radius,
				inGroup
			});
			pillNodes.set(station.id, { id: station.id, x: pill.x, y: pill.y });
		}

		const interchanges = computeInterchanges(groups, pillNodes);
		return { items, interchanges };
	});

	let groupedItems = $derived(computed.items.filter((i) => i.inGroup));
	let standaloneItems = $derived(computed.items.filter((i) => !i.inGroup));

	function edgeInnerWidth(edge: {
		style: 'narrow' | 'pill';
		stationIdA: number;
		stationIdB: number;
	}) {
		const a = computed.items.find((i) => i.station.id === edge.stationIdA);
		const b = computed.items.find((i) => i.station.id === edge.stationIdB);
		const baseR = Math.min(a?.pill.r ?? INTERCHANGE_RADIUS, b?.pill.r ?? INTERCHANGE_RADIUS);
		return interchangeConnectorInnerWidth(edge.style, baseR, INTERCHANGE_STROKE_W);
	}
</script>

{#snippet exportPillOuter(pill: StationPill, strokeColor: string, strokeW: number)}
	{#if pill.connectorNodes && pill.connectorEdges}
		{@const innerW = interchangeConnectorInnerWidth('pill', pill.r, strokeW)}
		{#each pill.connectorEdges as edge, ei (ei)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke={strokeColor}
				stroke-width={innerW + strokeW * 2}
				stroke-linecap="round"
			/>
		{/each}
		{#each pill.connectorNodes as node, ni (ni)}
			<circle
				cx={node.x}
				cy={node.y}
				r={pill.r}
				fill={strokeColor}
				stroke={strokeColor}
				stroke-width={strokeW}
			/>
		{/each}
	{:else if pill.isPill}
		<path d={pill.path} fill={strokeColor} stroke={strokeColor} stroke-width={strokeW} />
	{:else}
		<circle
			cx={pill.x}
			cy={pill.y}
			r={pill.r}
			fill={strokeColor}
			stroke={strokeColor}
			stroke-width={strokeW}
		/>
	{/if}
{/snippet}

{#snippet exportPillInner(pill: StationPill, strokeW: number)}
	{#if pill.connectorNodes && pill.connectorEdges}
		{@const innerW = interchangeConnectorInnerWidth('pill', pill.r, strokeW)}
		{#each pill.connectorEdges as edge, ei (ei)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke="#ffffff"
				stroke-width={innerW}
				stroke-linecap="round"
			/>
		{/each}
		{#each pill.connectorNodes as node, ni (ni)}
			<circle cx={node.x} cy={node.y} r={Math.max(1, pill.r - strokeW / 2)} fill="#ffffff" />
		{/each}
	{:else if pill.isPill && pill.pA && pill.pB}
		<path d={buildPillPath(pill.pA, pill.pB, Math.max(1, pill.r - strokeW / 2))} fill="#ffffff" />
	{:else}
		<circle cx={pill.x} cy={pill.y} r={Math.max(1, pill.r - strokeW / 2)} fill="#ffffff" />
	{/if}
{/snippet}

{#if groupedItems.length > 0}
	<g id="interchange-groups">
		{#each computed.interchanges.edges as edge, idx (`out-${edge.groupId}-${edge.stationIdA}-${edge.stationIdB}-${idx}`)}
			{@const innerW = edgeInnerWidth(edge)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke={INTERCHANGE_STROKE_COLOR}
				stroke-width={innerW + INTERCHANGE_STROKE_W * 2}
				stroke-linecap="round"
			/>
		{/each}

		{#each groupedItems as item (item.station.id)}
			{@render exportPillOuter(item.pill, INTERCHANGE_STROKE_COLOR, INTERCHANGE_STROKE_W)}
		{/each}

		{#each computed.interchanges.edges as edge, idx (`in-${edge.groupId}-${edge.stationIdA}-${edge.stationIdB}-${idx}`)}
			{@const innerW = edgeInnerWidth(edge)}
			<line
				x1={edge.x1}
				y1={edge.y1}
				x2={edge.x2}
				y2={edge.y2}
				stroke="#ffffff"
				stroke-width={innerW}
				stroke-linecap="round"
			/>
		{/each}

		{#each groupedItems as item (item.station.id)}
			{@render exportPillInner(item.pill, INTERCHANGE_STROKE_W)}
		{/each}
	</g>
{/if}

{#each standaloneItems as item (item.station.id)}
	{#if item.pill.connectorNodes && item.pill.connectorEdges}
		<g>
			{@render exportPillOuter(item.pill, item.strokeColor, item.strokeWidth)}
			{@render exportPillInner(item.pill, item.strokeWidth)}
		</g>
	{:else if item.pill.isPill}
		<path
			d={item.pill.path}
			fill={item.circleColor}
			stroke={item.strokeColor}
			stroke-width={item.strokeWidth}
		/>
	{:else}
		<circle
			cx={item.pill.x}
			cy={item.pill.y}
			r={item.pill.r}
			fill={item.circleColor}
			stroke={item.strokeColor}
			stroke-width={item.strokeWidth}
		/>
	{/if}
{/each}

{#each computed.items as item (item.station.id)}
	{@const station = item.station}
	{#if !computed.interchanges.hiddenLabelStationIds.has(station.id!)}
		{@const excludedSet = new Set(
			getHiddenInterchangeLineIdsForStation(station.id!, data.viewStations, isGlobal)
		)}
		{@const badgeCount = item.rawHiddenIds.filter((id: number) => !excludedSet.has(id)).length}
		{@const placement = computeStationLabelPlacement({
			station,
			pill: item.pill,
			labelDir: stationLabelDir(station, data.viewStations, isGlobal),
			labelAnchor: stationLabelAnchor(station, data.viewStations, isGlobal),
			subAlign: stationSubAlign(station, data.viewStations, isGlobal),
			anchorDx: stationAnchorDx(station, data.viewStations, isGlobal),
			anchorDy: stationAnchorDy(station, data.viewStations, isGlobal),
			badgeMode:
				badgeCount > 0
					? getInterchangeBadgeModeForStation(station.id!, data.viewStations, isGlobal)
					: 'station',
			badgeDirection:
				badgeCount > 0
					? getInterchangeBadgeDirectionForStation(station.id!, data.viewStations, isGlobal)
					: 'S',
			badgeCount,
			originRadius: item.radius,
			fallbackCharFactor: true
		})}

		<g transform={placement.transform}>
			<text
				x={placement.titleX}
				y={placement.y}
				font-size={placement.titleFontSize}
				font-family="sans-serif"
				font-weight="bold"
				fill="#000"
				text-anchor="start">{station.name}</text
			>
			{#if placement.hasSubtitle}
				<text
					x={placement.subX}
					y={placement.subtitleY}
					font-size={placement.subFontSize}
					font-family="sans-serif"
					fill="#666"
					text-anchor="start">{station.subtitle}</text
				>
			{/if}
		</g>
	{/if}
{/each}
