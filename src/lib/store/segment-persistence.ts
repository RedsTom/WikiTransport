import { TunnelOrderService } from '../services/TunnelOrderService';
import { TunnelSpacingService } from '../services/TunnelSpacingService';
import { CornerRadiusService } from '../services/CornerRadiusService';

export async function resolveScopedEntries<T extends { id?: number; updatedAt?: number }>(params: {
	projectId: number | undefined;
	isGlobalView: boolean;
	activeViewId: number | null;
	getForView: (projectId: number, viewId: number) => Promise<T[]>;
	getGlobal: (projectId: number) => Promise<T[]>;
	deleteByIds: (ids: number[]) => Promise<void>;
	keyOf: (entry: T) => string;
	validKeys: Set<string> | undefined;
}): Promise<Map<string, T>> {
	const best = new Map<string, T>();
	if (!params.projectId) return best;
	const viewId = params.isGlobalView ? undefined : (params.activeViewId ?? undefined);
	if (!params.isGlobalView && viewId == null) return best;

	let entries =
		viewId != null
			? await params.getForView(params.projectId, viewId)
			: await params.getGlobal(params.projectId);

	if (params.validKeys) {
		const orphanIds = entries
			.filter((e) => !params.validKeys!.has(params.keyOf(e)))
			.map((e) => e.id)
			.filter((id): id is number => id != null);
		if (orphanIds.length > 0) await params.deleteByIds(orphanIds);
		entries = entries.filter((e) => params.validKeys!.has(params.keyOf(e)));
	}

	for (const e of entries) {
		const k = params.keyOf(e);
		const prev = best.get(k);
		if (!prev || (e.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) best.set(k, e);
	}
	return best;
}

export class DebouncedSegmentWriter {
	private pending = new Map<string, { projectId: number; viewId?: number; value?: number }>();
	private timer: ReturnType<typeof setTimeout> | null = null;

	constructor(
		private readonly writeFn: (
			projectId: number,
			key: string,
			value: number,
			viewId?: number
		) => Promise<void>,
		private readonly removeFn: (projectId: number, key: string, viewId?: number) => Promise<void>
	) {}

	schedule(projectId: number, key: string, value: number | undefined, viewId?: number): void {
		this.pending.set(key, { projectId, viewId, value });
		if (!this.timer) {
			this.timer = setTimeout(() => void this.flush(), 300);
		}
	}

	async flush(): Promise<void> {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
		if (this.pending.size === 0) return;
		const entries = [...this.pending.entries()];
		this.pending.clear();
		for (const [key, e] of entries) {
			if (e.value !== undefined) {
				await this.writeFn(e.projectId, key, e.value, e.viewId);
			} else {
				await this.removeFn(e.projectId, key, e.viewId);
			}
		}
	}

	clear(): void {
		this.pending.clear();
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
	}
}

export async function loadResolvedTunnelOrders(params: {
	projectId: number | undefined;
	isGlobalView: boolean;
	activeViewId: number | null;
	validKeys: Set<string> | undefined;
	hasLine: (id: number) => boolean;
}): Promise<Record<string, number[]>> {
	const best = await resolveScopedEntries({
		...params,
		getForView: (p, v) => TunnelOrderService.getForView(p, v),
		getGlobal: (p) => TunnelOrderService.getGlobal(p),
		deleteByIds: (ids) => TunnelOrderService.deleteByIds(ids),
		keyOf: (e) => e.tunnelKey
	});
	const out: Record<string, number[]> = {};
	for (const [key, e] of best) out[key] = e.lineIds.filter(params.hasLine);
	return out;
}

export async function loadResolvedTunnelSpacings(params: {
	projectId: number | undefined;
	isGlobalView: boolean;
	activeViewId: number | null;
	validKeys: Set<string> | undefined;
}): Promise<Record<string, number>> {
	const best = await resolveScopedEntries({
		...params,
		getForView: (p, v) => TunnelSpacingService.getForView(p, v),
		getGlobal: (p) => TunnelSpacingService.getGlobal(p),
		deleteByIds: (ids) => TunnelSpacingService.deleteByIds(ids),
		keyOf: (e) => e.tunnelKey
	});
	const out: Record<string, number> = {};
	for (const [key, e] of best) out[key] = e.spacing;
	return out;
}

export async function loadResolvedCornerRadii(params: {
	projectId: number | undefined;
	isGlobalView: boolean;
	activeViewId: number | null;
	validKeys: Set<string> | undefined;
}): Promise<Record<string, number>> {
	const best = await resolveScopedEntries({
		...params,
		getForView: (p, v) => CornerRadiusService.getForView(p, v),
		getGlobal: (p) => CornerRadiusService.getGlobal(p),
		deleteByIds: (ids) => CornerRadiusService.deleteByIds(ids),
		keyOf: (e) => e.cornerKey
	});
	const out: Record<string, number> = {};
	for (const [key, e] of best) out[key] = e.radius;
	return out;
}
