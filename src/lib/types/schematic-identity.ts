export type VertexKind = 'station' | 'anchor' | 'bend';

export interface PathVertex {
	x: number;
	y: number;
	token: string;
	kind: VertexKind;
	stationId?: number;
}

export interface TunnelInfo {
	key: string;
	lineIds: number[];
	u: PathVertex;
	v: PathVertex;
}

export interface CornerPointInfo {
	key: string;
	x: number;
	y: number;
	kind: VertexKind;
	stationId: number | null;
	lineId: number;
}

export interface SegmentRef {
	kind: 'tunnel' | 'corner';
	key: string;
}
