import type { PathVertex, VertexKind } from '$lib/types';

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
