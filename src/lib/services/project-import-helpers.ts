import JSZip from 'jszip';
import type { InterchangeStyle } from '../types';

const ZIP_MAGIC = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const WTPC_MAGIC = new Uint8Array([0x57, 0x54, 0x50, 0x43]);
export const MAX_DECOMPRESSED_BYTES = 50 * 1024 * 1024;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_DASH_RE = /^[0-9.,\s]*$/;
const SAFE_ICON_RE = /^[a-z0-9_]{1,40}$/;

export function sanitizeColor(color: unknown, fallback = '#6750A4'): string {
	return typeof color === 'string' && HEX_COLOR_RE.test(color.trim()) ? color.trim() : fallback;
}

export function sanitizeDashPattern(pattern: unknown): string | undefined {
	if (typeof pattern !== 'string' || !pattern) return undefined;
	return SAFE_DASH_RE.test(pattern) ? pattern : undefined;
}

export function sanitizeIcon(icon: unknown): string | undefined {
	if (typeof icon !== 'string' || !icon) return undefined;
	return SAFE_ICON_RE.test(icon) ? icon : undefined;
}

export function finiteOr(val: unknown, fallback: number): number {
	return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export async function readJsonFile<T>(zip: JSZip, name: string, fallback?: T): Promise<T> {
	const entry = zip.file(name);
	if (!entry) {
		if (fallback !== undefined) return fallback;
		throw new Error(`Invalid project file: missing ${name}`);
	}
	const content = await entry.async('string');
	if (content.length > MAX_DECOMPRESSED_BYTES) {
		throw new Error(`Invalid project file: ${name} exceeds size limit`);
	}
	return JSON.parse(content) as T;
}

function magicEquals(a: Uint8Array, b: Uint8Array): boolean {
	return a.length === b.length && a.every((v, i) => v === b[i]);
}

async function gzipDecompress(buffer: ArrayBuffer): Promise<ArrayBuffer> {
	const blob = new Blob([buffer]);
	const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
	const reader = stream.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > MAX_DECOMPRESSED_BYTES) {
			await reader.cancel();
			throw new Error('Invalid project file: decompressed size exceeds limit');
		}
		chunks.push(value);
	}
	const out = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		out.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return out.buffer;
}

export async function loadProjectZip(buffer: ArrayBuffer): Promise<JSZip> {
	if (buffer.byteLength > MAX_DECOMPRESSED_BYTES) {
		throw new Error('Invalid project file: exceeds maximum size');
	}
	const header = new Uint8Array(buffer.slice(0, 4));
	if (magicEquals(header, WTPC_MAGIC)) {
		const decompressed = await gzipDecompress(buffer.slice(4));
		return await JSZip.loadAsync(decompressed);
	}
	if (magicEquals(header, ZIP_MAGIC)) {
		return await JSZip.loadAsync(buffer);
	}
	throw new Error('Invalid project file: unrecognized format');
}

export interface RawProjectJson {
	name?: string;
	city?: string;
	centerLat?: number;
	centerLng?: number;
	zoom?: number;
}

export interface RawTransitTypeJson {
	_exportId: number;
	name: string;
	iconShape: string;
	icon?: string;
}

export interface RawStationJson {
	_exportId: number;
	name: string;
	subtitle?: string;
	geoLat: number;
	geoLng: number;
	schematicX: number;
	schematicY: number;
	labelDirection?: string;
	labelAnchor?: string;
	subtitleAlign?: string;
	anchorDx?: number;
	anchorDy?: number;
	interchangeGroupId?: string;
}

export interface RawLineJson {
	_exportId: number;
	name: string;
	_transitTypeExportId: number;
	color: string;
	zIndex: number;
	strokeWidth?: number;
	dashPattern?: string;
}

export interface RawRoutePointJson {
	_lineExportId: number;
	_stationExportId: number;
	order: number;
	direction: string;
}

export interface RawAnchorPointJson {
	_exportId?: number;
	_lineExportId: number;
	schematicX: number;
	schematicY: number;
	order: number;
	_viewExportId?: number;
}

export interface RawViewJson {
	_exportId: number;
	name: string;
	_hiddenLineExportIds: number[];
	_hiddenStationExportIds: number[];
}

export interface RawViewStationJson {
	_viewExportId: number;
	_stationExportId: number;
	schematicX: number;
	schematicY: number;
	labelDirection?: string;
	labelAnchor?: string;
	subtitleAlign?: string;
	anchorDx?: number;
	anchorDy?: number;
	interchangeBadgeMode?: string;
	interchangeBadgeDirection?: string;
	_hiddenInterchangeLineExportIds?: number[];
	interchangeGroupId?: string;
}

export interface RawInterchangeGroupJson {
	_exportId: number;
	name?: string;
	style?: InterchangeStyle;
	_stationExportIds?: number[];
	_childGroupExportIds?: number[];
	_hiddenLabelStationExportIds?: number[];
	_viewExportId?: number;
}
