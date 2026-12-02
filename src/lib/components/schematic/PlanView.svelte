<script lang="ts">
	import { editorState } from '$lib/store/editor.svelte';
	import { EditorService } from '$lib/services/EditorService';
	import { StationService } from '$lib/services/StationService';
	import { AnchorPointService } from '$lib/services/AnchorPointService';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { screenToSvg, screenToSvgRaw, snapToGrid, hitTestSegment } from '$lib/utils/schematic';
	import { useViewport } from '$lib/utils/useViewport.svelte';
	import { useContextMenu } from '$lib/utils/useContextMenu.svelte';
	import {
		resolvePlanClick,
		tunnelSingleLine,
		isClickOnLineStroke,
		placeAnchorAtPoint,
		applyRubberBandSelection,
		createStationOnPlan
	} from './plan-helpers';
	import { handlePlanContextMenu } from './plan-context-menu';
	import SchematicGrid from './SchematicGrid.svelte';
	import SchematicLines from './SchematicLines.svelte';
	import SchematicTunnelHits from './SchematicTunnelHits.svelte';
	import SchematicCornerHits from './SchematicCornerHits.svelte';
	import SchematicStations from './SchematicStations.svelte';
	import SchematicAnchors from './SchematicAnchors.svelte';
	import SchematicSelectionRect from './SchematicSelectionRect.svelte';
	import PlanOverlays from './PlanOverlays.svelte';

	let svgEl = $state<SVGSVGElement | null>(null);
	let viewport = useViewport(() => svgEl);

	let draggedStationId = $state<number | null>(null);
	let draggedAnchorId = $state<number | null>(null);
	let didDragStation = false;
	let dragStartScreenX = 0;
	let dragStartScreenY = 0;
	let dragStartSvgPos = $state({ x: 0, y: 0 });
	let dragStartStationPositions = new SvelteMap<number, { x: number; y: number }>();
	let dragStartAnchorPositions = new SvelteMap<number, { x: number; y: number }>();

	let isRubberBanding = $state(false);
	let rubberBandStart = $state({ x: 0, y: 0 });
	let selectionRect = $state({ x: 0, y: 0, width: 0, height: 0 });

	let ctxMenu = useContextMenu();
	let pendingContextStationId = $state<number | null>(null);

	let stationNameDialogOpen = $state(false);
	let pendingStationName = $state('');
	let pendingCreationSvgX = $state(0);
	let pendingCreationSvgY = $state(0);

	let renderingData = $derived(editorState.renderingData);
	let segmentMode = $derived(editorState.leftTab === 'tunnels');

	onMount(() => {
		requestAnimationFrame(() => viewport.fitContent());
	});

	function selectLine(lineId: number) {
		editorState.selectedLineId = lineId;
		editorState.clearSelection();
		editorState.selectedAnchorId = null;
		editorState.selectedTransitTypeId = null;
		editorState.rightTab = 'line';
	}

	function handleMouseDown(e: MouseEvent) {
		const target = e.target as SVGElement;

		if (editorState.placementMode === 'station') {
			if (!editorState.project?.id) return;
			const pos = screenToSvg(e, e.currentTarget as SVGSVGElement);
			addStationAtPos(pos.x, pos.y);
			return;
		}

		if (editorState.placementMode === 'anchor') {
			const svg = e.currentTarget as SVGSVGElement;
			const pos = screenToSvgRaw(e, svg);
			const lineEl = target.closest('[data-line]');
			const lineId = lineEl ? Number(lineEl.getAttribute('data-line')) : null;
			void placeAnchorAtPoint(editorState, pos.x, pos.y, lineId);
			return;
		}

		const hit = resolvePlanClick(target, renderingData.tunnels);
		if (hit?.kind === 'anchor' || hit?.kind === 'station') return;
		if (hit?.kind === 'interchange') {
			editorState.selectInterchangeGroup(hit.groupId);
			return;
		}
		if (hit?.kind === 'corner') {
			editorState.selectSegment({ kind: 'corner', key: hit.key });
			editorState.rightTab = 'segment';
			return;
		}
		if (hit?.kind === 'tunnel') {
			const single = tunnelSingleLine(hit.tunnel);
			if (single != null && isClickOnLineStroke(e, svgEl!, editorState, hit.tunnel, single)) {
				selectLine(single);
				return;
			}
			editorState.selectSegment({ kind: 'tunnel', key: hit.tunnel.key });
			editorState.rightTab = 'segment';
			return;
		}
		if (hit?.kind === 'line') {
			selectLine(hit.lineId);
			return;
		}

		if (e.shiftKey) {
			const rawPos = screenToSvgRaw(e, svgEl!);
			isRubberBanding = true;
			rubberBandStart = { x: rawPos.x, y: rawPos.y };
			selectionRect = { x: rawPos.x, y: rawPos.y, width: 0, height: 0 };
			return;
		}

		viewport.startPan(e.clientX, e.clientY);
	}

	function recordSelectedDragOrigins(e: MouseEvent) {
		didDragStation = false;
		dragStartScreenX = e.clientX;
		dragStartScreenY = e.clientY;
		const svgPos = screenToSvg(e, svgEl!);
		dragStartSvgPos = { x: svgPos.x, y: svgPos.y };
		dragStartStationPositions = new SvelteMap();
		dragStartAnchorPositions = new SvelteMap();
		for (const sid of editorState.selectedStationIds) {
			const st = editorState.stationMap.get(sid);
			if (st) {
				const pos = editorState.stationPosition(st);
				dragStartStationPositions.set(sid, { x: snapToGrid(pos.x), y: snapToGrid(pos.y) });
			}
		}
		for (const aid of editorState.selectedAnchorIds) {
			const ap = editorState.anchorPoints.find((a) => a.id === aid);
			if (ap) {
				dragStartAnchorPositions.set(aid, {
					x: snapToGrid(ap.schematicX),
					y: snapToGrid(ap.schematicY)
				});
			}
		}
		editorState.selectedTransitTypeId = null;
	}

	function startDragAnchor(e: MouseEvent, id: number) {
		if (editorState.placementMode) return;
		e.stopPropagation();
		if (e.ctrlKey || e.metaKey || e.shiftKey) {
			editorState.toggleAnchorSelection(id);
			return;
		}
		editorState.clearSelection();
		editorState.setAnchorSelection(id);
		draggedAnchorId = id;
		recordSelectedDragOrigins(e);
	}

	function startDragStation(e: MouseEvent, id: number) {
		if (editorState.placementMode) return;
		e.stopPropagation();
		if (e.ctrlKey || e.metaKey || e.shiftKey) {
			editorState.toggleSelection(id);
			editorState.rightTab = 'station';
			return;
		}
		if (!editorState.selectedStationIds.includes(id)) {
			editorState.clearSelection();
			editorState.setSelection(id);
		}
		draggedStationId = id;
		recordSelectedDragOrigins(e);
		editorState.rightTab = 'station';
	}

	function addStationAtPos(svgX: number, svgY: number) {
		if (!editorState.project?.id) return;
		pendingCreationSvgX = svgX;
		pendingCreationSvgY = svgY;
		pendingStationName = '';
		stationNameDialogOpen = true;
	}

	async function handleConfirmStationName() {
		const created = await createStationOnPlan(
			editorState,
			pendingStationName,
			pendingCreationSvgX,
			pendingCreationSvgY
		);
		if (created) stationNameDialogOpen = false;
	}

	function handleContextMenu(e: MouseEvent) {
		handlePlanContextMenu({
			e,
			svgEl: svgEl!,
			state: editorState,
			tunnels: renderingData.tunnels,
			showMenu: (ev, items) => ctxMenu.show(ev, items),
			onSelectLine: selectLine,
			onAddStationAtPos: addStationAtPos,
			onSetContextStationId: (id) => (pendingContextStationId = id)
		});
	}

	function handleMouseMove(e: MouseEvent) {
		const svg = e.currentTarget as SVGSVGElement;
		if (isRubberBanding) {
			const rawPos = screenToSvgRaw(e, svgEl!);
			selectionRect = {
				x: Math.min(rubberBandStart.x, rawPos.x),
				y: Math.min(rubberBandStart.y, rawPos.y),
				width: Math.abs(rawPos.x - rubberBandStart.x),
				height: Math.abs(rawPos.y - rubberBandStart.y)
			};
			return;
		}
		if (draggedStationId !== null || draggedAnchorId !== null) {
			if (!didDragStation) {
				const dx = e.clientX - dragStartScreenX;
				const dy = e.clientY - dragStartScreenY;
				if (dx * dx + dy * dy < 16) return;
				didDragStation = true;
			}
			const pos = screenToSvg(e, svg);
			const deltaX = pos.x - dragStartSvgPos.x;
			const deltaY = pos.y - dragStartSvgPos.y;
			for (const sid of editorState.selectedStationIds) {
				const st = editorState.stationMap.get(sid);
				const orig = dragStartStationPositions.get(sid);
				if (!st || !orig) continue;
				const nextX = snapToGrid(orig.x + deltaX);
				const nextY = snapToGrid(orig.y + deltaY);
				if (editorState.isGlobalView) {
					st.schematicX = nextX;
					st.schematicY = nextY;
				} else if (editorState.activeViewId !== null) {
					EditorService.applyViewStationsInMemory(editorState, editorState.activeViewId, [sid], {
						schematicX: nextX,
						schematicY: nextY
					});
				}
			}
			for (const aid of editorState.selectedAnchorIds) {
				const ap = editorState.anchorPoints.find((a) => a.id === aid);
				const orig = dragStartAnchorPositions.get(aid);
				if (ap && orig) {
					ap.schematicX = snapToGrid(orig.x + deltaX);
					ap.schematicY = snapToGrid(orig.y + deltaY);
				}
			}
		} else {
			viewport.movePan(e.clientX, e.clientY);
			if (segmentMode && !editorState.placementMode) {
				const rawPos = screenToSvgRaw(e, svg);
				const hit = hitTestSegment(
					rawPos,
					renderingData.tunnels.values(),
					editorState.cornerPoints,
					editorState.tunnelSpacings
				);
				const cur = editorState.hovered;
				if (hit?.key !== cur?.key || hit?.kind !== cur?.kind) {
					editorState.setHovered(hit);
				}
			} else if (editorState.hovered !== null) {
				editorState.setHovered(null);
			}
		}
	}

	function handleMouseLeave() {
		void handleMouseUp();
		editorState.setHovered(null);
	}

	async function handleMouseUp() {
		viewport.stopPan();
		if (isRubberBanding) {
			isRubberBanding = false;
			applyRubberBandSelection(editorState, selectionRect);
			selectionRect = { x: 0, y: 0, width: 0, height: 0 };
			return;
		}
		if (draggedStationId !== null || draggedAnchorId !== null) {
			if (didDragStation) {
				for (const sid of editorState.selectedStationIds) {
					const st = editorState.stationMap.get(sid);
					if (st) {
						if (editorState.isGlobalView) {
							await StationService.updateStation(st.id!, {
								schematicX: st.schematicX,
								schematicY: st.schematicY
							});
						} else if (editorState.activeViewId !== null) {
							const pos = editorState.stationPosition(st);
							await EditorService.updateViewStationPosition(editorState, st.id!, pos.x, pos.y);
						}
					}
				}
				for (const aid of editorState.selectedAnchorIds) {
					const ap = editorState.anchorPoints.find((a) => a.id === aid);
					if (ap) {
						await AnchorPointService.update(ap.id!, {
							schematicX: snapToGrid(ap.schematicX),
							schematicY: snapToGrid(ap.schematicY)
						});
					}
				}
			}
			draggedStationId = null;
			draggedAnchorId = null;
		}
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	role="application"
	class="relative h-full w-full overflow-hidden [background:var(--color-surface-variant)]"
	tabindex="-1"
	onkeydown={(e) => {
		if ((e.key === ' ' || e.key === 'Space') && !(e.target as HTMLElement).closest('dialog')) {
			e.preventDefault();
			e.stopPropagation();
			viewport.fitContent();
		}
	}}
	onmousedown={(e) => {
		if (e.target === e.currentTarget || (e.target as HTMLElement).closest('svg')) {
			e.currentTarget.focus();
		}
	}}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<svg
		bind:this={svgEl}
		class="h-full w-full {editorState.placementMode === 'station'
			? 'cursor-crosshair'
			: editorState.placementMode === 'anchor'
				? 'cursor-copy'
				: 'cursor-grab active:cursor-grabbing'}"
		viewBox="{viewport.viewBoxX} {viewport.viewBoxY} {viewport.viewBoxWidth} {viewport.viewBoxHeight}"
		onmousedown={handleMouseDown}
		onmousemove={handleMouseMove}
		onmouseup={handleMouseUp}
		onmouseleave={handleMouseLeave}
		onwheel={viewport.handleWheel}
		oncontextmenu={handleContextMenu}
	>
		<SchematicGrid
			viewBoxX={viewport.viewBoxX}
			viewBoxY={viewport.viewBoxY}
			viewBoxWidth={viewport.viewBoxWidth}
			viewBoxHeight={viewport.viewBoxHeight}
		/>
		<SchematicLines {renderingData} />
		<SchematicTunnelHits tunnels={renderingData.tunnels} interactive={segmentMode} />
		<SchematicCornerHits interactive={segmentMode} />
		{#if isRubberBanding}
			<SchematicSelectionRect
				x={selectionRect.x}
				y={selectionRect.y}
				width={selectionRect.width}
				height={selectionRect.height}
			/>
		{/if}
		<SchematicStations onstartdragstation={startDragStation} />
		<SchematicAnchors onstartdraganchor={startDragAnchor} />
	</svg>

	<PlanOverlays
		isTooFar={viewport.isTooFar}
		ctxMenuOpen={ctxMenu.open}
		ctxMenuX={ctxMenu.x}
		ctxMenuY={ctxMenu.y}
		ctxMenuItems={ctxMenu.items}
		{pendingContextStationId}
		bind:stationNameDialogOpen
		bind:pendingStationName
		onCloseCtxMenu={() => ctxMenu.close()}
		onConfirmStationName={handleConfirmStationName}
	/>
</div>
