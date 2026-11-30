<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import type { ExportData } from '$lib/utils/svg-export';
	import { measureText } from '$lib/utils/textMeasure';
	import { getLabelLayout, partitionLineIdsByVisibility } from '$lib/utils/schematic';
	import {
		stationPos,
		stationLabelDir,
		stationLabelAnchor,
		stationAnchorDx,
		stationAnchorDy,
		stationSubAlign,
		getBadgeLayout,
		getInterchangeBadgeModeForStation,
		getInterchangeBadgeDirectionForStation,
		getHiddenInterchangeLineIdsForStation
	} from '$lib/utils/svg-export';
	import { POINT_RADIUS, DIR_CFG } from '$lib/constants/schematic';
	import {
		buildPillPath,
		computeStationPill,
		stationLabelOrigin,
		type StationPill
	} from '$lib/utils/station-pill';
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
			{#if item.pill.connectorNodes && item.pill.connectorEdges}
				{@const innerW = interchangeConnectorInnerWidth('pill', item.pill.r, INTERCHANGE_STROKE_W)}
				{#each item.pill.connectorEdges as edge, ei (ei)}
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
				{#each item.pill.connectorNodes as node, ni (ni)}
					<circle
						cx={node.x}
						cy={node.y}
						r={item.pill.r}
						fill={INTERCHANGE_STROKE_COLOR}
						stroke={INTERCHANGE_STROKE_COLOR}
						stroke-width={INTERCHANGE_STROKE_W}
					/>
				{/each}
			{:else if item.pill.isPill}
				<path
					d={item.pill.path}
					fill={INTERCHANGE_STROKE_COLOR}
					stroke={INTERCHANGE_STROKE_COLOR}
					stroke-width={INTERCHANGE_STROKE_W}
				/>
			{:else}
				<circle
					cx={item.pill.x}
					cy={item.pill.y}
					r={item.pill.r}
					fill={INTERCHANGE_STROKE_COLOR}
					stroke={INTERCHANGE_STROKE_COLOR}
					stroke-width={INTERCHANGE_STROKE_W}
				/>
			{/if}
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
			{#if item.pill.connectorNodes && item.pill.connectorEdges}
				{@const innerW = interchangeConnectorInnerWidth('pill', item.pill.r, INTERCHANGE_STROKE_W)}
				{#each item.pill.connectorEdges as edge, ei (ei)}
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
				{#each item.pill.connectorNodes as node, ni (ni)}
					<circle
						cx={node.x}
						cy={node.y}
						r={Math.max(1, item.pill.r - INTERCHANGE_STROKE_W / 2)}
						fill="#ffffff"
					/>
				{/each}
			{:else if item.pill.isPill && item.pill.pA && item.pill.pB}
				<path
					d={buildPillPath(
						item.pill.pA,
						item.pill.pB,
						Math.max(1, item.pill.r - INTERCHANGE_STROKE_W / 2)
					)}
					fill="#ffffff"
				/>
			{:else}
				<circle
					cx={item.pill.x}
					cy={item.pill.y}
					r={Math.max(1, item.pill.r - INTERCHANGE_STROKE_W / 2)}
					fill="#ffffff"
				/>
			{/if}
		{/each}
	</g>
{/if}

{#each standaloneItems as item (item.station.id)}
	{#if item.pill.connectorNodes && item.pill.connectorEdges}
		{@const innerW = interchangeConnectorInnerWidth('pill', item.pill.r, item.strokeWidth)}
		<g>
			{#each item.pill.connectorEdges as edge, ei (ei)}
				<line
					x1={edge.x1}
					y1={edge.y1}
					x2={edge.x2}
					y2={edge.y2}
					stroke={item.strokeColor}
					stroke-width={innerW + item.strokeWidth * 2}
					stroke-linecap="round"
				/>
			{/each}
			{#each item.pill.connectorNodes as node, ni (ni)}
				<circle
					cx={node.x}
					cy={node.y}
					r={item.pill.r}
					fill={item.strokeColor}
					stroke={item.strokeColor}
					stroke-width={item.strokeWidth}
				/>
			{/each}
			{#each item.pill.connectorEdges as edge, ei (ei)}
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
			{#each item.pill.connectorNodes as node, ni (ni)}
				<circle
					cx={node.x}
					cy={node.y}
					r={Math.max(1, item.pill.r - item.strokeWidth / 2)}
					fill="#ffffff"
				/>
			{/each}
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
	{@const pill = item.pill}
	{#if !computed.interchanges.hiddenLabelStationIds.has(station.id!)}
		{@const labelAnchor = stationLabelAnchor(station, data.viewStations, isGlobal)}
		{@const labelDir = stationLabelDir(station, data.viewStations, isGlobal)}
		{@const anchorDx = stationAnchorDx(station, data.viewStations, isGlobal)}
		{@const anchorDy = stationAnchorDy(station, data.viewStations, isGlobal)}
		{@const subAlign = stationSubAlign(station, data.viewStations, isGlobal)}
		{@const dCfg = DIR_CFG[labelDir] ?? DIR_CFG.E}
		{@const hasSubtitle = !!station.subtitle}
		{@const labelOrigin = stationLabelOrigin(pill, labelAnchor, item.radius)}
		{@const layout = getLabelLayout(
			labelAnchor,
			anchorDx,
			anchorDy,
			labelOrigin.x,
			labelOrigin.y,
			hasSubtitle,
			labelDir
		)}
		{@const excludedIds = getHiddenInterchangeLineIdsForStation(
			station.id!,
			data.viewStations,
			isGlobal
		)}
		{@const excludedSet = new Set(excludedIds)}
		{@const badgeCount = item.rawHiddenIds.filter((id: number) => !excludedSet.has(id)).length}
		{@const titleFontSize = hasSubtitle ? 11 : 12}
		{@const subFontSize = 9}
		{@const titleW =
			measureText(station.name, titleFontSize, true) || station.name.length * titleFontSize * 0.58}
		{@const subW = station.subtitle
			? measureText(station.subtitle, subFontSize) || station.subtitle.length * subFontSize * 0.58
			: 0}
		{@const badgeMode =
			badgeCount > 0
				? getInterchangeBadgeModeForStation(station.id!, data.viewStations, isGlobal)
				: 'station'}
		{@const badgeDirection =
			badgeCount > 0
				? getInterchangeBadgeDirectionForStation(station.id!, data.viewStations, isGlobal)
				: 'S'}
		{@const badgeOrigin = stationLabelOrigin(pill, badgeDirection, item.radius)}
		{@const bl =
			badgeCount > 0
				? getBadgeLayout(
						badgeMode,
						badgeDirection,
						badgeOrigin.x,
						badgeOrigin.y,
						labelDir,
						layout,
						badgeCount,
						Math.max(titleW, subW),
						dCfg.anchor,
						hasSubtitle
					)
				: null}
		{@const centeringOffset = bl?.centeringOffset ?? 0}
		{@const titleX =
			dCfg.anchor === 'end'
				? layout.x - titleW
				: dCfg.anchor === 'middle'
					? layout.x - titleW / 2
					: layout.x}
		{@const adjustedTitleX = titleX + centeringOffset}
		{@const subX =
			subAlign === 'left'
				? titleX
				: subAlign === 'center'
					? titleX + (titleW - subW) / 2
					: subAlign === 'right'
						? titleX + titleW - subW
						: dCfg.anchor === 'end'
							? layout.x - subW
							: dCfg.anchor === 'middle'
								? layout.x - subW / 2
								: layout.x}
		{@const adjustedSubX = subX + centeringOffset}
		{@const rotation = dCfg.rotation
			? `rotate(${dCfg.rotation}, ${layout.pivotX}, ${layout.pivotY})`
			: undefined}

		<g transform={rotation ?? undefined}>
			<text
				x={adjustedTitleX}
				y={layout.y}
				font-size={titleFontSize}
				font-family="sans-serif"
				font-weight="bold"
				fill="#000"
				text-anchor="start">{station.name}</text
			>
			{#if hasSubtitle}
				<text
					x={adjustedSubX}
					y={layout.subtitleY}
					font-size={subFontSize}
					font-family="sans-serif"
					fill="#666"
					text-anchor="start">{station.subtitle}</text
				>
			{/if}
		</g>
	{/if}
{/each}
