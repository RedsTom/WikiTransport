import type { InterchangeGroup, InterchangeStyle } from '$lib/types';

export interface InterchangeNodePoint {
	id: number;
	x: number;
	y: number;
}

export interface InterchangeEdge {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	stationIdA: number;
	stationIdB: number;
	groupId: number;
	style: InterchangeStyle;
}

export interface ComputedInterchanges {
	edges: InterchangeEdge[];
	activeStationIds: Set<number>;
	hiddenLabelStationIds: Set<number>;
}

export function interchangeConnectorInnerWidth(
	style: InterchangeStyle,
	baseRadius: number,
	strokeWidth: number
): number {
	if (style === 'pill') {
		return Math.max(4, 2 * baseRadius - strokeWidth);
	}
	return Math.max(5, Math.round(baseRadius * 0.7));
}

export function collectGroupStationIds(
	groups: InterchangeGroup[],
	groupId: number,
	visited: Set<number> = new Set()
): number[] {
	if (visited.has(groupId)) return [];
	visited.add(groupId);
	const group = groups.find((g) => g.id === groupId);
	if (!group) return [];
	const ids = new Set<number>(group.stationIds);
	for (const cid of group.childGroupIds) {
		for (const sid of collectGroupStationIds(groups, cid, visited)) {
			ids.add(sid);
		}
	}
	return [...ids];
}

export function wouldCreateInterchangeCycle(
	groups: InterchangeGroup[],
	parentId: number,
	candidateChildId: number
): boolean {
	if (parentId === candidateChildId) return true;
	const visited = new Set<number>();
	const stack = [candidateChildId];
	while (stack.length > 0) {
		const curr = stack.pop()!;
		if (curr === parentId) return true;
		if (visited.has(curr)) continue;
		visited.add(curr);
		const g = groups.find((x) => x.id === curr);
		if (!g) continue;
		for (const cid of g.childGroupIds) {
			stack.push(cid);
		}
	}
	return false;
}

export function getRootInterchangeGroups(groups: InterchangeGroup[]): InterchangeGroup[] {
	const childIds = new Set<number>();
	for (const g of groups) {
		for (const cid of g.childGroupIds) childIds.add(cid);
	}
	return groups.filter((g) => g.id != null && !childIds.has(g.id));
}

export function findStationInterchangeGroups(
	groups: InterchangeGroup[],
	stationId: number
): InterchangeGroup[] {
	const direct = groups.filter((g) => g.stationIds.includes(stationId));
	if (direct.length > 0) return direct;
	return groups.filter(
		(g) => g.id != null && collectGroupStationIds(groups, g.id).includes(stationId)
	);
}

export function getLinkedStationIds(groups: InterchangeGroup[], stationId: number): number[] {
	if (groups.length === 0) return [stationId];

	const visitedStations = new Set<number>([stationId]);
	const visitedGroups = new Set<number>();
	const groupQueue: number[] = [];

	const enqueueStationGroups = (sid: number) => {
		for (const g of groups) {
			if (g.id == null || visitedGroups.has(g.id)) continue;
			if (g.stationIds.includes(sid)) {
				visitedGroups.add(g.id);
				groupQueue.push(g.id);
			}
		}
	};

	enqueueStationGroups(stationId);

	let head = 0;
	while (head < groupQueue.length) {
		const gid = groupQueue[head++];
		const g = groups.find((x) => x.id === gid);
		if (!g) continue;

		for (const sid of g.stationIds) {
			if (!visitedStations.has(sid)) {
				visitedStations.add(sid);
				enqueueStationGroups(sid);
			}
		}

		for (const cid of g.childGroupIds) {
			if (!visitedGroups.has(cid)) {
				visitedGroups.add(cid);
				groupQueue.push(cid);
			}
		}

		for (const parent of groups) {
			if (
				parent.id != null &&
				!visitedGroups.has(parent.id) &&
				parent.childGroupIds.includes(gid)
			) {
				visitedGroups.add(parent.id);
				groupQueue.push(parent.id);
			}
		}
	}

	return [...visitedStations];
}

export function formatInterchangeGroupName(
	group: InterchangeGroup,
	groups: InterchangeGroup[],
	stationMap: Map<number, { name: string }>,
	unnamedFallback: string
): string {
	if (group.name) return group.name;
	const ids = group.id != null ? collectGroupStationIds(groups, group.id) : [];
	const names = ids.map((id) => stationMap.get(id)?.name).filter((n): n is string => Boolean(n));
	if (names.length > 0) return names.slice(0, 2).join(' / ') + (names.length > 2 ? '…' : '');
	return unnamedFallback;
}

export function computeInterchanges(
	groups: InterchangeGroup[],
	nodes: Map<number, InterchangeNodePoint>
): ComputedInterchanges {
	const groupMap = new Map<number, InterchangeGroup>();
	for (const g of groups) {
		if (g.id != null) groupMap.set(g.id, g);
	}

	const visibleCache = new Map<number, number[]>();
	function getVisibleStations(groupId: number, stack: Set<number> = new Set()): number[] {
		const cached = visibleCache.get(groupId);
		if (cached) return cached;
		if (stack.has(groupId)) return [];
		stack.add(groupId);
		const g = groupMap.get(groupId);
		if (!g) return [];
		const result = new Set<number>();
		for (const sid of g.stationIds) {
			if (nodes.has(sid)) result.add(sid);
		}
		for (const cid of g.childGroupIds) {
			for (const sid of getVisibleStations(cid, stack)) {
				result.add(sid);
			}
		}
		stack.delete(groupId);
		const arr = [...result];
		visibleCache.set(groupId, arr);
		return arr;
	}

	const edges: InterchangeEdge[] = [];
	const activeStationIds = new Set<number>();
	const hiddenLabelStationIds = new Set<number>();

	for (const g of groups) {
		if (g.id == null) continue;
		const allVisible = getVisibleStations(g.id);
		if (allVisible.length >= 2) {
			for (const sid of allVisible) activeStationIds.add(sid);
			for (const sid of g.hiddenLabelStationIds) {
				if (nodes.has(sid)) hiddenLabelStationIds.add(sid);
			}
		}

		const clusters: number[][] = [];
		for (const sid of g.stationIds) {
			if (nodes.has(sid)) clusters.push([sid]);
		}
		for (const cid of g.childGroupIds) {
			const childVisible = getVisibleStations(cid);
			if (childVisible.length > 0) clusters.push(childVisible);
		}

		if (clusters.length < 2) continue;

		const inTree = new Set<number>([0]);
		const remaining = new Set<number>();
		for (let i = 1; i < clusters.length; i++) remaining.add(i);

		while (remaining.size > 0) {
			let bestDistSq = Infinity;
			let bestClusterV = -1;
			let bestSidA = -1;
			let bestSidB = -1;

			for (const u of inTree) {
				for (const v of remaining) {
					for (const sidA of clusters[u]) {
						const pa = nodes.get(sidA)!;
						for (const sidB of clusters[v]) {
							if (sidA === sidB) continue;
							const pb = nodes.get(sidB)!;
							const dSq = (pa.x - pb.x) ** 2 + (pa.y - pb.y) ** 2;
							if (dSq < bestDistSq) {
								bestDistSq = dSq;
								bestClusterV = v;
								bestSidA = sidA;
								bestSidB = sidB;
							}
						}
					}
				}
			}

			if (bestClusterV !== -1 && bestSidA !== -1 && bestSidB !== -1) {
				const pa = nodes.get(bestSidA)!;
				const pb = nodes.get(bestSidB)!;
				edges.push({
					x1: pa.x,
					y1: pa.y,
					x2: pb.x,
					y2: pb.y,
					stationIdA: bestSidA,
					stationIdB: bestSidB,
					groupId: g.id,
					style: g.style
				});
				inTree.add(bestClusterV);
				remaining.delete(bestClusterV);
			} else {
				break;
			}
		}
	}

	return { edges, activeStationIds, hiddenLabelStationIds };
}
