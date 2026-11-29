export {
	screenToSvg,
	screenToSvgRaw,
	distToSegment,
	closestPointOnSegment,
	snapToGrid,
	routeOctilinear,
	intersectLines,
	getLabelLayout,
	partitionLineIdsByVisibility,
	scaleDashPattern
} from './geometry';
export type { Point } from './geometry';
export { buildTunnels } from './schematic-paths';
export type { Tunnel } from './schematic-paths';
export { computeLineOffsets, getOffsetPath, createPathFromPoints } from './schematic-offsets';
export {
	cornerKeyOf,
	coordKey,
	hitTestSegment,
	isCornerVertex,
	tunnelBandWidth,
	tunnelKeyOf
} from './tunnel-identity';
export type { PathVertex, VertexKind } from '$lib/types';
