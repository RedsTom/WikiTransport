import { SNAP_SIZE } from '$lib/constants/schematic';

export type Point = { x: number; y: number };

export function screenToSvg(e: MouseEvent, svg: SVGSVGElement): Point {
	const pt = svg.createSVGPoint();
	pt.x = e.clientX;
	pt.y = e.clientY;
	const svgP = pt.matrixTransform(svg.getScreenCTM()?.inverse());
	return {
		x: Math.round(svgP.x / SNAP_SIZE) * SNAP_SIZE,
		y: Math.round(svgP.y / SNAP_SIZE) * SNAP_SIZE
	};
}

export function screenToSvgRaw(e: MouseEvent, svg: SVGSVGElement): Point {
	const pt = svg.createSVGPoint();
	pt.x = e.clientX;
	pt.y = e.clientY;
	const svgP = pt.matrixTransform(svg.getScreenCTM()?.inverse());
	return { x: svgP.x, y: svgP.y };
}

export function distToSegment(
	px: number,
	py: number,
	ax: number,
	ay: number,
	bx: number,
	by: number
): number {
	const dx = bx - ax,
		dy = by - ay;
	const lenSq = dx * dx + dy * dy;
	if (lenSq === 0) return Math.hypot(px - ax, py - ay);
	let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
	t = Math.max(0, Math.min(1, t));
	return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function closestPointOnSegment(
	px: number,
	py: number,
	ax: number,
	ay: number,
	bx: number,
	by: number
): Point {
	const dx = bx - ax,
		dy = by - ay;
	const lenSq = dx * dx + dy * dy;
	if (lenSq === 0) return { x: ax, y: ay };
	let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
	t = Math.max(0, Math.min(1, t));
	return { x: ax + t * dx, y: ay + t * dy };
}

export function snapToGrid(value: number, gridSize: number = SNAP_SIZE): number {
	return Math.round(value / gridSize) * gridSize;
}

export function routeOctilinear(p1: Point, p2: Point): Point[] {
	const isP1Min = p1.x < p2.x || (p1.x === p2.x && p1.y < p2.y);
	const P_min = isP1Min ? p1 : p2;
	const P_max = isP1Min ? p2 : p1;

	const dx = P_max.x - P_min.x;
	const dy = P_max.y - P_min.y;
	const ady = Math.abs(dy);
	const minD = Math.min(dx, ady);

	const points = [P_min];
	if (minD > 0 && dx !== ady) {
		points.push({ x: P_min.x + minD, y: P_min.y + Math.sign(dy) * minD });
	}
	points.push(P_max);

	return isP1Min ? points : points.reverse();
}

export function intersectLines(A: Point, B: Point, C: Point, D: Point): Point | null {
	const a1 = B.y - A.y,
		b1 = A.x - B.x,
		c1 = a1 * A.x + b1 * A.y;
	const a2 = D.y - C.y,
		b2 = C.x - D.x,
		c2 = a2 * C.x + b2 * C.y;
	const det = a1 * b2 - a2 * b1;
	if (Math.abs(det) < 1e-4) return null;
	return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
}

export function getLabelLayout(
	anchor: string,
	dx: number,
	dy: number,
	sx: number,
	sy: number,
	hasSubtitle: boolean = false,
	labelDir?: string
): { x: number; y: number; subtitleY: number; pivotX: number; pivotY: number } {
	const anchorX =
		(
			{
				N: sx,
				NE: sx + dx,
				E: sx + dx,
				SE: sx + dx,
				S: sx,
				SW: sx - dx,
				W: sx - dx,
				NW: sx - dx
			} as Record<string, number>
		)[anchor] ?? sx + dx;

	const anchorY =
		(
			{
				N: sy - dy,
				NE: sy - dy,
				E: sy,
				SE: sy + dy,
				S: sy + dy,
				SW: sy + dy,
				W: sy,
				NW: sy - dy
			} as Record<string, number>
		)[anchor] ?? sy;

	const isRotated =
		labelDir === 'NE' || labelDir === 'SE' || labelDir === 'SW' || labelDir === 'NW';

	let titleY: number;
	if (isRotated || anchor === 'E' || anchor === 'W') {
		titleY = hasSubtitle ? anchorY - 3 : anchorY + 4;
	} else if (anchor === 'N' || anchor === 'NE' || anchor === 'NW') {
		titleY = hasSubtitle ? anchorY - 16 : anchorY - 3;
	} else {
		titleY = anchorY + 9;
	}

	return {
		x: anchorX,
		y: titleY,
		subtitleY: titleY + 13,
		pivotX: anchorX,
		pivotY: anchorY
	};
}

export function scaleDashPattern(
	pattern: string | undefined,
	strokeWidth: number
): string | undefined {
	if (!pattern) return undefined;
	const w = Math.max(1, strokeWidth);
	const fmt = (n: number) => String(+n.toFixed(2));
	switch (pattern) {
		case '4,4':
			return `${fmt(w * 1.5)},${fmt(w * 2)}`;
		case '8,4':
			return `${fmt(w * 3.5)},${fmt(w * 2)}`;
		case '2,4':
			return `0.01,${fmt(w * 2)}`;
		case '8,4,2,4':
			return `${fmt(w * 3.5)},${fmt(w * 2)},0.01,${fmt(w * 2)}`;
		default:
			return pattern
				.split(',')
				.map((v, idx) => {
					const num = Number(v);
					if (!Number.isFinite(num)) return v;
					const scaled = num * (w / 2);
					return fmt(idx % 2 === 1 ? scaled + w : Math.max(0.01, scaled));
				})
				.join(',');
	}
}

export function partitionLineIdsByVisibility(
	routePoints: import('$lib/types').RoutePoint[],
	stationId: number,
	hiddenLineIds: Set<number>,
	linkedStationIds?: number[]
): { visibleLineIds: number[]; hiddenLineIds: number[] } {
	const visibleSet = new Set<number>();
	const hiddenSet = new Set<number>();

	for (const rp of routePoints) {
		if (rp.stationId !== stationId) continue;
		if (hiddenLineIds.has(rp.lineId)) hiddenSet.add(rp.lineId);
		else visibleSet.add(rp.lineId);
	}

	if (linkedStationIds && linkedStationIds.length > 1) {
		const linkedSet = new Set(linkedStationIds);
		for (const rp of routePoints) {
			if (rp.stationId === stationId || !linkedSet.has(rp.stationId)) continue;
			if (hiddenLineIds.has(rp.lineId) && !visibleSet.has(rp.lineId)) {
				hiddenSet.add(rp.lineId);
			}
		}
	}

	return { visibleLineIds: [...visibleSet], hiddenLineIds: [...hiddenSet] };
}
