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

	for (const [lineId, path] of basePaths) {
		const segCount = path.length - 1;
		if (segCount < 2) continue;

		const keys: string[] = [];
		const queue: number[] = [];
		const assigned = new Set<number>();

		for (let i = 0; i < segCount; i++) {
			const k = tunnelKeyOf(path[i], path[i + 1]);
			keys.push(k);
			const t = tunnels.get(k);
			if (t && t.lines.size >= 2) {
				assigned.add(i);
				queue.push(i);
			}
		}

		let head = 0;
		while (head < queue.length) {
			const idx = queue[head++];
			const srcOff = lineOffsetsInTunnel.get(keys[idx])?.get(lineId);
			if (!srcOff || (Math.abs(srcOff.x) < 0.01 && Math.abs(srcOff.y) < 0.01)) continue;

			if (idx + 1 < segCount && !assigned.has(idx + 1)) {
				const nextTunnel = tunnels.get(keys[idx + 1]);
				if (
					nextTunnel &&
					nextTunnel.lines.size === 1 &&
					isCollinearForward(path[idx], path[idx + 1], path[idx + 2])
				) {
					lineOffsetsInTunnel.get(keys[idx + 1])?.set(lineId, { x: srcOff.x, y: srcOff.y });
					assigned.add(idx + 1);
					queue.push(idx + 1);
				}
			}

			if (idx - 1 >= 0 && !assigned.has(idx - 1)) {
				const prevTunnel = tunnels.get(keys[idx - 1]);
				if (
					prevTunnel &&
					prevTunnel.lines.size === 1 &&
					isCollinearForward(path[idx - 1], path[idx], path[idx + 1])
				) {
					lineOffsetsInTunnel.get(keys[idx - 1])?.set(lineId, { x: srcOff.x, y: srcOff.y });
					assigned.add(idx - 1);
					queue.push(idx - 1);
				}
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

export function createPathFromPoints(
	coords: Point[],
	roundAt?: Map<number, number>,
	offsetTransitions?: Map<number, OffsetTransition>
): string {
	if (coords.length === 0) return '';
	if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

	type PathNode = {
		pt: Point;
		cr: number;
		transition?: OffsetTransition;
		isTransitionTarget?: boolean;
	};

	const rawNodes: PathNode[] = coords.map((pt, i) => ({
		pt,
		cr: roundAt?.get(i) ?? 0,
		transition: offsetTransitions?.get(i),
		isTransitionTarget: i > 0 && offsetTransitions?.has(i - 1)
	}));

	const nodes: PathNode[] = [rawNodes[0]];
	for (let i = 1; i < rawNodes.length - 1; i++) {
		const curr = rawNodes[i];
		if (curr.cr > 0 || curr.transition || curr.isTransitionTarget) {
			nodes.push(curr);
			continue;
		}
		const prev = nodes[nodes.length - 1].pt;
		const next = rawNodes[i + 1].pt;
		const dx1 = curr.pt.x - prev.x;
		const dy1 = curr.pt.y - prev.y;
		const dx2 = next.x - curr.pt.x;
		const dy2 = next.y - curr.pt.y;
		const len1 = Math.hypot(dx1, dy1);
		const len2 = Math.hypot(dx2, dy2);
		if (len1 < 0.01) continue;
		if (len2 < 0.01) {
			nodes.push(curr);
			continue;
		}
		const cross = (dx1 * dy2 - dy1 * dx2) / (len1 * len2);
		const dot = (dx1 * dx2 + dy1 * dy2) / (len1 * len2);
		if (Math.abs(cross) > 1e-3 || dot <= 0) {
			nodes.push(curr);
		}
	}
	nodes.push(rawNodes[rawNodes.length - 1]);

	const n = nodes.length;
	const tDesired = new Array<number>(n).fill(0);

	for (let i = 1; i < n - 1; i++) {
		const cr = nodes[i].cr;
		if (cr <= 0 || nodes[i].transition || nodes[i].isTransitionTarget) continue;
		const prev = nodes[i - 1].pt;
		const curr = nodes[i].pt;
		const next = nodes[i + 1].pt;
		const dx1 = curr.x - prev.x;
		const dy1 = curr.y - prev.y;
		const dx2 = next.x - curr.x;
		const dy2 = next.y - curr.y;
		const len1 = Math.hypot(dx1, dy1);
		const len2 = Math.hypot(dx2, dy2);
		if (len1 < 0.1 || len2 < 0.1) continue;
		tDesired[i] = cornerTangentLength(cr, dx1 / len1, dy1 / len1, dx2 / len2, dy2 / len2);
	}

	const tActual = [...tDesired];
	for (let i = 0; i < n - 1; i++) {
		if (nodes[i].transition) continue;
		const segLen = Math.hypot(nodes[i + 1].pt.x - nodes[i].pt.x, nodes[i + 1].pt.y - nodes[i].pt.y);
		const sum = tDesired[i] + tDesired[i + 1];
		if (sum > segLen && sum > 0) {
			const scale = segLen / sum;
			tActual[i] = Math.min(tActual[i], tDesired[i] * scale);
			tActual[i + 1] = Math.min(tActual[i + 1], tDesired[i + 1] * scale);
		}
	}

	let path = `M ${+nodes[0].pt.x.toFixed(1)} ${+nodes[0].pt.y.toFixed(1)}`;
	for (let i = 1; i < n - 1; i++) {
		const node = nodes[i];

		if (node.transition && i + 1 < n) {
			const bIn = node.pt;
			const bOut = nodes[i + 1].pt;
			if (node.transition.side === 'after' && i + 2 < n && i - 1 >= 0) {
				const prevPt = nodes[i - 1].pt;
				const nextPt = nodes[i + 2].pt;
				const dx = nextPt.x - bOut.x;
				const dy = nextPt.y - bOut.y;
				const lenAfter = Math.hypot(dx, dy);
				const lenBefore = Math.hypot(bIn.x - prevPt.x, bIn.y - prevPt.y);
				const availAfter = Math.max(0, lenAfter - tActual[i + 2]);
				const availBefore = Math.max(0, lenBefore - tActual[i - 1]);
				const rampAfter = Math.min(60, availAfter);
				const leadBefore = Math.min(14, availBefore * 0.45);
				const totalLen = leadBefore + rampAfter;
				if (lenAfter > 0.1 && totalLen > 2) {
					const ux = dx / lenAfter;
					const uy = dy / lenAfter;
					const p0x = bIn.x - ux * leadBefore;
					const p0y = bIn.y - uy * leadBefore;
					const p3x = bOut.x + ux * rampAfter;
					const p3y = bOut.y + uy * rampAfter;
					const handle = totalLen * 0.45;
					const c1x = p0x + ux * handle;
					const c1y = p0y + uy * handle;
					const c2x = p3x - ux * handle;
					const c2y = p3y - uy * handle;
					path += ` L ${+p0x.toFixed(1)} ${+p0y.toFixed(1)} C ${+c1x.toFixed(1)} ${+c1y.toFixed(1)} ${+c2x.toFixed(1)} ${+c2y.toFixed(1)} ${+p3x.toFixed(1)} ${+p3y.toFixed(1)}`;
					i++;
					continue;
				}
			} else if (node.transition.side === 'before' && i - 1 >= 0 && i + 2 < n) {
				const prevPt = nodes[i - 1].pt;
				const nextPt = nodes[i + 2].pt;
				const dx = bIn.x - prevPt.x;
				const dy = bIn.y - prevPt.y;
				const lenBefore = Math.hypot(dx, dy);
				const lenAfter = Math.hypot(nextPt.x - bOut.x, nextPt.y - bOut.y);
				const availBefore = Math.max(0, lenBefore - tActual[i - 1]);
				const availAfter = Math.max(0, lenAfter - tActual[i + 2]);
				const rampBefore = Math.min(60, availBefore);
				const leadAfter = Math.min(14, availAfter * 0.45);
				const totalLen = rampBefore + leadAfter;
				if (lenBefore > 0.1 && totalLen > 2) {
					const ux = dx / lenBefore;
					const uy = dy / lenBefore;
					const p0x = bIn.x - ux * rampBefore;
					const p0y = bIn.y - uy * rampBefore;
					const p3x = bOut.x + ux * leadAfter;
					const p3y = bOut.y + uy * leadAfter;
					const handle = totalLen * 0.45;
					const c1x = p0x + ux * handle;
					const c1y = p0y + uy * handle;
					const c2x = p3x - ux * handle;
					const c2y = p3y - uy * handle;
					path += ` L ${+p0x.toFixed(1)} ${+p0y.toFixed(1)} C ${+c1x.toFixed(1)} ${+c1y.toFixed(1)} ${+c2x.toFixed(1)} ${+c2y.toFixed(1)} ${+p3x.toFixed(1)} ${+p3y.toFixed(1)}`;
					i++;
					continue;
				}
			}
		}

		const t = tActual[i];
		if (t > 0.1) {
			const prev = nodes[i - 1].pt;
			const curr = node.pt;
			const next = nodes[i + 1].pt;
			const dx1 = curr.x - prev.x;
			const dy1 = curr.y - prev.y;
			const dx2 = next.x - curr.x;
			const dy2 = next.y - curr.y;
			const len1 = Math.hypot(dx1, dy1);
			const len2 = Math.hypot(dx2, dy2);
			if (len1 >= 0.1 && len2 >= 0.1) {
				const p1x = curr.x - (dx1 / len1) * t;
				const p1y = curr.y - (dy1 / len1) * t;
				const p2x = curr.x + (dx2 / len2) * t;
				const p2y = curr.y + (dy2 / len2) * t;
				path += ` L ${+p1x.toFixed(1)} ${+p1y.toFixed(1)} Q ${+curr.x.toFixed(1)} ${+curr.y.toFixed(1)} ${+p2x.toFixed(1)} ${+p2y.toFixed(1)}`;
				continue;
			}
		}
		path += ` L ${+node.pt.x.toFixed(1)} ${+node.pt.y.toFixed(1)}`;
	}
	const last = nodes[n - 1].pt;
	path += ` L ${+last.x.toFixed(1)} ${+last.y.toFixed(1)}`;
	return path;
}
