import { LINE_SPACING } from '$lib/constants/schematic';
import type { PathVertex } from '$lib/types';
import { intersectLines, type Point } from './geometry';
import type { Tunnel } from './schematic-paths';
import { tunnelKeyOf } from './tunnel-identity';

function isCollinearForward(a: Point, b: Point, c: Point): boolean {
	const dx1 = b.x - a.x;
	const dy1 = b.y - a.y;
	const dx2 = c.x - b.x;
	const dy2 = c.y - b.y;
	const len1 = Math.hypot(dx1, dy1);
	const len2 = Math.hypot(dx2, dy2);
	if (len1 < 0.1 || len2 < 0.1) return false;
	const cross = (dx1 * dy2 - dy1 * dx2) / (len1 * len2);
	const dot = (dx1 * dx2 + dy1 * dy2) / (len1 * len2);
	return Math.abs(cross) < 1e-3 && dot > 0;
}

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

	const collinearNeighbors = new Map<string, Set<string>>();
	for (const [, path] of basePaths) {
		for (let i = 1; i < path.length - 1; i++) {
			if (!isCollinearForward(path[i - 1], path[i], path[i + 1])) continue;
			const kPrev = tunnelKeyOf(path[i - 1], path[i]);
			const kNext = tunnelKeyOf(path[i], path[i + 1]);
			if (kPrev === kNext) continue;
			if (!collinearNeighbors.has(kPrev)) collinearNeighbors.set(kPrev, new Set());
			if (!collinearNeighbors.has(kNext)) collinearNeighbors.set(kNext, new Set());
			collinearNeighbors.get(kPrev)!.add(kNext);
			collinearNeighbors.get(kNext)!.add(kPrev);
		}
	}

	const sortedTunnelKeys = Array.from(tunnels.keys()).sort(
		(a, b) => (tunnels.get(b)?.lines.size ?? 0) - (tunnels.get(a)?.lines.size ?? 0)
	);

	const visited = new Set<string>();
	for (const seedKey of sortedTunnelKeys) {
		if (visited.has(seedKey)) continue;
		const seedTunnel = tunnels.get(seedKey);
		if (!seedTunnel || seedTunnel.lines.size < 2) continue;

		visited.add(seedKey);
		const queue = [seedKey];
		let head = 0;

		while (head < queue.length) {
			const currKey = queue[head++];
			const currTunnel = tunnels.get(currKey);
			const currOffsets = lineOffsetsInTunnel.get(currKey);
			if (!currTunnel || !currOffsets) continue;

			const neighbors = collinearNeighbors.get(currKey);
			if (!neighbors) continue;

			for (const nextKey of neighbors) {
				if (visited.has(nextKey)) continue;
				const nextTunnel = tunnels.get(nextKey);
				const nextOffsets = lineOffsetsInTunnel.get(nextKey);
				if (!nextTunnel || !nextOffsets) continue;
				if (nextTunnel.lines.size > currTunnel.lines.size) continue;

				let isSubset = true;
				for (const lid of nextTunnel.lines) {
					if (!currTunnel.lines.has(lid)) {
						isSubset = false;
						break;
					}
				}
				if (!isSubset) continue;

				const hasCustomLayout =
					Boolean(tunnelOrder?.[nextKey]) || tunnelSpacings?.[nextKey] !== undefined;

				if (!hasCustomLayout) {
					for (const lid of nextTunnel.lines) {
						const srcOff = currOffsets.get(lid);
						if (srcOff) {
							nextOffsets.set(lid, { x: srcOff.x, y: srcOff.y });
						}
					}
				} else {
					let sumDx = 0;
					let sumDy = 0;
					let count = 0;
					for (const lid of nextTunnel.lines) {
						const srcOff = currOffsets.get(lid);
						const dstOff = nextOffsets.get(lid);
						if (srcOff && dstOff) {
							sumDx += srcOff.x - dstOff.x;
							sumDy += srcOff.y - dstOff.y;
							count++;
						}
					}
					if (count > 0) {
						const dx = sumDx / count;
						const dy = sumDy / count;
						for (const lid of nextTunnel.lines) {
							const dstOff = nextOffsets.get(lid);
							if (dstOff) {
								nextOffsets.set(lid, { x: dstOff.x + dx, y: dstOff.y + dy });
							}
						}
					}
				}

				visited.add(nextKey);
				queue.push(nextKey);
			}
		}
	}

	return lineOffsetsInTunnel;
}

export interface OffsetTransition {
	side: 'before' | 'after';
}

export function cornerTangentLength(
	cr: number,
	u1x: number,
	u1y: number,
	u2x: number,
	u2y: number
): number {
	const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
	const turnAngle = Math.acos(dot);
	if (turnAngle < 1e-3 || Math.PI - turnAngle < 1e-3) return 0;
	return cr * Math.tan(turnAngle / 2);
}

export function concentricCornerRadius(
	cr: number,
	a: Point,
	bIn: Point,
	bOut: Point,
	d: Point,
	oPrev: Point,
	oNext: Point
): number {
	const prevMag = Math.hypot(oPrev.x, oPrev.y);
	const nextMag = Math.hypot(oNext.x, oNext.y);
	if (prevMag <= 0.1 || nextMag <= 0.1) return cr;
	const dx1 = bIn.x - a.x;
	const dy1 = bIn.y - a.y;
	const dx2 = d.x - bOut.x;
	const dy2 = d.y - bOut.y;
	const len1 = Math.hypot(dx1, dy1);
	const len2 = Math.hypot(dx2, dy2);
	if (len1 < 0.1 || len2 < 0.1) return cr;
	const u1x = dx1 / len1;
	const u1y = dy1 / len1;
	const u2x = dx2 / len2;
	const u2y = dy2 / len2;
	const cross = u1x * u2y - u1y * u2x;
	if (Math.abs(cross) < 1e-3) return cr;
	const in1x = cross > 0 ? -u1y : u1y;
	const in1y = cross > 0 ? u1x : -u1x;
	const dIn = oPrev.x * in1x + oPrev.y * in1y;
	return Math.max(4, cr - dIn);
}

export function getOffsetPath(
	basePath: PathVertex[],
	lineId: number,
	lineOffsets: Map<string, Map<number, Point>>,
	cornerRadii?: Record<string, number>
): {
	offsetPath: Point[];
	roundAt: Map<number, number>;
	offsetTransitions: Map<number, OffsetTransition>;
} {
	if (basePath.length < 2) {
		return { offsetPath: basePath, roundAt: new Map(), offsetTransitions: new Map() };
	}

	const offsetPath: Point[] = [];
	const roundAt: Map<number, number> = new Map();
	const offsetTransitions: Map<number, OffsetTransition> = new Map();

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

			const Q = intersectLines(A, B_in, C, D);
			if (Q) {
				if (cr > 0) {
					roundAt.set(
						offsetPath.length,
						concentricCornerRadius(cr, A, B_in, B_out, D, O_prev, O_next)
					);
				}
				offsetPath.push(Q);
			} else {
				const jump = Math.hypot(B_in.x - B_out.x, B_in.y - B_out.y);
				if (jump > 0.1) {
					if (!isStation) {
						const prevMag = Math.hypot(O_prev.x, O_prev.y);
						const nextMag = Math.hypot(O_next.x, O_next.y);
						offsetTransitions.set(offsetPath.length, {
							side: nextMag <= prevMag ? 'after' : 'before'
						});
					}
					offsetPath.push(B_in);
					offsetPath.push(B_out);
				} else {
					offsetPath.push(B_in);
				}
			}
		}
	}
	return { offsetPath, roundAt, offsetTransitions };
}

export { createPathFromPoints } from './svg-path-builder';
