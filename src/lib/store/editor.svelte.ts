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
import { isCornerVertex } from '$lib/utils/tunnel-identity';
import { getLinkedStationIds } from '$lib/utils/interchange-links';
import { StationService } from '../services/StationService';
import { TransitTypeService } from '../services/TransitTypeService';
import { AnchorPointService } from '../services/AnchorPointService';
import { ViewService } from '../services/ViewService';
import { TunnelOrderService } from '../services/TunnelOrderService';
import { TunnelSpacingService } from '../services/TunnelSpacingService';
import { CornerRadiusService } from '../services/CornerRadiusService';
import { InterchangeGroupService } from '../services/InterchangeGroupService';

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

	selectSegment(ref: SegmentRef | null) {
		this.clearSelection();
		this.selectedInterchangeGroupId = null;
		this.selectedSegment = ref;
	}

	selectInterchangeGroup(groupId: number | null) {
		this.clearSelection();
		this.selectedSegment = null;
		this.selectedInterchangeGroupId = groupId;
		if (groupId != null) {
			this.rightTab = 'interchange';
		}
	}

	interchangeGroupMap = $derived.by(() => {
		const map = new SvelteMap<number, InterchangeGroup>();
		for (const g of this.interchangeGroups) {
			if (g.id != null) map.set(g.id, g);
		}
		return map;
	});

	get selectedInterchangeGroup(): InterchangeGroup | null {
		if (this.selectedInterchangeGroupId == null) return null;
		return this.interchangeGroupMap.get(this.selectedInterchangeGroupId) ?? null;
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

	setHovered(ref: SegmentRef | null) {
		this.hovered = ref;
	}

	clearSegmentSelection() {
		this.selectedSegment = null;
	}

	placementMode = $state<'station' | 'anchor' | null>(null);
	pendingLineInsert = $state<{ refStationId: number; before: boolean } | null>(null);

	hiddenLineIds = $state(new SvelteSet<number>());

	stationToDelete = $state<number | null>(null);
	lineToDelete = $state<number | null>(null);
	anchorToDelete = $state<number | null>(null);
	deleteStationOpen = $state(false);
	deleteLineOpen = $state(false);
	deleteAnchorOpen = $state(false);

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
			: new Map()
	);

	routePointsByLine = $derived.by(() => {
		const map = new Map<number, RoutePoint[]>();
		for (const rp of this.routePoints) {
			if (rp.lineId == null) continue;
			let arr = map.get(rp.lineId);
			if (!arr) {
				arr = [];
				map.set(rp.lineId, arr);
			}
			arr.push(rp);
		}
		for (const [, arr] of map) arr.sort((a, b) => a.order - b.order);
		return map;
	});

	routePointsByStation = $derived.by(() => {
		const map = new Map<number, RoutePoint[]>();
		for (const rp of this.routePoints) {
			if (rp.stationId == null) continue;
			let arr = map.get(rp.stationId);
			if (!arr) {
				arr = [];
				map.set(rp.stationId, arr);
			}
			arr.push(rp);
		}
		return map;
	});

	anchorPointsByLine = $derived.by(() => {
		const map = new Map<number, AnchorPoint[]>();
		for (const ap of this.anchorPoints) {
			if (ap.lineId == null) continue;
			let arr = map.get(ap.lineId);
			if (!arr) {
				arr = [];
				map.set(ap.lineId, arr);
			}
			arr.push(ap);
		}
		for (const [, arr] of map) arr.sort((a, b) => a.order - b.order);
		return map;
	});
	tunnelData = $derived.by(() => {
		return buildTunnels(
			this.lines,
			this.routePoints,
			this.anchorPoints,
			(id) => {
				const s = this.stationMap.get(id);
				return s ? this.stationPosition(s) : null;
			},
			this.effectiveHiddenLineIds
		);
	});

	tunnelInfo = $derived.by<TunnelInfo[]>(() => {
		return Array.from(this.tunnelData.tunnels.values()).map((tunnel) => ({
			key: tunnel.key,
			lineIds: Array.from(tunnel.lines),
			u: tunnel.u,
			v: tunnel.v
		}));
	});

	tunnelInfoMap = $derived(new Map(this.tunnelInfo.map((t) => [t.key, t])));

	get selectedTunnel(): TunnelInfo | null {
		const key = this.selectedTunnelKey;
		if (!key) return null;
		return this.tunnelInfoMap.get(key) ?? null;
	}

	tunnelOrderCache = $state<Record<string, number[]>>({});
	tunnelSpacingsCache = $state<Record<string, number>>({});
	cornerRadiiCache = $state<Record<string, number>>({});

	get tunnelOrder(): Record<string, number[]> {
		return this.tunnelOrderCache;
	}

	get tunnelSpacings(): Record<string, number> {
		return this.tunnelSpacingsCache;
	}

	get cornerRadii(): Record<string, number> {
		return this.cornerRadiiCache;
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

	cornerPoints = $derived.by<CornerPointInfo[]>(() => {
		const { basePaths } = this.tunnelData;
		const points: CornerPointInfo[] = [];
		const seen = new SvelteSet<string>();
		for (const [lineId, path] of basePaths) {
			for (let i = 1; i < path.length - 1; i++) {
				const v = path[i];
				if (!isCornerVertex(path[i - 1], v, path[i + 1])) continue;
				if (seen.has(v.token)) continue;
				seen.add(v.token);
				points.push({
					key: v.token,
					x: v.x,
					y: v.y,
					kind: v.kind,
					stationId: v.stationId ?? null,
					lineId
				});
			}
		}
		points.sort((a, b) => a.key.localeCompare(b.key));
		return points;
	});

	cornerPointMap = $derived(new Map(this.cornerPoints.map((c) => [c.key, c])));

	get selectedCorner(): CornerPointInfo | null {
		const key = this.selectedCornerKey;
		if (!key) return null;
		return this.cornerPointMap.get(key) ?? null;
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

	async loadTunnelOrders() {
		if (!this.project?.id) return;
		const projectId = this.project.id;
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		if (!this.isGlobalView && viewId == null) {
			this.tunnelOrderCache = {};
			return;
		}
		let entries =
			viewId != null
				? await TunnelOrderService.getForView(projectId, viewId)
				: await TunnelOrderService.getGlobal(projectId);

		const universe = this.segmentUniverse();
		if (universe) {
			const orphanIds = entries
				.filter((e) => !universe.tunnelKeys.has(e.tunnelKey))
				.map((e) => e.id)
				.filter((id): id is number => id != null);
			if (orphanIds.length > 0) await TunnelOrderService.deleteByIds(orphanIds);
			entries = entries.filter((e) => universe.tunnelKeys.has(e.tunnelKey));
		}

		const best = new Map<string, (typeof entries)[number]>();
		for (const e of entries) {
			const prev = best.get(e.tunnelKey);
			if (!prev || (e.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) best.set(e.tunnelKey, e);
		}
		const orderMap: Record<string, number[]> = {};
		for (const [key, e] of best) {
			orderMap[key] = e.lineIds.filter((id) => this.lineMap.has(id));
		}
		this.tunnelOrderCache = orderMap;
	}

	async setTunnelOrder(key: string, lineIds: number[]) {
		if (!this.project?.id) return;
		const projectId = this.project.id;
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		await TunnelOrderService.set(projectId, key, lineIds, viewId);
		this.tunnelOrderCache = { ...this.tunnelOrderCache, [key]: lineIds };
	}

	async loadTunnelSpacings() {
		await this.flushSpacingWrites();
		if (!this.project?.id) return;
		const projectId = this.project.id;
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		if (!this.isGlobalView && viewId == null) {
			this.tunnelSpacingsCache = {};
			return;
		}
		let entries =
			viewId != null
				? await TunnelSpacingService.getForView(projectId, viewId)
				: await TunnelSpacingService.getGlobal(projectId);

		const universe = this.segmentUniverse();
		if (universe) {
			const orphanIds = entries
				.filter((e) => !universe.tunnelKeys.has(e.tunnelKey))
				.map((e) => e.id)
				.filter((id): id is number => id != null);
			if (orphanIds.length > 0) await TunnelSpacingService.deleteByIds(orphanIds);
			entries = entries.filter((e) => universe.tunnelKeys.has(e.tunnelKey));
		}

		const best = new Map<string, (typeof entries)[number]>();
		for (const e of entries) {
			const prev = best.get(e.tunnelKey);
			if (!prev || (e.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) best.set(e.tunnelKey, e);
		}
		const spacingMap: Record<string, number> = {};
		for (const [key, e] of best) {
			spacingMap[key] = e.spacing;
		}
		this.tunnelSpacingsCache = spacingMap;
	}

	pendingSpacing = new Map<string, { projectId: number; viewId?: number; spacing?: number }>();
	spacingTimer: ReturnType<typeof setTimeout> | null = null;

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
		this.pendingSpacing.set(key, { projectId: this.project.id, viewId, spacing });
		if (!this.spacingTimer) {
			this.spacingTimer = setTimeout(() => void this.flushSpacingWrites(), 300);
		}
	}

	async flushSpacingWrites() {
		if (this.spacingTimer) {
			clearTimeout(this.spacingTimer);
			this.spacingTimer = null;
		}
		if (this.pendingSpacing.size === 0) return;
		const entries = [...this.pendingSpacing.entries()];
		this.pendingSpacing.clear();
		for (const [key, e] of entries) {
			if (e.spacing !== undefined) {
				await TunnelSpacingService.set(e.projectId, key, e.spacing, e.viewId);
			} else {
				await TunnelSpacingService.remove(e.projectId, key, e.viewId);
			}
		}
	}

	async loadCornerRadii() {
		await this.flushRadiusWrites();
		if (!this.project?.id) return;
		const projectId = this.project.id;
		const viewId = this.isGlobalView ? undefined : (this.activeViewId ?? undefined);
		if (!this.isGlobalView && viewId == null) {
			this.cornerRadiiCache = {};
			return;
		}
		let entries =
			viewId != null
				? await CornerRadiusService.getForView(projectId, viewId)
				: await CornerRadiusService.getGlobal(projectId);

		const universe = this.segmentUniverse();
		if (universe) {
			const orphanIds = entries
				.filter((e) => !universe.cornerKeys.has(e.cornerKey))
				.map((e) => e.id)
				.filter((id): id is number => id != null);
			if (orphanIds.length > 0) await CornerRadiusService.deleteByIds(orphanIds);
			entries = entries.filter((e) => universe.cornerKeys.has(e.cornerKey));
		}

		const best = new Map<string, (typeof entries)[number]>();
		for (const e of entries) {
			const prev = best.get(e.cornerKey);
			if (!prev || (e.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) best.set(e.cornerKey, e);
		}
		const map: Record<string, number> = {};
		for (const [key, e] of best) {
			map[key] = e.radius;
		}
		this.cornerRadiiCache = map;
	}

	pendingRadius = new Map<string, { projectId: number; viewId?: number; radius?: number }>();
	radiusTimer: ReturnType<typeof setTimeout> | null = null;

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
		this.pendingRadius.set(key, { projectId: this.project.id, viewId, radius });
		if (!this.radiusTimer) {
			this.radiusTimer = setTimeout(() => void this.flushRadiusWrites(), 300);
		}
	}

	async flushRadiusWrites() {
		if (this.radiusTimer) {
			clearTimeout(this.radiusTimer);
			this.radiusTimer = null;
		}
		if (this.pendingRadius.size === 0) return;
		const entries = [...this.pendingRadius.entries()];
		this.pendingRadius.clear();
		for (const [key, e] of entries) {
			if (e.radius !== undefined) {
				await CornerRadiusService.set(e.projectId, key, e.radius, e.viewId);
			} else {
				await CornerRadiusService.remove(e.projectId, key, e.viewId);
			}
		}
	}

	/* eslint-enable svelte/prefer-svelte-reactivity */

	get activeView(): View | null {
		return this.views.find((v) => v.id === this.activeViewId) ?? null;
	}

	get isGlobalView(): boolean {
		return this.activeViewId === null;
	}

	stationPosition(station: Station): { x: number; y: number } {
		if (this.isGlobalView || station.id == null) {
			return { x: station.schematicX, y: station.schematicY };
		}
		const vs = this.viewStationMap.get(station.id);
		if (vs) return { x: vs.schematicX, y: vs.schematicY };
		return { x: station.schematicX, y: station.schematicY };
	}

	get effectiveHiddenLineIds(): Set<number> {
		if (this.isGlobalView) return this.hiddenLineIds;
		const view = this.activeView;
		return new SvelteSet(view?.hiddenLineIds ?? []);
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
		const raw = this._stationViewValue<string | undefined>(
			station,
			'interchangeGroupId',
			undefined
		);
		return raw || undefined;
	}

	private _stationViewValue<T>(
		station: Station,
		field: keyof Station | keyof ViewStation,
		defaultValue: T
	): T {
		const s = station as unknown as Record<string, unknown>;
		if (this.isGlobalView || station.id == null) return (s[field] as T) ?? defaultValue;
		const vs = this.viewStationMap.get(station.id);
		if (vs)
			return (
				((vs as unknown as Record<string, unknown>)[field] as T) ?? (s[field] as T) ?? defaultValue
			);
		return (s[field] as T) ?? defaultValue;
	}

	effectiveHiddenStationIds = $derived.by<Set<number>>(() => {
		if (this.isGlobalView) return new SvelteSet<number>();
		const view = this.activeView;
		const base = new SvelteSet(view?.hiddenStationIds ?? []);
		const hiddenLineSet = new SvelteSet(view?.hiddenLineIds ?? []);
		for (const st of this.stations) {
			if (!st.id) continue;
			if (base.has(st.id)) continue;
			const rps = this.routePointsByStation.get(st.id);
			if (!rps || rps.length === 0) continue;
			if (rps.every((rp) => hiddenLineSet.has(rp.lineId))) {
				base.add(st.id);
			}
		}
		return base;
	});

	toggleStationVisibility(id: number) {
		if (this.isGlobalView) return;
		const view = this.activeView;
		if (!view) return;
		const ids = view.hiddenStationIds.includes(id)
			? view.hiddenStationIds.filter((x) => x !== id)
			: [...view.hiddenStationIds, id];
		view.hiddenStationIds = ids;
		ViewService.update(view.id!, { hiddenStationIds: ids });
	}

	/* Station multi-selection */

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
		this.selectedStationId =
			this.selectedStationIds.length > 0
				? this.selectedStationIds[this.selectedStationIds.length - 1]
				: null;
	}

	toggleSelection(id: number) {
		if (this.selectedStationIds.includes(id)) {
			this.removeFromSelection(id);
		} else {
			this.addToSelection(id);
		}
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

	/* Anchor multi-selection */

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
		this.selectedAnchorId =
			this.selectedAnchorIds.length > 0
				? this.selectedAnchorIds[this.selectedAnchorIds.length - 1]
				: null;
	}

	toggleAnchorSelection(id: number) {
		if (this.selectedAnchorIds.includes(id)) {
			this.removeAnchorFromSelection(id);
		} else {
			this.addAnchorToSelection(id);
		}
	}

	clearAnchorSelection() {
		this.selectedAnchorIds = [];
		this.selectedAnchorId = null;
	}

	reset() {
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
		this.selectedStationId = null;
		this.selectedStationIds = [];
		this.selectedAnchorId = null;
		this.selectedAnchorIds = [];
		this.selectedInterchangeGroupId = null;
		this.selectedSegment = null;
		this.hovered = null;
		this.tunnelOrderCache = {};
		this.tunnelSpacingsCache = {};
		this.cornerRadiiCache = {};
		this.pendingSpacing.clear();
		if (this.spacingTimer) {
			clearTimeout(this.spacingTimer);
			this.spacingTimer = null;
		}
		this.pendingRadius.clear();
		if (this.radiusTimer) {
			clearTimeout(this.radiusTimer);
			this.radiusTimer = null;
		}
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
		if (this.project?.id) {
			this.transitTypes = await TransitTypeService.getTypes(this.project.id);
		}
	}

	async loadLines() {
		if (this.project?.id) {
			this.lines = await LineService.getLines(this.project.id);
		}
	}

	async loadStations() {
		if (this.project?.id) {
			this.stations = await StationService.getStations(this.project.id);
		}
	}

	async loadRoutePoints() {
		const lineIds = this.lines.map((l) => l.id).filter((id): id is number => id != null);
		if (lineIds.length === 0) {
			this.routePoints = [];
			return;
		}
		this.routePoints = await StationService.getRoutePointsForLines(lineIds);
	}

	async loadAnchorPoints(viewId?: number) {
		const lineIds = this.lines.map((l) => l.id).filter((id): id is number => id != null);
		if (lineIds.length === 0) {
			this.anchorPoints = [];
			return;
		}
		this.anchorPoints = await AnchorPointService.getForLines(lineIds, viewId);
	}

	async loadViews() {
		if (this.project?.id) {
			this.views = await ViewService.getForProject(this.project.id);
		}
	}
}

export const editorState = new EditorState();
