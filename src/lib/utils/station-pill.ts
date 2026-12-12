import { POINT_RADIUS, LINE_WIDTH } from '$lib/constants/schematic';
import { intersectLines, distToSegment, type Point } from './geometry';
import { concentricCornerRadius, cornerTangentLength } from './schematic-offsets';
import { tunnelKeyOf } from './tunnel-identity';
import {
	type QuadraticBezier,
	type StraightLine,
	evalBezier,
	intersectStraightLines,
	intersectBezierWithLine,
	buildPillPath,
	makeCircle,
	makeConnector
} from './pill-geometry';
import type { PathVertex } from '$lib/types';

export { buildPillPath };

export interface StationPill {
	isPill: boolean;
	x: number;
	y: number;
	r: number;
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	pA?: Point;
	pB?: Point;
	path?: string;
	connectorNodes?: Point[];
	connectorEdges?: { x1: number; y1: number; x2: number; y2: number }[];
}

export function computeStationPill(
	stationId: number,
	pos: Point,
	servingLineIds: number[],
	basePaths: Map<number, PathVertex[]>,
	tunnelOffsets: Map<string, Map<number, Point>>,
	cornerRadii?: Record<string, number>,
	baseRadius: number = POINT_RADIUS,
	lineWidths?: Map<number, number>
): StationPill {
	if (servingLineIds.length === 0) {
		return makeCircle(pos, baseRadius);
	}

	let maxHalfW = LINE_WIDTH / 2;
	for (const lineId of servingLineIds) {
		const hw = (lineWidths?.get(lineId) ?? LINE_WIDTH) / 2;
		if (hw > maxHalfW) maxHalfW = hw;
	}
	const effBaseRadius = Math.max(baseRadius, Math.ceil(maxHalfW + 2));

	const linePoints: Point[] = [];
	const lineHalfWidths: number[] = [];
	const curves: QuadraticBezier[] = [];
	const straights: StraightLine[] = [];
	const incidentTunnelCounts = new Map<string, number>();

	for (const lineId of servingLineIds) {
		const basePath = basePaths.get(lineId);
		if (!basePath || basePath.length < 2) continue;

		const idx = basePath.findIndex((v) => v.kind === 'station' && v.stationId === stationId);
		if (idx === -1) continue;

		if (idx > 0) {
			const k = tunnelKeyOf(basePath[idx - 1], basePath[idx]);
			incidentTunnelCounts.set(k, (incidentTunnelCounts.get(k) ?? 0) + 1);
		}
		if (idx < basePath.length - 1) {
			const k = tunnelKeyOf(basePath[idx], basePath[idx + 1]);
			incidentTunnelCounts.set(k, (incidentTunnelCounts.get(k) ?? 0) + 1);
		}
	}

	for (const lineId of servingLineIds) {
		const basePath = basePaths.get(lineId);
		if (!basePath || basePath.length < 2) continue;

		const idx = basePath.findIndex((v) => v.kind === 'station' && v.stationId === stationId);
		if (idx === -1) continue;

		const halfW = (lineWidths?.get(lineId) ?? LINE_WIDTH) / 2;

		if (idx === 0) {
			const k = tunnelKeyOf(basePath[0], basePath[1]);
			const O = tunnelOffsets.get(k)?.get(lineId) ?? { x: 0, y: 0 };
			const pt = { x: basePath[0].x + O.x, y: basePath[0].y + O.y };
			linePoints.push(pt);
			lineHalfWidths.push(halfW);
			const dx = basePath[1].x - basePath[0].x;
			const dy = basePath[1].y - basePath[0].y;
			const len = Math.hypot(dx, dy);
			if (len > 0.1) straights.push({ origin: pt, nx: -dy / len, ny: dx / len });
		} else if (idx === basePath.length - 1) {
			const k = tunnelKeyOf(basePath[idx - 1], basePath[idx]);
			const O = tunnelOffsets.get(k)?.get(lineId) ?? { x: 0, y: 0 };
			const pt = { x: basePath[idx].x + O.x, y: basePath[idx].y + O.y };
			linePoints.push(pt);
			lineHalfWidths.push(halfW);
			const dx = basePath[idx].x - basePath[idx - 1].x;
			const dy = basePath[idx].y - basePath[idx - 1].y;
			const len = Math.hypot(dx, dy);
			if (len > 0.1) straights.push({ origin: pt, nx: -dy / len, ny: dx / len });
		} else {
			const k_prev = tunnelKeyOf(basePath[idx - 1], basePath[idx]);
			const O_prev = tunnelOffsets.get(k_prev)?.get(lineId) ?? { x: 0, y: 0 };

			const k_next = tunnelKeyOf(basePath[idx], basePath[idx + 1]);
			const O_next = tunnelOffsets.get(k_next)?.get(lineId) ?? { x: 0, y: 0 };

			const B_in = { x: basePath[idx].x + O_prev.x, y: basePath[idx].y + O_prev.y };
			const B_out = { x: basePath[idx].x + O_next.x, y: basePath[idx].y + O_next.y };
			const A = { x: basePath[idx - 1].x + O_prev.x, y: basePath[idx - 1].y + O_prev.y };
			const D = { x: basePath[idx + 1].x + O_next.x, y: basePath[idx + 1].y + O_next.y };

			const cr = cornerRadii?.[basePath[idx].token] ?? 0;

			const v1x = B_in.x - A.x;
			const v1y = B_in.y - A.y;
			const v2x = D.x - B_out.x;
			const v2y = D.y - B_out.y;
			const isCollinear = Math.abs(v1x * v2y - v1y * v2x) < 1e-3 && v1x * v2x + v1y * v2y > 0;

			if (cr > 0 && !isCollinear) {
				const Q = intersectLines(A, B_in, B_out, D) ?? B_in;
				const dx1 = Q.x - A.x;
				const dy1 = Q.y - A.y;
				const dx2 = D.x - Q.x;
				const dy2 = D.y - Q.y;
				const len1 = Math.hypot(dx1, dy1);
				const len2 = Math.hypot(dx2, dy2);
				if (len1 >= 0.1 && len2 >= 0.1) {
					const u1x = dx1 / len1;
					const u1y = dy1 / len1;
					const u2x = dx2 / len2;
					const u2y = dy2 / len2;

					let fullLen1 = len1;
					let pIdx = idx - 1;
					while (pIdx > 0 && !(cornerRadii?.[basePath[pIdx].token] ?? 0)) {
						const pk = tunnelKeyOf(basePath[pIdx - 1], basePath[pIdx]);
						const po = tunnelOffsets.get(pk)?.get(lineId) ?? { x: 0, y: 0 };
						if (Math.hypot(po.x - O_prev.x, po.y - O_prev.y) > 0.1) break;
						const sdx = basePath[pIdx].x - basePath[pIdx - 1].x;
						const sdy = basePath[pIdx].y - basePath[pIdx - 1].y;
						const slen = Math.hypot(sdx, sdy);
						if (slen < 0.1) break;
						const cross = (sdx * u1y - sdy * u1x) / slen;
						const dot = (sdx * u1x + sdy * u1y) / slen;
						if (Math.abs(cross) > 1e-3 || dot <= 0) break;
						fullLen1 += slen;
						pIdx--;
					}

					let fullLen2 = len2;
					let nIdx = idx + 1;
					while (nIdx < basePath.length - 1 && !(cornerRadii?.[basePath[nIdx].token] ?? 0)) {
						const nk = tunnelKeyOf(basePath[nIdx], basePath[nIdx + 1]);
						const no = tunnelOffsets.get(nk)?.get(lineId) ?? { x: 0, y: 0 };
						if (Math.hypot(no.x - O_next.x, no.y - O_next.y) > 0.1) break;
						const sdx = basePath[nIdx + 1].x - basePath[nIdx].x;
						const sdy = basePath[nIdx + 1].y - basePath[nIdx].y;
						const slen = Math.hypot(sdx, sdy);
						if (slen < 0.1) break;
						const cross = (sdx * u2y - sdy * u2x) / slen;
						const dot = (sdx * u2x + sdy * u2y) / slen;
						if (Math.abs(cross) > 1e-3 || dot <= 0) break;
						fullLen2 += slen;
						nIdx++;
					}

					const effCr = concentricCornerRadius(cr, A, B_in, B_out, D, O_prev, O_next);
					const tDesired = cornerTangentLength(effCr, u1x, u1y, u2x, u2y);
					const r = Math.min(tDesired, fullLen1, fullLen2);
					const p1 = { x: Q.x - u1x * r, y: Q.y - u1y * r };
					const p2 = { x: Q.x + u2x * r, y: Q.y + u2y * r };
					const bezier: QuadraticBezier = { p1, q: Q, p2 };
					curves.push(bezier);
					linePoints.push(evalBezier(bezier, 0.5));
					lineHalfWidths.push(halfW);
				} else {
					linePoints.push(Q);
					lineHalfWidths.push(halfW);
				}
			} else {
				const mid = {
					x: (B_in.x + B_out.x) / 2,
					y: (B_in.y + B_out.y) / 2
				};
				if (isCollinear) {
					linePoints.push(mid);
					lineHalfWidths.push(halfW);
					const len = Math.hypot(v1x, v1y);
					if (len > 0.1) straights.push({ origin: mid, nx: -v1y / len, ny: v1x / len });
				} else {
					const prevShared = (incidentTunnelCounts.get(k_prev) ?? 0) >= 2;
					const nextShared = (incidentTunnelCounts.get(k_next) ?? 0) >= 2;
					if (prevShared && !nextShared) {
						linePoints.push(B_in);
					} else if (!prevShared && nextShared) {
						linePoints.push(B_out);
					} else {
						linePoints.push(intersectLines(A, B_in, B_out, D) ?? mid);
					}
					lineHalfWidths.push(halfW);
				}
			}
		}
	}

	if (linePoints.length === 0) {
		return makeCircle(pos, effBaseRadius);
	}

	if (linePoints.length === 1) {
		return makeCircle(linePoints[0], effBaseRadius);
	}

	const hasSharedIncidentSegment = [...incidentTunnelCounts.values()].some((count) => count >= 2);

	if (
		!hasSharedIncidentSegment &&
		(straights.length >= 2 || (curves.length > 0 && straights.length > 0))
	) {
		const intersections: Point[] = [];
		for (let i = 0; i < straights.length; i++) {
			for (let j = i + 1; j < straights.length; j++) {
				const hit = intersectStraightLines(straights[i], straights[j]);
				if (hit && Math.hypot(hit.x - pos.x, hit.y - pos.y) < 80) intersections.push(hit);
			}
		}
		for (const curve of curves) {
			for (const straight of straights) {
				const hit = intersectBezierWithLine(curve, straight);
				if (hit && Math.hypot(hit.x - pos.x, hit.y - pos.y) < 80) intersections.push(hit);
			}
		}
		if (intersections.length > 0) {
			const cx = intersections.reduce((sum, p) => sum + p.x, 0) / intersections.length;
			const cy = intersections.reduce((sum, p) => sum + p.y, 0) / intersections.length;
			let maxSpread = 0;
			for (const p of intersections) {
				const d = Math.hypot(p.x - cx, p.y - cy);
				if (d > maxSpread) maxSpread = d;
			}
			if (maxSpread + maxHalfW <= effBaseRadius + 1) {
				return makeCircle({ x: cx, y: cy }, effBaseRadius);
			}
			return makeConnector(intersections, effBaseRadius);
		}
	}

	let pA = linePoints[0];
	let pB = linePoints[0];
	let maxDistSq = 0;

	for (let i = 0; i < linePoints.length; i++) {
		for (let j = i + 1; j < linePoints.length; j++) {
			const dSq =
				(linePoints[i].x - linePoints[j].x) ** 2 + (linePoints[i].y - linePoints[j].y) ** 2;
			if (dSq > maxDistSq) {
				maxDistSq = dSq;
				pA = linePoints[i];
				pB = linePoints[j];
			}
		}
	}

	const center: Point = {
		x: (pA.x + pB.x) / 2,
		y: (pA.y + pB.y) / 2
	};

	let maxReachFromCenter = 0;
	for (let i = 0; i < linePoints.length; i++) {
		const p = linePoints[i];
		const reach = Math.hypot(p.x - center.x, p.y - center.y) + lineHalfWidths[i];
		if (reach > maxReachFromCenter) maxReachFromCenter = reach;
	}

	if (!hasSharedIncidentSegment && maxReachFromCenter <= effBaseRadius + 1) {
		return makeCircle(center, effBaseRadius);
	}

	const maxDist = Math.sqrt(maxDistSq);
	if (maxDist < 2) {
		return makeCircle(center, effBaseRadius);
	}

	if (!hasSharedIncidentSegment && maxDist > effBaseRadius * 2) {
		return makeConnector(linePoints, effBaseRadius);
	}

	let radius = effBaseRadius;
	for (let i = 0; i < linePoints.length; i++) {
		const p = linePoints[i];
		const d = distToSegment(p.x, p.y, pA.x, pA.y, pB.x, pB.y);
		if (d + lineHalfWidths[i] > radius) {
			radius = Math.max(radius, Math.ceil(d + lineHalfWidths[i] + 1));
		}
	}

	const path = buildPillPath(pA, pB, radius);

	return {
		isPill: true,
		x: center.x,
		y: center.y,
		r: radius,
		minX: Math.min(pA.x, pB.x) - radius,
		maxX: Math.max(pA.x, pB.x) + radius,
		minY: Math.min(pA.y, pB.y) - radius,
		maxY: Math.max(pA.y, pB.y) + radius,
		pA,
		pB,
		path
	};
}

const ANCHOR_UNIT: Record<string, Point> = {
	N: { x: 0, y: -1 },
	NE: { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
	E: { x: 1, y: 0 },
	SE: { x: Math.SQRT1_2, y: Math.SQRT1_2 },
	S: { x: 0, y: 1 },
	SW: { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
	W: { x: -1, y: 0 },
	NW: { x: -Math.SQRT1_2, y: -Math.SQRT1_2 }
};

export function stationLabelOrigin(
	pill: StationPill,
	anchor: string,
	baseRadius: number = POINT_RADIUS
): Point {
	if (!ANCHOR_UNIT[anchor]) return { x: pill.x, y: pill.y };

	let x = pill.x;
	let y = pill.y;

	if (anchor.includes('E')) {
		x = pill.maxX - baseRadius;
	} else if (anchor.includes('W')) {
		x = pill.minX + baseRadius;
	}

	if (anchor.includes('N')) {
		y = pill.minY + baseRadius;
	} else if (anchor.includes('S')) {
		y = pill.maxY - baseRadius;
	}

	return { x, y };
}
