import { POINT_RADIUS, LINE_WIDTH } from '$lib/constants/schematic';
import { intersectLines, distToSegment, type Point } from './geometry';
import { tunnelKeyOf } from './tunnel-identity';
import type { PathVertex } from '$lib/types';
import type { Tunnel } from './schematic-paths';

export interface StationPill {
	isPill: boolean;
	x: number;
	y: number;
	r: number;
	path?: string;
}

export function computeStationPill(
	stationId: number,
	pos: Point,
	servingLineIds: number[],
	basePaths: Map<number, PathVertex[]>,
	tunnels: Map<string, Tunnel>,
	tunnelOffsets: Map<string, Map<number, Point>>,
	cornerRadii?: Record<string, number>
): StationPill {
	if (servingLineIds.length === 0) {
		return { isPill: false, x: pos.x, y: pos.y, r: POINT_RADIUS };
	}

	const points: Point[] = [{ x: pos.x, y: pos.y }];

	for (const lineId of servingLineIds) {
		const basePath = basePaths.get(lineId);
		if (!basePath || basePath.length < 2) continue;

		const idx = basePath.findIndex((v) => v.kind === 'station' && v.stationId === stationId);
		if (idx === -1) continue;

		if (idx === 0) {
			const k = tunnelKeyOf(basePath[0], basePath[1]);
			const O = tunnelOffsets.get(k)?.get(lineId) ?? { x: 0, y: 0 };
			points.push({ x: basePath[0].x + O.x, y: basePath[0].y + O.y });
		} else if (idx === basePath.length - 1) {
			const k = tunnelKeyOf(basePath[idx - 1], basePath[idx]);
			const O = tunnelOffsets.get(k)?.get(lineId) ?? { x: 0, y: 0 };
			points.push({ x: basePath[idx].x + O.x, y: basePath[idx].y + O.y });
		} else {
			const k_prev = tunnelKeyOf(basePath[idx - 1], basePath[idx]);
			const O_prev = tunnelOffsets.get(k_prev)?.get(lineId) ?? { x: 0, y: 0 };

			const k_next = tunnelKeyOf(basePath[idx], basePath[idx + 1]);
			const O_next = tunnelOffsets.get(k_next)?.get(lineId) ?? { x: 0, y: 0 };

			const B_in = { x: basePath[idx].x + O_prev.x, y: basePath[idx].y + O_prev.y };
			const B_out = { x: basePath[idx].x + O_next.x, y: basePath[idx].y + O_next.y };

			const cr = cornerRadii?.[basePath[idx].token] ?? 0;

			if (cr > 0) {
				const A = { x: basePath[idx - 1].x + O_prev.x, y: basePath[idx - 1].y + O_prev.y };
				const C = B_out;
				const D = { x: basePath[idx + 1].x + O_next.x, y: basePath[idx + 1].y + O_next.y };
				const Q = intersectLines(A, B_in, C, D) ?? B_in;

				const dx1 = Q.x - A.x;
				const dy1 = Q.y - A.y;
				const dx2 = D.x - Q.x;
				const dy2 = D.y - Q.y;
				const len1 = Math.hypot(dx1, dy1);
				const len2 = Math.hypot(dx2, dy2);
				if (len1 >= 0.1 && len2 >= 0.1) {
					const r = Math.min(cr, len1 * 0.5, len2 * 0.5);
					const p1x = Q.x - (dx1 / len1) * r;
					const p1y = Q.y - (dy1 / len1) * r;
					const p2x = Q.x + (dx2 / len2) * r;
					const p2y = Q.y + (dy2 / len2) * r;
					points.push({
						x: (p1x + 2 * Q.x + p2x) / 4,
						y: (p1y + 2 * Q.y + p2y) / 4
					});
				} else {
					points.push(Q);
				}
			} else {
				points.push({
					x: (B_in.x + B_out.x) / 2,
					y: (B_in.y + B_out.y) / 2
				});
			}
		}
	}

	let pA = points[0];
	let pB = points[0];
	let maxDistSq = 0;

	for (let i = 0; i < points.length; i++) {
		for (let j = i + 1; j < points.length; j++) {
			const dSq = (points[i].x - points[j].x) ** 2 + (points[i].y - points[j].y) ** 2;
			if (dSq > maxDistSq) {
				maxDistSq = dSq;
				pA = points[i];
				pB = points[j];
			}
		}
	}

	const maxDist = Math.sqrt(maxDistSq);
	if (maxDist < 2) {
		return { isPill: false, x: pos.x, y: pos.y, r: POINT_RADIUS };
	}

	const dx = pB.x - pA.x;
	const dy = pB.y - pA.y;
	const nx = -dy / maxDist;
	const ny = dx / maxDist;

	let radius = POINT_RADIUS;
	for (const p of points) {
		const d = distToSegment(p.x, p.y, pA.x, pA.y, pB.x, pB.y);
		if (d + LINE_WIDTH / 2 > radius) {
			radius = Math.max(radius, Math.ceil(d + LINE_WIDTH / 2 + 1));
		}
	}

	const ax = pA.x + nx * radius;
	const ay = pA.y + ny * radius;
	const bx = pB.x + nx * radius;
	const by = pB.y + ny * radius;
	const cx = pB.x - nx * radius;
	const cy = pB.y - ny * radius;
	const dx_ = pA.x - nx * radius;
	const dy_ = pA.y - ny * radius;

	const path = `M ${ax.toFixed(2)} ${ay.toFixed(2)} L ${bx.toFixed(2)} ${by.toFixed(2)} A ${radius} ${radius} 0 0 1 ${cx.toFixed(2)} ${cy.toFixed(2)} L ${dx_.toFixed(2)} ${dy_.toFixed(2)} A ${radius} ${radius} 0 0 1 ${ax.toFixed(2)} ${ay.toFixed(2)} Z`;

	return {
		isPill: true,
		x: (pA.x + pB.x) / 2,
		y: (pA.y + pB.y) / 2,
		r: radius,
		path
	};
}
