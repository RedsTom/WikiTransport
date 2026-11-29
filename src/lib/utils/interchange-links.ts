export interface InterchangeEdge {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	stationIdA: number;
	stationIdB: number;
}

export function computeInterchangeEdges(
	stations: { id: number; x: number; y: number; groupId?: string }[]
): InterchangeEdge[] {
	const groups = new Map<string, { id: number; x: number; y: number }[]>();

	for (const st of stations) {
		if (!st.groupId) continue;
		const list = groups.get(st.groupId) ?? [];
		list.push(st);
		groups.set(st.groupId, list);
	}

	const edges: InterchangeEdge[] = [];

	for (const group of groups.values()) {
		if (group.length < 2) continue;

		if (group.length === 2) {
			edges.push({
				x1: group[0].x,
				y1: group[0].y,
				x2: group[1].x,
				y2: group[1].y,
				stationIdA: group[0].id,
				stationIdB: group[1].id
			});
			continue;
		}

		// Minimum Spanning Tree (Prim's algorithm)
		const inTree = new Set<number>([0]);
		const remaining = new Set<number>(group.map((_, i) => i).slice(1));

		while (remaining.size > 0) {
			let bestDistSq = Infinity;
			let bestU = -1;
			let bestV = -1;

			for (const u of inTree) {
				const pu = group[u];
				for (const v of remaining) {
					const pv = group[v];
					const dSq = (pu.x - pv.x) ** 2 + (pu.y - pv.y) ** 2;
					if (dSq < bestDistSq) {
						bestDistSq = dSq;
						bestU = u;
						bestV = v;
					}
				}
			}

			if (bestU !== -1 && bestV !== -1) {
				edges.push({
					x1: group[bestU].x,
					y1: group[bestU].y,
					x2: group[bestV].x,
					y2: group[bestV].y,
					stationIdA: group[bestU].id,
					stationIdB: group[bestV].id
				});
				inTree.add(bestV);
				remaining.delete(bestV);
			} else {
				break;
			}
		}
	}

	return edges;
}
