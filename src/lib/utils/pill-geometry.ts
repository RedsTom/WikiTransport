import type { Point } from './geometry';
import type { StationPill } from './station-pill';

export interface QuadraticBezier {
	p1: Point;
	q: Point;
	p2: Point;
}

export interface StraightLine {
	origin: Point;
	nx: number;
	ny: number;
}

export function evalBezier(b: QuadraticBezier, t: number): Point {
	const u = 1 - t;
	return {
		x: u * u * b.p1.x + 2 * u * t * b.q.x + t * t * b.p2.x,
		y: u * u * b.p1.y + 2 * u * t * b.q.y + t * t * b.p2.y
	};
}

export function intersectStraightLines(s1: StraightLine, s2: StraightLine): Point | null {
	const det = s1.nx * s2.ny - s1.ny * s2.nx;
	if (Math.abs(det) < 1e-3) return null;
	const c1 = s1.nx * s1.origin.x + s1.ny * s1.origin.y;
	const c2 = s2.nx * s2.origin.x + s2.ny * s2.origin.y;
	return {
		x: (c1 * s2.ny - c2 * s1.ny) / det,
		y: (s1.nx * c2 - s2.nx * c1) / det
	};
}

export function intersectBezierWithLine(b: QuadraticBezier, line: StraightLine): Point | null {
	const d0 = (b.p1.x - line.origin.x) * line.nx + (b.p1.y - line.origin.y) * line.ny;
	const d1 = (b.q.x - line.origin.x) * line.nx + (b.q.y - line.origin.y) * line.ny;
	const d2 = (b.p2.x - line.origin.x) * line.nx + (b.p2.y - line.origin.y) * line.ny;

	const a = d0 - 2 * d1 + d2;
	const coeffB = 2 * (d1 - d0);
	const c = d0;

	const roots: number[] = [];
	if (Math.abs(a) < 1e-6) {
		if (Math.abs(coeffB) > 1e-6) {
			const t = -c / coeffB;
			if (t >= 0 && t <= 1) roots.push(t);
		}
	} else {
		const disc = coeffB * coeffB - 4 * a * c;
		if (disc >= 0) {
			const s = Math.sqrt(disc);
			const t1 = (-coeffB + s) / (2 * a);
			const t2 = (-coeffB - s) / (2 * a);
			if (t1 >= 0 && t1 <= 1) roots.push(t1);
			if (t2 >= 0 && t2 <= 1) roots.push(t2);
		}
	}

	if (roots.length === 0) return null;
	let bestT = roots[0];
	let bestDiff = Math.abs(bestT - 0.5);
	for (let i = 1; i < roots.length; i++) {
		const diff = Math.abs(roots[i] - 0.5);
		if (diff < bestDiff) {
			bestDiff = diff;
			bestT = roots[i];
		}
	}
	return evalBezier(b, bestT);
}

export function buildPillPath(pA: Point, pB: Point, radius: number): string {
	const dx = pB.x - pA.x;
	const dy = pB.y - pA.y;
	const dist = Math.hypot(dx, dy);
	if (dist < 0.01) {
		return `M ${(pA.x - radius).toFixed(2)} ${pA.y.toFixed(2)} A ${radius} ${radius} 0 1 0 ${(pA.x + radius).toFixed(2)} ${pA.y.toFixed(2)} A ${radius} ${radius} 0 1 0 ${(pA.x - radius).toFixed(2)} ${pA.y.toFixed(2)} Z`;
	}
	const nx = -dy / dist;
	const ny = dx / dist;
	const ax = pA.x + nx * radius;
	const ay = pA.y + ny * radius;
	const bx = pB.x + nx * radius;
	const by = pB.y + ny * radius;
	const cx = pB.x - nx * radius;
	const cy = pB.y - ny * radius;
	const dx_ = pA.x - nx * radius;
	const dy_ = pA.y - ny * radius;
	return `M ${ax.toFixed(2)} ${ay.toFixed(2)} L ${bx.toFixed(2)} ${by.toFixed(2)} A ${radius} ${radius} 0 0 0 ${cx.toFixed(2)} ${cy.toFixed(2)} L ${dx_.toFixed(2)} ${dy_.toFixed(2)} A ${radius} ${radius} 0 0 0 ${ax.toFixed(2)} ${ay.toFixed(2)} Z`;
}

export function makeCircle(center: Point, r: number): StationPill {
	return {
		isPill: false,
		x: center.x,
		y: center.y,
		r,
		minX: center.x - r,
		maxX: center.x + r,
		minY: center.y - r,
		maxY: center.y + r
	};
}

export function makeConnector(pts: Point[], baseRadius: number): StationPill {
	const nodes: Point[] = [];
	for (const p of pts) {
		if (!nodes.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < 2)) {
			nodes.push(p);
		}
	}
	if (nodes.length < 2) {
		return makeCircle(nodes[0] ?? pts[0], baseRadius);
	}

	const edges: { x1: number; y1: number; x2: number; y2: number }[] = [];
	const inTree = new Set<number>([0]);
	const remaining = new Set<number>();
	for (let i = 1; i < nodes.length; i++) remaining.add(i);

	while (remaining.size > 0) {
		let bestDistSq = Infinity;
		let bestU = -1;
		let bestV = -1;
		for (const u of inTree) {
			for (const v of remaining) {
				const dSq = (nodes[u].x - nodes[v].x) ** 2 + (nodes[u].y - nodes[v].y) ** 2;
				if (dSq < bestDistSq) {
					bestDistSq = dSq;
					bestU = u;
					bestV = v;
				}
			}
		}
		if (bestU !== -1 && bestV !== -1) {
			edges.push({
				x1: nodes[bestU].x,
				y1: nodes[bestU].y,
				x2: nodes[bestV].x,
				y2: nodes[bestV].y
			});
			inTree.add(bestV);
			remaining.delete(bestV);
		} else {
			break;
		}
	}

	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;
	for (const n of nodes) {
		if (n.x - baseRadius < minX) minX = n.x - baseRadius;
		if (n.x + baseRadius > maxX) maxX = n.x + baseRadius;
		if (n.y - baseRadius < minY) minY = n.y - baseRadius;
		if (n.y + baseRadius > maxY) maxY = n.y + baseRadius;
	}

	return {
		isPill: false,
		x: (minX + maxX) / 2,
		y: (minY + maxY) / 2,
		r: baseRadius,
		minX,
		maxX,
		minY,
		maxY,
		connectorNodes: nodes,
		connectorEdges: edges
	};
}
