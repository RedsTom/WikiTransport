import type {
	Project,
	Line,
	Station,
	RoutePoint,
	TransitType,
	AnchorPoint,
	View,
	ViewStation,
	InterchangeBadgeMode,
	InterchangeBadgeDirection,
	InterchangeGroup,
	CornerPointInfo,
	SegmentRef,
	TunnelInfo
} from '../types';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { LineService } from '../services/LineService';
import { buildTunnels, computeLineOffsets, computeSegmentUniverse } from '$lib/utils/schematic';
import { getLinkedStationIds } from '$lib/utils/interchange-links';
import { StationService } from '../services/StationService';
import { TransitTypeService } from '../services/TransitTypeService';
import { AnchorPointService } from '../services/AnchorPointService';
import { ViewService } from '../services/ViewService';
import { TunnelOrderService } from '../services/TunnelOrderService';
import { TunnelSpacingService } from '../services/TunnelSpacingService';
import { CornerRadiusService } from '../services/CornerRadiusService';
import { InterchangeGroupService } from '../services/InterchangeGroupService';
import {
	DebouncedSegmentWriter,
	loadResolvedCornerRadii,
	loadResolvedTunnelOrders,
	loadResolvedTunnelSpacings
} from './segment-persistence';
import {
	computeEffectiveHiddenStations,
	deriveCornerPoints,
	groupByLineSorted,
	groupRoutePointsByStation,
	resolveStationViewValue,
	toggleIdInArray
} from './editor-derived';

export class EditorState {
	project = $state<Project | null>(null);
	transitTypes = $state<TransitType[]>([]);
	lines = $state<Line[]>([]);
	stations = $state<Station[]>([]);
	routePoints = $state<RoutePoint[]>([]);
	anchorPoints = $state<AnchorPoint[]>([]);
	views = $state<View[]>([]);
	viewStations = $state<ViewStation[]>([]);
	interchangeGroups = $state<InterchangeGroup[]>([]);
	globalInterchangeGroups = $state<InterchangeGroup[]>([]);
	activeViewId = $state<number | null>(null);
	currentViewBox = $state({ x: 0, y: 0, width: 1000, height: 1000 });
	viewBoxRecords = $state<Record<string, { x: number; y: number; width: number; height: number }>>(
		{}
	);
	isSwitchingView = $state(false);
	leftTab = $state<'overview' | 'types' | 'stations' | 'tunnels' | 'guide' | null>(null);
	rightTab = $state<'general' | 'type' | 'line' | 'station' | 'interchange' | 'segment' | null>(
		null
	);
	selectedTransitTypeId = $state<number | null>(null);
	selectedLineId = $state<number | null>(null);
	selectedStationId = $state<number | null>(null);
	selectedStationIds = $state<number[]>([]);
	selectedAnchorId = $state<number | null>(null);
	selectedAnchorIds = $state<number[]>([]);
	selectedInterchangeGroupId = $state<number | null>(null);
	selectedSegment = $state<SegmentRef | null>(null);
	hovered = $state<SegmentRef | null>(null);
	hoveredAnchorId = $state<number | null>(null);
	placementMode = $state<'station' | 'anchor' | null>(null);
	pendingLineInsert = $state<{ refStationId: number; before: boolean } | null>(null);
	hiddenLineIds = $state(new SvelteSet<number>());
	stationToDelete = $state<number | null>(null);
	lineToDelete = $state<number | null>(null);
	anchorToDelete = $state<number | null>(null);
	deleteStationOpen = $state(false);
	deleteLineOpen = $state(false);
	deleteAnchorOpen = $state(false);
	tunnelOrderCache = $state<Record<string, number[]>>({});
	tunnelSpacingsCache = $state<Record<string, number>>({});
	cornerRadiiCache = $state<Record<string, number>>({});

	get selectedTunnelKey(): string | null {
		return this.selectedSegment?.kind === 'tunnel' ? this.selectedSegment.key : null;
	}
	get selectedCornerKey(): string | null {
		return this.selectedSegment?.kind === 'corner' ? this.selectedSegment.key : null;
	}
	get hoveredTunnelKey(): string | null {
		return this.hovered?.kind === 'tunnel' ? this.hovered.key : null;
	}
	get hoveredCornerKey(): string | null {
		return this.hovered?.kind === 'corner' ? this.hovered.key : null;
	}
	get tunnelOrder(): Record<string, number[]> {
		return this.tunnelOrderCache;
	}
	get tunnelSpacings(): Record<string, number> {
		return this.tunnelSpacingsCache;
	}
	get cornerRadii(): Record<string, number> {
		return this.cornerRadiiCache;
	}

	selectSegment(ref: SegmentRef | null) {
		this.clearSelection();
		this.selectedInterchangeGroupId = null;
		this.selectedSegment = ref;
	}

	selectInterchangeGroup(groupId: number | null) {
		this.clearSelection();
		this.selectedSegment = null;
		this.selectedInterchangeGroupId = groupId;
		if (groupId != null) this.rightTab = 'interchange';
	}

	setHovered(ref: SegmentRef | null) {
		this.hovered = ref;
	}

	clearSegmentSelection() {
		this.selectedSegment = null;
	}

	interchangeGroupMap = $derived.by(() => {
		const map = new SvelteMap<number, InterchangeGroup>();
		for (const g of this.interchangeGroups) if (g.id != null) map.set(g.id, g);
		return map;
	});

	get selectedInterchangeGroup(): InterchangeGroup | null {
		return this.selectedInterchangeGroupId != null
			? (this.interchangeGroupMap.get(this.selectedInterchangeGroupId) ?? null)
			: null;
	}

	effectiveInterchangeGroups = $derived.by(() =>
		this.isGlobalView || this.interchangeGroups.length > 0
			? this.interchangeGroups
			: this.globalInterchangeGroups
	);

	linkedInterchangeGroups = $derived.by(() =>
		this.isGlobalView
			? this.interchangeGroups
			: [...this.globalInterchangeGroups, ...this.interchangeGroups]
	);

	linkedStationIds(stationId: number): number[] {
		return getLinkedStationIds(this.linkedInterchangeGroups, stationId);
	}

	async loadInterchangeGroups() {
		if (!this.project?.id) return;
		const projectId = this.project.id;
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		const globals = await InterchangeGroupService.getGlobal(projectId);
		this.globalInterchangeGroups = globals;
		if (!this.isGlobalView && viewId == null) {
			this.interchangeGroups = [];
			return;
		}
		this.interchangeGroups =
			viewId != null ? await InterchangeGroupService.getForView(projectId, viewId) : globals;
		if (
			this.selectedInterchangeGroupId != null &&
			!this.interchangeGroups.some((g) => g.id === this.selectedInterchangeGroupId)
		) {
			this.selectedInterchangeGroupId = null;
		}
	}

	/* eslint-disable svelte/prefer-svelte-reactivity */
	stationMap = $derived(new Map(this.stations.filter((s) => s.id != null).map((s) => [s.id!, s])));
	lineMap = $derived(new Map(this.lines.filter((l) => l.id != null).map((l) => [l.id!, l])));
	transitTypeMap = $derived(
		new Map(this.transitTypes.filter((t) => t.id != null).map((t) => [t.id!, t]))
	);
	viewStationMap = $derived(
		this.activeViewId != null
			? new Map(
					this.viewStations
						.filter((vs) => vs.viewId === this.activeViewId)
						.map((vs) => [vs.stationId, vs])
				)
			: new Map<number, ViewStation>()
	);

	routePointsByLine = $derived(groupByLineSorted(this.routePoints));
	routePointsByStation = $derived(groupRoutePointsByStation(this.routePoints));
	anchorPointsByLine = $derived(groupByLineSorted(this.anchorPoints));

	tunnelData = $derived.by(() =>
		buildTunnels(
			this.lines,
			this.routePoints,
			this.anchorPoints,
			(id) => {
				const s = this.stationMap.get(id);
				return s ? this.stationPosition(s) : null;
			},
			this.effectiveHiddenLineIds
		)
	);

	tunnelInfo = $derived.by<TunnelInfo[]>(() =>
		Array.from(this.tunnelData.tunnels.values()).map((t) => ({
			key: t.key,
			lineIds: Array.from(t.lines),
			u: t.u,
			v: t.v
		}))
	);

	tunnelInfoMap = $derived(new Map(this.tunnelInfo.map((t) => [t.key, t])));

	get selectedTunnel(): TunnelInfo | null {
		return this.selectedTunnelKey ? (this.tunnelInfoMap.get(this.selectedTunnelKey) ?? null) : null;
	}

	renderingData = $derived.by(() => {
		const { basePaths, tunnels } = this.tunnelData;
		const tunnelOffsets = computeLineOffsets(
			tunnels,
			this.lineMap,
			basePaths,
			this.tunnelOrderCache,
			this.tunnelSpacingsCache
		);
		return { basePaths, tunnels, tunnelOffsets };
	});

	cornerPoints = $derived.by<CornerPointInfo[]>(() =>
		deriveCornerPoints(this.tunnelData.basePaths)
	);
	cornerPointMap = $derived(new Map(this.cornerPoints.map((c) => [c.key, c])));

	get selectedCorner(): CornerPointInfo | null {
		return this.selectedCornerKey
			? (this.cornerPointMap.get(this.selectedCornerKey) ?? null)
			: null;
	}

	private segmentUniverse(): { tunnelKeys: Set<string>; cornerKeys: Set<string> } | null {
		if (!this.project) return null;
		try {
			return computeSegmentUniverse(this.lines, this.routePoints, this.anchorPoints, (id) => {
				const s = this.stationMap.get(id);
				return s ? this.stationPosition(s) : null;
			});
		} catch {
			return null;
		}
	}

	private spacingWriter = new DebouncedSegmentWriter(
		(p, k, v, vid) => TunnelSpacingService.set(p, k, v, vid),
		(p, k, vid) => TunnelSpacingService.remove(p, k, vid)
	);
	private radiusWriter = new DebouncedSegmentWriter(
		(p, k, v, vid) => CornerRadiusService.set(p, k, v, vid),
		(p, k, vid) => CornerRadiusService.remove(p, k, vid)
	);

	async loadTunnelOrders() {
		this.tunnelOrderCache = await loadResolvedTunnelOrders({
			projectId: this.project?.id,
			isGlobalView: this.isGlobalView,
			activeViewId: this.activeViewId,
			validKeys: this.segmentUniverse()?.tunnelKeys,
			hasLine: (id) => this.lineMap.has(id)
		});
	}

	async setTunnelOrder(key: string, lineIds: number[]) {
		if (!this.project?.id) return;
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		await TunnelOrderService.set(this.project.id, key, lineIds, viewId);
		this.tunnelOrderCache = { ...this.tunnelOrderCache, [key]: lineIds };
	}

	async loadTunnelSpacings() {
		await this.flushSpacingWrites();
		this.tunnelSpacingsCache = await loadResolvedTunnelSpacings({
			projectId: this.project?.id,
			isGlobalView: this.isGlobalView,
			activeViewId: this.activeViewId,
			validKeys: this.segmentUniverse()?.tunnelKeys
		});
	}

	async setTunnelSpacing(key: string, spacing: number | undefined) {
		if (!this.project?.id) return;
		if (spacing !== undefined) {
			this.tunnelSpacingsCache = { ...this.tunnelSpacingsCache, [key]: spacing };
		} else {
			const rest = { ...this.tunnelSpacingsCache };
			delete rest[key];
			this.tunnelSpacingsCache = rest;
		}
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		this.spacingWriter.schedule(this.project.id, key, spacing, viewId);
	}

	async flushSpacingWrites() {
		await this.spacingWriter.flush();
	}

	async loadCornerRadii() {
		await this.flushRadiusWrites();
		this.cornerRadiiCache = await loadResolvedCornerRadii({
			projectId: this.project?.id,
			isGlobalView: this.isGlobalView,
			activeViewId: this.activeViewId,
			validKeys: this.segmentUniverse()?.cornerKeys
		});
	}

	async setCornerRadius(key: string, radius: number | undefined) {
		if (!this.project?.id) return;
		if (radius !== undefined) {
			this.cornerRadiiCache = { ...this.cornerRadiiCache, [key]: radius };
		} else {
			const rest = { ...this.cornerRadiiCache };
			delete rest[key];
			this.cornerRadiiCache = rest;
		}
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		this.radiusWriter.schedule(this.project.id, key, radius, viewId);
	}

	async flushRadiusWrites() {
		await this.radiusWriter.flush();
	}

	async flushPendingWrites() {
		await this.flushSpacingWrites();
		await this.flushRadiusWrites();
	}
	/* eslint-enable svelte/prefer-svelte-reactivity */

	get activeView(): View | null {
		return this.views.find((v) => v.id === this.activeViewId) ?? null;
	}
	get isGlobalView(): boolean {
		return this.activeViewId === null;
	}
	get effectiveHiddenLineIds(): Set<number> {
		return this.isGlobalView
			? this.hiddenLineIds
			: new SvelteSet(this.activeView?.hiddenLineIds ?? []);
	}

	stationPosition(station: Station): { x: number; y: number } {
		if (this.isGlobalView || station.id == null) {
			return { x: station.schematicX, y: station.schematicY };
		}
		const vs = this.viewStationMap.get(station.id);
		return vs
			? { x: vs.schematicX, y: vs.schematicY }
			: { x: station.schematicX, y: station.schematicY };
	}

	stationLabelDirection(station: Station): string {
		return this._stationViewValue(station, 'labelDirection', 'E');
	}
	stationLabelAnchor(station: Station): string {
		return this._stationViewValue(station, 'labelAnchor', 'E');
	}
	stationSubtitleAlign(station: Station): string | undefined {
		return this._stationViewValue<string | undefined>(station, 'subtitleAlign', undefined);
	}
	stationAnchorDx(station: Station): number {
		return this._stationViewValue(station, 'anchorDx', 14);
	}
	stationAnchorDy(station: Station): number {
		return this._stationViewValue(station, 'anchorDy', 14);
	}
	stationInterchangeBadgeMode(station: Station): InterchangeBadgeMode {
		return this._stationViewValue<InterchangeBadgeMode>(station, 'interchangeBadgeMode', 'station');
	}
	stationInterchangeBadgeDirection(station: Station): InterchangeBadgeDirection {
		return this._stationViewValue<InterchangeBadgeDirection>(
			station,
			'interchangeBadgeDirection',
			'S'
		);
	}
	stationHiddenInterchangeLineIds(station: Station): number[] {
		return this._stationViewValue<number[]>(station, 'hiddenInterchangeLineIds', []);
	}
	stationInterchangeGroupId(station: Station): string | undefined {
		return (
			this._stationViewValue<string | undefined>(station, 'interchangeGroupId', undefined) ||
			undefined
		);
	}

	private _stationViewValue<T>(
		station: Station,
		field: keyof Station | keyof ViewStation,
		defaultValue: T
	): T {
		return resolveStationViewValue(
			station,
			this.isGlobalView,
			this.viewStationMap,
			field,
			defaultValue
		);
	}

	effectiveHiddenStationIds = $derived.by<Set<number>>(() =>
		computeEffectiveHiddenStations(
			this.isGlobalView,
			this.activeView,
			this.stations,
			this.routePointsByStation
		)
	);

	toggleStationVisibility(id: number) {
		if (this.isGlobalView || !this.activeView) return;
		const view = this.activeView;
		const ids = view.hiddenStationIds.includes(id)
			? view.hiddenStationIds.filter((x) => x !== id)
			: [...view.hiddenStationIds, id];
		view.hiddenStationIds = ids;
		void ViewService.update(view.id!, { hiddenStationIds: ids });
	}

	setSelection(id: number | null) {
		this.selectedStationId = id;
		this.selectedStationIds = id !== null ? [id] : [];
	}
	addToSelection(id: number) {
		if (!this.selectedStationIds.includes(id)) {
			this.selectedStationIds = [...this.selectedStationIds, id];
		}
		this.selectedStationId = id;
	}
	removeFromSelection(id: number) {
		this.selectedStationIds = this.selectedStationIds.filter((sid) => sid !== id);
		this.selectedStationId = this.selectedStationIds[this.selectedStationIds.length - 1] ?? null;
	}
	toggleSelection(id: number) {
		const res = toggleIdInArray(this.selectedStationIds, id);
		this.selectedStationIds = res.ids;
		this.selectedStationId = res.active;
	}
	clearSelection() {
		this.selectedStationIds = [];
		this.selectedStationId = null;
		this.selectedAnchorIds = [];
		this.selectedAnchorId = null;
		this.selectedSegment = null;
	}
	get isMultiSelecting(): boolean {
		return this.selectedStationIds.length > 1 || this.selectedAnchorIds.length > 1;
	}
	setAnchorSelection(id: number | null) {
		this.selectedAnchorId = id;
		this.selectedAnchorIds = id !== null ? [id] : [];
	}
	addAnchorToSelection(id: number) {
		if (!this.selectedAnchorIds.includes(id)) {
			this.selectedAnchorIds = [...this.selectedAnchorIds, id];
		}
		this.selectedAnchorId = id;
	}
	removeAnchorFromSelection(id: number) {
		this.selectedAnchorIds = this.selectedAnchorIds.filter((aid) => aid !== id);
		this.selectedAnchorId = this.selectedAnchorIds[this.selectedAnchorIds.length - 1] ?? null;
	}
	toggleAnchorSelection(id: number) {
		const res = toggleIdInArray(this.selectedAnchorIds, id);
		this.selectedAnchorIds = res.ids;
		this.selectedAnchorId = res.active;
	}
	clearAnchorSelection() {
		this.selectedAnchorIds = [];
		this.selectedAnchorId = null;
	}

	reset() {
		void this.flushPendingWrites();
		this.project = null;
		this.transitTypes = [];
		this.lines = [];
		this.stations = [];
		this.routePoints = [];
		this.anchorPoints = [];
		this.views = [];
		this.viewStations = [];
		this.interchangeGroups = [];
		this.globalInterchangeGroups = [];
		this.activeViewId = null;
		this.leftTab = null;
		this.rightTab = null;
		this.selectedTransitTypeId = null;
		this.selectedLineId = null;
		this.clearSelection();
		this.selectedInterchangeGroupId = null;
		this.hovered = null;
		this.tunnelOrderCache = {};
		this.tunnelSpacingsCache = {};
		this.cornerRadiiCache = {};
		this.placementMode = null;
		this.hiddenLineIds = new SvelteSet<number>();
		this.stationToDelete = null;
		this.lineToDelete = null;
		this.anchorToDelete = null;
		this.deleteStationOpen = false;
		this.deleteLineOpen = false;
		this.deleteAnchorOpen = false;
	}

	async loadTransitTypes() {
		if (this.project?.id) this.transitTypes = await TransitTypeService.getTypes(this.project.id);
	}
	async loadLines() {
		if (this.project?.id) this.lines = await LineService.getLines(this.project.id);
	}
	async loadStations() {
		if (this.project?.id) this.stations = await StationService.getStations(this.project.id);
	}
	async loadRoutePoints() {
		const lineIds = this.lines.map((l) => l.id).filter((id): id is number => id != null);
		this.routePoints =
			lineIds.length > 0 ? await StationService.getRoutePointsForLines(lineIds) : [];
	}
	async loadAnchorPoints(viewId?: number) {
		const lineIds = this.lines.map((l) => l.id).filter((id): id is number => id != null);
		this.anchorPoints =
			lineIds.length > 0 ? await AnchorPointService.getForLines(lineIds, viewId) : [];
	}
	async loadViews() {
		if (this.project?.id) this.views = await ViewService.getForProject(this.project.id);
	}
}

export const editorState = new EditorState();
