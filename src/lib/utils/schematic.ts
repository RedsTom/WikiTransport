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
export { buildTunnels, computeSegmentUniverse } from './schematic-paths';
export type { Tunnel } from './schematic-paths';
export {
	computeLineOffsets,
	cornerTangentLength,
	getOffsetPath,
	createPathFromPoints
} from './schematic-offsets';
export type { OffsetTransition } from './schematic-offsets';
export {
	cornerKeyOf,
	coordKey,
	hitTestSegment,
	isCornerVertex,
	remapSegmentKey,
	tunnelBandWidth,
	tunnelKeyOf
} from './tunnel-identity';
export type { PathVertex, VertexKind } from '$lib/types';
