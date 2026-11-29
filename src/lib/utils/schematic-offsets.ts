import { LINE_SPACING } from '$lib/constants/schematic';
import type { PathVertex } from '$lib/types';
import { intersectLines, type Point } from './geometry';
import type { Tunnel } from './schematic-paths';
import { tunnelKeyOf } from './tunnel-identity';

export function computeLineOffsets(
	tunnels: Map<string, Tunnel>,
	lineMap: Map<number, { id?: number; transitTypeId?: number }>,
	basePaths: Map<number, PathVertex[]>,
	tunnelOrder?: Record<string, number[]>,
	tunnelSpacings?: Record<string, number>
): Map<string, Map<number, Point>> {
	const lineOffsetsInTunnel = new Map<string, Map<number, Point>>();

	for (const [key, tunnel] of tunnels) {
		let sortedLines: number[];
		if (tunnelOrder && tunnelOrder[key]) {
			const custom = tunnelOrder[key].filter((id) => tunnel.lines.has(id));
			const remaining = Array.from(tunnel.lines).filter((id) => !custom.includes(id));
			remaining.sort((a, b) => {
				const ta = lineMap.get(a)?.transitTypeId ?? 0;
				const tb = lineMap.get(b)?.transitTypeId ?? 0;
				return ta - tb || a - b;
			});
			sortedLines = [...custom, ...remaining];
		} else {
			sortedLines = Array.from(tunnel.lines).sort((a, b) => {
				const ta = lineMap.get(a)?.transitTypeId ?? 0;
				const tb = lineMap.get(b)?.transitTypeId ?? 0;
				return ta - tb || a - b;
			});
		}

		const isUMin =
			tunnel.u.x < tunnel.v.x || (tunnel.u.x === tunnel.v.x && tunnel.u.y < tunnel.v.y);
		const P_min = isUMin ? tunnel.u : tunnel.v;
		const P_max = isUMin ? tunnel.v : tunnel.u;

		const dx = P_max.x - P_min.x,
			dy = P_max.y - P_min.y;
		const len = Math.hypot(dx, dy);

		let nx = 0,
			ny = 0;
		if (len > 0.1) {
			nx = -dy / len;
			ny = dx / len;
		}

		const spacing = tunnelSpacings?.[key] ?? LINE_SPACING;
		const offsets = new Map<number, Point>();
		for (let i = 0; i < sortedLines.length; i++) {
			const lid = sortedLines[i];
			const d = (i - (sortedLines.length - 1) / 2) * spacing;
			offsets.set(lid, { x: nx * d, y: ny * d });
		}
		lineOffsetsInTunnel.set(key, offsets);
	}

	for (const [, path] of basePaths) {
		const tunnelKeys: string[] = [];
		for (let i = 0; i < path.length - 1; i++) {
			tunnelKeys.push(tunnelKeyOf(path[i], path[i + 1]));
		}

		for (let i = 0; i < tunnelKeys.length; i++) {
			const key = tunnelKeys[i];
			const tunnelLines = tunnels.get(key)?.lines;
			if (!tunnelLines || tunnelLines.size > 1) continue;

			const start = path[i];
			if (start.kind === 'station') continue;

			const offsets = lineOffsetsInTunnel.get(key);
			if (!offsets) continue;

			const lid = Array.from(tunnelLines)[0];
			const cur = offsets.get(lid);
			if (cur && (cur.x !== 0 || cur.y !== 0)) continue;

			const tryPropagate = (srcIdx: number): boolean => {
				if (srcIdx < 0 || srcIdx >= tunnelKeys.length) return false;
				const k = tunnelKeys[srcIdx];
				const tl = tunnels.get(k)?.lines;
				if (!tl || !tl.has(lid) || tl.size <= 1) return false;
				const src = lineOffsetsInTunnel.get(k)?.get(lid);
				if (!src) return false;
				if (
					directionChangedAt(path, i, srcIdx) &&
					multiTunnelHasThroughLine(tunnelKeys[srcIdx], basePaths, tunnels)
				) {
					offsets.set(lid, src);
					return true;
				}
				return false;
			};

			if (tryPropagate(i + 1) || tryPropagate(i - 1)) continue;
		}
	}

	return lineOffsetsInTunnel;
}

/** True if any line in the multi-line tunnel passes through with the same direction */
function multiTunnelHasThroughLine(
	tunnelKey: string,
	basePaths: Map<number, PathVertex[]>,
	tunnels: Map<string, Tunnel>
): boolean {
	const tunnel = tunnels.get(tunnelKey);
	if (!tunnel || tunnel.lines.size < 2) return false;

	for (const lid of tunnel.lines) {
		const path = basePaths.get(lid);
		if (!path || path.length < 2) continue;

		for (let i = 0; i < path.length - 1; i++) {
			if (tunnelKeyOf(path[i], path[i + 1]) !== tunnelKey) continue;

			if (i > 0) {
				const prevT = tunnels.get(tunnelKeyOf(path[i - 1], path[i]));
				if (prevT?.lines.has(lid)) {
					const dx1 = path[i].x - path[i - 1].x,
						dy1 = path[i].y - path[i - 1].y;
					const dx2 = path[i + 1].x - path[i].x,
						dy2 = path[i + 1].y - path[i].y;
					if (dx1 * dy2 - dy1 * dx2 === 0 && dx1 * dx2 >= 0 && dy1 * dy2 >= 0) return true;
				}
			}
			if (i + 1 < path.length - 1) {
				const nextT = tunnels.get(tunnelKeyOf(path[i + 1], path[i + 2]));
				if (nextT?.lines.has(lid)) {
					const dx1 = path[i + 1].x - path[i].x,
						dy1 = path[i + 1].y - path[i].y;
					const dx2 = path[i + 2].x - path[i + 1].x,
						dy2 = path[i + 2].y - path[i + 1].y;
					if (dx1 * dy2 - dy1 * dx2 === 0 && dx1 * dx2 >= 0 && dy1 * dy2 >= 0) return true;
				}
			}
		}
	}

	return false;
}

/** Returns true if the two adjacent tunnels go in different directions at the shared point */
function directionChangedAt(path: PathVertex[], idxA: number, idxB: number): boolean {
	const isFwd = idxB > idxA;
	const shared = path[isFwd ? idxB : idxA];
	const into = path[isFwd ? idxB - 1 : idxA - 1];
	const out = path[isFwd ? idxB + 1 : idxA + 1];

	const dx1 = shared.x - into.x;
	const dy1 = shared.y - into.y;
	const dx2 = out.x - shared.x;
	const dy2 = out.y - shared.y;

	const cross = dx1 * dy2 - dy1 * dx2;
	if (cross !== 0) return true;
	if (dx1 * dx2 < 0 || dy1 * dy2 < 0) return true;

	return false;
}

export function getOffsetPath(
	basePath: PathVertex[],
	lineId: number,
	lineOffsets: Map<string, Map<number, Point>>,
	cornerRadii?: Record<string, number>
): { offsetPath: Point[]; roundAt: Map<number, number> } {
	if (basePath.length < 2) return { offsetPath: basePath, roundAt: new Map() };

	const offsetPath: Point[] = [];
	const roundAt: Map<number, number> = new Map();

	for (let i = 0; i < basePath.length; i++) {
		const isStation = basePath[i].kind === 'station';

		if (i === 0) {
			const k = tunnelKeyOf(basePath[0], basePath[1]);
			const O = lineOffsets.get(k)?.get(lineId) ?? { x: 0, y: 0 };
			offsetPath.push({ x: basePath[0].x + O.x, y: basePath[0].y + O.y });
		} else if (i === basePath.length - 1) {
			const k = tunnelKeyOf(basePath[i - 1], basePath[i]);
			const O = lineOffsets.get(k)?.get(lineId) ?? { x: 0, y: 0 };
			offsetPath.push({ x: basePath[i].x + O.x, y: basePath[i].y + O.y });
		} else {
			const k_prev = tunnelKeyOf(basePath[i - 1], basePath[i]);
			const O_prev = lineOffsets.get(k_prev)?.get(lineId) ?? { x: 0, y: 0 };

			const k_next = tunnelKeyOf(basePath[i], basePath[i + 1]);
			const O_next = lineOffsets.get(k_next)?.get(lineId) ?? { x: 0, y: 0 };

			const B_in = { x: basePath[i].x + O_prev.x, y: basePath[i].y + O_prev.y };
			const B_out = { x: basePath[i].x + O_next.x, y: basePath[i].y + O_next.y };

			const cr = cornerRadii?.[basePath[i].token] ?? 0;

			const A = { x: basePath[i - 1].x + O_prev.x, y: basePath[i - 1].y + O_prev.y };
			const C = B_out;
			const D = { x: basePath[i + 1].x + O_next.x, y: basePath[i + 1].y + O_next.y };

			if (cr > 0) {
				const idx = offsetPath.length;
				roundAt.set(idx, cr);
			}
			if (cr > 0 || !isStation) {
				const Q = intersectLines(A, B_in, C, D);
				if (Q) {
					offsetPath.push(Q);
				} else {
					offsetPath.push(B_in);
					if (Math.hypot(B_in.x - B_out.x, B_in.y - B_out.y) > 0.1) offsetPath.push(B_out);
				}
			} else {
				offsetPath.push(B_in);
				if (Math.hypot(B_in.x - B_out.x, B_in.y - B_out.y) > 0.1) {
					offsetPath.push(B_out);
				}
			}
		}
	}
	return { offsetPath, roundAt };
}

export function createPathFromPoints(coords: Point[], roundAt?: Map<number, number>): string {
	if (coords.length === 0) return '';
	const hasRounding = roundAt && roundAt.size > 0;
	if (coords.length < 3 || !hasRounding) {
		let path = `M ${coords[0].x} ${coords[0].y}`;
		for (let i = 1; i < coords.length; i++) path += ` L ${coords[i].x} ${coords[i].y}`;
		return path;
	}

	let path = `M ${coords[0].x} ${coords[0].y}`;
	for (let i = 1; i < coords.length - 1; i++) {
		const prev = coords[i - 1];
		const curr = coords[i];
		const next = coords[i + 1];
		const cr = roundAt!.get(i);
		if (cr != null && cr > 0) {
			const dx1 = curr.x - prev.x;
			const dy1 = curr.y - prev.y;
			const dx2 = next.x - curr.x;
			const dy2 = next.y - curr.y;
			const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
			const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
			if (len1 >= 0.1 && len2 >= 0.1) {
				const r = Math.min(cr, len1 * 0.5, len2 * 0.5);
				const p1x = curr.x - (dx1 / len1) * r;
				const p1y = curr.y - (dy1 / len1) * r;
				const p2x = curr.x + (dx2 / len2) * r;
				const p2y = curr.y + (dy2 / len2) * r;
				path += ` L ${+p1x.toFixed(1)} ${+p1y.toFixed(1)} Q ${curr.x} ${curr.y} ${+p2x.toFixed(1)} ${+p2y.toFixed(1)}`;
				continue;
			}
		}
		path += ` L ${curr.x} ${curr.y}`;
	}
	path += ` L ${coords[coords.length - 1].x} ${coords[coords.length - 1].y}`;
	return path;
}
