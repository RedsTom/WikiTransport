import type { Point } from './geometry';
import { cornerTangentLength, type OffsetTransition } from './schematic-offsets';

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
