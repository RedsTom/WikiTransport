import { LINE_SPACING } from '$lib/constants/schematic';
import type { PathVertex, SegmentRef, VertexKind } from '$lib/types';
import { distToSegment } from './geometry';

const KIND_PRIORITY: Record<VertexKind, number> = {
	station: 0,
	anchor: 1,
	bend: 2
};

export function stationToken(stationId: number): string {
	return `s${stationId}`;
}

export function anchorToken(anchorId: number): string {
	return `a${anchorId}`;
}

export function bendToken(sourceA: string, sourceB: string): string {
	const [first, second] = sourceA <= sourceB ? [sourceA, sourceB] : [sourceB, sourceA];
	return `b-${first}-${second}`;
}

export function coordKey(x: number, y: number): string {
	return `${Math.round(x)},${Math.round(y)}`;
}

function kindOf(token: string): VertexKind {
	if (token.charCodeAt(0) === 115) return 'station';
	if (token.charCodeAt(0) === 97) return 'anchor';
	return 'bend';
}

export function canonicalToken(candidates: Iterable<string>): string {
	let best = '';
	let bestKind: VertexKind = 'bend';
	let bestId = 0;
	for (const token of candidates) {
		const kind = kindOf(token);
		const id = kind === 'bend' ? 0 : Number(token.slice(1)) || 0;
		if (
			best === '' ||
			KIND_PRIORITY[kind] < KIND_PRIORITY[bestKind] ||
			(KIND_PRIORITY[kind] === KIND_PRIORITY[bestKind] &&
				(id < bestId || (id === bestId && token < best)))
		) {
			best = token;
			bestKind = kind;
			bestId = id;
		}
	}
	return best;
}

export function tunnelKeyOf(u: PathVertex, v: PathVertex): string {
	return u.token <= v.token ? `${u.token};${v.token}` : `${v.token};${u.token}`;
}

export function cornerKeyOf(v: PathVertex): string {
	return v.token;
}

function remapToken(
	token: string,
	stationMap: Map<number, number>,
	anchorMap: Map<number, number>
): string {
	const code = token.charCodeAt(0);
	if (code === 115) {
		const mapped = stationMap.get(Number(token.slice(1)));
		return mapped != null ? `s${mapped}` : token;
	}
	if (code === 97) {
		const mapped = anchorMap.get(Number(token.slice(1)));
		return mapped != null ? `a${mapped}` : token;
	}
	if (code === 98 && token.charCodeAt(1) === 45) {
		const inner = token.slice(2);
		const sep = inner.indexOf('-');
		if (sep > 0) {
			const a = remapToken(inner.slice(0, sep), stationMap, anchorMap);
			const b = remapToken(inner.slice(sep + 1), stationMap, anchorMap);
			return bendToken(a, b);
		}
	}
	return token;
}

export function remapSegmentKey(
	key: string,
	stationMap: Map<number, number>,
	anchorMap: Map<number, number>
): string {
	const sep = key.indexOf(';');
	if (sep < 0) return remapToken(key, stationMap, anchorMap);
	const a = remapToken(key.slice(0, sep), stationMap, anchorMap);
	const b = remapToken(key.slice(sep + 1), stationMap, anchorMap);
	return a <= b ? `${a};${b}` : `${b};${a}`;
}

export function tunnelBandWidth(lineCount: number, spacing: number = LINE_SPACING): number {
	return Math.max(lineCount * spacing + 16, 24);
}

export function hitTestSegment(
	pos: { x: number; y: number },
	tunnels: Iterable<{
		key: string;
		u: { x: number; y: number };
		v: { x: number; y: number };
		lines: Set<number>;
	}>,
	corners: Iterable<{ key: string; x: number; y: number }>,
	tunnelSpacings?: Record<string, number>
): SegmentRef | null {
	for (const corner of corners) {
		if (Math.hypot(pos.x - corner.x, pos.y - corner.y) <= 14) {
			return { kind: 'corner', key: corner.key };
		}
	}
	let best: SegmentRef | null = null;
	let bestDist = Infinity;
	for (const tunnel of tunnels) {
		const dist = distToSegment(pos.x, pos.y, tunnel.u.x, tunnel.u.y, tunnel.v.x, tunnel.v.y);
		const limit = tunnelBandWidth(tunnel.lines.size, tunnelSpacings?.[tunnel.key]) / 2;
		if (dist <= limit && dist < bestDist) {
			best = { kind: 'tunnel', key: tunnel.key };
			bestDist = dist;
		}
	}
	return best;
}

export function isCornerVertex(prev: PathVertex, curr: PathVertex, next: PathVertex): boolean {
	if (curr.kind === 'bend') return true;
	const dx1 = curr.x - prev.x;
	const dy1 = curr.y - prev.y;
	const dx2 = next.x - curr.x;
	const dy2 = next.y - curr.y;
	if (dx1 === 0 && dy1 === 0) return true;
	if (dx2 === 0 && dy2 === 0) return true;
	const sameDir =
		(dy1 === 0 && dy2 === 0 && Math.sign(dx1) === Math.sign(dx2)) ||
		(dx1 === 0 && dx2 === 0 && Math.sign(dy1) === Math.sign(dy2)) ||
		(Math.abs(dx1) === Math.abs(dy1) &&
			Math.abs(dx2) === Math.abs(dy2) &&
			Math.sign(dx1) === Math.sign(dx2) &&
			Math.sign(dy1) === Math.sign(dy2));
	return !sameDir;
}
