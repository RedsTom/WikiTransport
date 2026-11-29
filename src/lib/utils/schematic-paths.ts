import type { PathVertex, RoutePoint } from '$lib/types';
import { routeOctilinear, type Point } from './geometry';
import {
	anchorToken,
	bendToken,
	canonicalToken,
	coordKey,
	isCornerVertex,
	stationToken,
	tunnelKeyOf
} from './tunnel-identity';

export interface Tunnel {
	key: string;
	u: PathVertex;
	v: PathVertex;
	lines: Set<number>;
}

export function buildTunnels(
	lines: { id?: number }[],
	routePoints: RoutePoint[],
	anchorPoints: {
		id?: number;
		lineId: number;
		schematicX: number;
		schematicY: number;
		order: number;
	}[],
	stationPosition: (stationId: number) => Point | null,
	hiddenLineIds: Set<number>
): { basePaths: Map<number, PathVertex[]>; tunnels: Map<string, Tunnel> } {
	const basePaths = new Map<number, PathVertex[]>();
	const tunnels = new Map<string, Tunnel>();

	for (const line of lines) {
		if (line.id == null || hiddenLineIds.has(line.id)) continue;

		const rps = routePoints.filter((rp) => rp.lineId === line.id);
		const aps = anchorPoints.filter((ap) => ap.lineId === line.id);

		const pts: { v: PathVertex; order: number }[] = [];
		for (const rp of rps) {
			const pos = stationPosition(rp.stationId);
			if (pos) {
				pts.push({
					v: {
						x: pos.x,
						y: pos.y,
						kind: 'station',
						token: stationToken(rp.stationId),
						stationId: rp.stationId
					},
					order: rp.order
				});
			}
		}
		for (const ap of aps) {
			pts.push({
				v: {
					x: ap.schematicX,
					y: ap.schematicY,
					kind: 'anchor',
					token: anchorToken(ap.id ?? NaN)
				},
				order: ap.order
			});
		}

		pts.sort((a, b) => a.order - b.order);

		const basePath: PathVertex[] = [];
		if (pts.length > 0) {
			basePath.push(pts[0].v);
			for (let i = 1; i < pts.length; i++) {
				const prev = pts[i - 1].v;
				const curr = pts[i].v;
				const oct = routeOctilinear(prev, curr);
				for (let j = 1; j < oct.length; j++) {
					if (j === oct.length - 1) {
						basePath.push(curr);
					} else {
						basePath.push({
							x: oct[j].x,
							y: oct[j].y,
							kind: 'bend',
							token: bendToken(prev.token, curr.token)
						});
					}
				}
			}
		}

		const dedup: PathVertex[] = [];
		for (const p of basePath) {
			if (
				dedup.length === 0 ||
				Math.hypot(dedup[dedup.length - 1].x - p.x, dedup[dedup.length - 1].y - p.y) > 0.1
			) {
				dedup.push(p);
			}
		}

		if (dedup.length > 0) {
			const merged: PathVertex[] = [dedup[0]];
			for (let i = 1; i < dedup.length - 1; i++) {
				const curr = dedup[i];
				if (curr.kind === 'station') {
					merged.push(curr);
					continue;
				}
				if (!isCornerVertex(merged[merged.length - 1], curr, dedup[i + 1])) continue;
				merged.push(curr);
			}
			if (dedup.length > 1) merged.push(dedup[dedup.length - 1]);
			basePaths.set(line.id, merged);
		}
	}

	const coordTokens = new Map<string, string[]>();
	for (const [, path] of basePaths) {
		for (const v of path) {
			const key = coordKey(v.x, v.y);
			const arr = coordTokens.get(key);
			if (arr) arr.push(v.token);
			else coordTokens.set(key, [v.token]);
		}
	}
	for (const [, path] of basePaths) {
		for (const v of path) {
			const group = coordTokens.get(coordKey(v.x, v.y));
			if (!group) continue;
			const canon = canonicalToken(group);
			if (canon !== v.token) {
				v.token = canon;
				if (canon.charCodeAt(0) === 115) {
					v.kind = 'station';
					v.stationId = Number(canon.slice(1));
				}
			}
		}
	}

	const allJunctionPoints = new Map<string, PathVertex>();
	const pointSourceLines = new Map<string, Set<number>>();
	for (const [lineId, path] of basePaths) {
		for (const p of path) {
			const key = coordKey(p.x, p.y);
			if (!allJunctionPoints.has(key)) allJunctionPoints.set(key, p);
			if (!pointSourceLines.has(key)) pointSourceLines.set(key, new Set());
			pointSourceLines.get(key)!.add(lineId);
		}
	}

	for (const [lineId, path] of basePaths) {
		const newPath: PathVertex[] = [path[0]];
		for (let i = 0; i < path.length - 1; i++) {
			const u = path[i];
			const v = path[i + 1];

			const toInject: PathVertex[] = [];
			for (const [pKey, p] of allJunctionPoints) {
				if (p.token === u.token || p.token === v.token) continue;

				let alreadyIn = false;
				for (const q of newPath) {
					if (q.token === p.token) {
						alreadyIn = true;
						break;
					}
				}
				if (alreadyIn) continue;

				if (!isPointOnSegment(p, u, v)) continue;

				const sources = pointSourceLines.get(pKey);
				if (!sources) continue;

				let hasCompanion = false;
				for (const srcLineId of sources) {
					const srcPath = basePaths.get(srcLineId);
					if (!srcPath) continue;
					for (const q of srcPath) {
						if (q.token === p.token) continue;
						if (isPointOnSegment(q, u, v)) {
							hasCompanion = true;
							break;
						}
					}
					if (hasCompanion) break;
				}

				if (hasCompanion) {
					toInject.push({ x: p.x, y: p.y, kind: p.kind, token: p.token, stationId: p.stationId });
				}
			}

			toInject.sort(
				(a, b) =>
					(a.x - u.x) * (a.x - u.x) +
					(a.y - u.y) * (a.y - u.y) -
					((b.x - u.x) * (b.x - u.x) + (b.y - u.y) * (b.y - u.y))
			);

			newPath.push(...toInject, v);
		}
		basePaths.set(lineId, newPath);
	}

	for (const [lineId, path] of basePaths) {
		for (let i = 0; i < path.length - 1; i++) {
			const u = path[i];
			const v = path[i + 1];
			if (u.token === v.token) continue;
			const key = tunnelKeyOf(u, v);
			if (!tunnels.has(key)) tunnels.set(key, { key, u, v, lines: new Set() });
			tunnels.get(key)!.lines.add(lineId);
		}
	}

	return { basePaths, tunnels };
}

export function computeSegmentUniverse(
	lines: { id?: number }[],
	routePoints: RoutePoint[],
	anchorPoints: {
		id?: number;
		lineId: number;
		schematicX: number;
		schematicY: number;
		order: number;
	}[],
	stationPosition: (stationId: number) => Point | null
): { tunnelKeys: Set<string>; cornerKeys: Set<string> } {
	const { tunnels, basePaths } = buildTunnels(
		lines,
		routePoints,
		anchorPoints,
		stationPosition,
		new Set()
	);
	const cornerKeys = new Set<string>();
	for (const path of basePaths.values()) {
		for (let i = 1; i < path.length - 1; i++) {
			if (isCornerVertex(path[i - 1], path[i], path[i + 1])) cornerKeys.add(path[i].token);
		}
	}
	return { tunnelKeys: new Set(tunnels.keys()), cornerKeys };
}

function isPointOnSegment(p: Point, a: Point, b: Point): boolean {
	const px = p.x,
		py = p.y;
	const ax = a.x,
		ay = a.y;
	const bx = b.x,
		by = b.y;

	const cross = (px - ax) * (by - ay) - (py - ay) * (bx - ax);
	if (cross !== 0) return false;

	const minX = Math.min(ax, bx),
		maxX = Math.max(ax, bx);
	const minY = Math.min(ay, by),
		maxY = Math.max(ay, by);
	if (px < minX || px > maxX || py < minY || py > maxY) return false;

	return true;
}
