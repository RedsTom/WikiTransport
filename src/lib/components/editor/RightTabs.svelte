<script lang="ts">
	import { editorState } from '$lib/store/editor.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { Tooltip, IconButton } from '$lib/components/ui';
	import { findStationInterchangeGroups } from '$lib/utils/interchange-links';

	function toggle(tab: 'general' | 'type' | 'line' | 'station' | 'interchange' | 'segment') {
		if (tab === 'type' && !editorState.selectedTransitTypeId) return;
		if (tab === 'line' && !editorState.selectedLineId) return;
		if (tab === 'station' && !editorState.selectedStationId && !editorState.selectedAnchorId)
			return;
		if (tab === 'interchange') {
			if (editorState.selectedInterchangeGroupId == null) {
				const stGroup = stationInterchangeGroup;
				if (!stGroup?.id) return;
				editorState.selectedInterchangeGroupId = stGroup.id;
			}
		}
		if (tab === 'segment' && !hasSegment) return;
		editorState.rightTab = editorState.rightTab === tab ? null : tab;
	}

	let stationInterchangeGroup = $derived(
		editorState.selectedStationId != null
			? (findStationInterchangeGroups(
					editorState.interchangeGroups,
					editorState.selectedStationId
				)[0] ?? null)
			: null
	);

	let hasType = $derived(!!editorState.selectedTransitTypeId);
	let hasLine = $derived(!!editorState.selectedLineId);
	let hasStation = $derived(!!editorState.selectedStationId || !!editorState.selectedAnchorId);
	let hasInterchange = $derived(
		!!editorState.selectedInterchangeGroup || !!stationInterchangeGroup
	);
	let hasSegment = $derived(!!editorState.selectedTunnel || !!editorState.selectedCorner);
</script>

<aside
	class="flex w-12 shrink-0 flex-col items-center gap-2 border-l border-outline/20 bg-surface pt-2"
>
	<Tooltip text={m.general()}>
		<IconButton
			onclick={() => toggle('general')}
			class={editorState.rightTab === 'general'
				? '!bg-secondary-container !text-on-secondary-container'
				: ''}
		>
			<span class="material-symbols-outlined">settings</span>
		</IconButton>
	</Tooltip>
	<Tooltip text={m.type_heading()}>
		<IconButton
			disabled={!hasType}
			onclick={() => toggle('type')}
			class={editorState.rightTab === 'type'
				? '!bg-secondary-container !text-on-secondary-container'
				: ''}
		>
			<span class="material-symbols-outlined">palette</span>
		</IconButton>
	</Tooltip>
	<Tooltip text={m.line()}>
		<IconButton
			disabled={!hasLine}
			onclick={() => toggle('line')}
			class={editorState.rightTab === 'line'
				? '!bg-secondary-container !text-on-secondary-container'
				: ''}
		>
			<span class="material-symbols-outlined">route</span>
		</IconButton>
	</Tooltip>
	<Tooltip text={m.station()}>
		<IconButton
			disabled={!hasStation}
			onclick={() => toggle('station')}
			class={editorState.rightTab === 'station'
				? '!bg-secondary-container !text-on-secondary-container'
				: ''}
		>
			<span class="material-symbols-outlined">location_on</span>
		</IconButton>
	</Tooltip>
	<Tooltip text={m.interchange_group()}>
		<IconButton
			disabled={!hasInterchange}
			onclick={() => toggle('interchange')}
			class={editorState.rightTab === 'interchange'
				? '!bg-secondary-container !text-on-secondary-container'
				: ''}
		>
			<span class="material-symbols-outlined">hub</span>
		</IconButton>
	</Tooltip>
	<Tooltip text={m.tunnels()}>
		<IconButton
			disabled={!hasSegment}
			onclick={() => toggle('segment')}
			class={editorState.rightTab === 'segment'
				? '!bg-secondary-container !text-on-secondary-container'
				: ''}
		>
			<span class="material-symbols-outlined">linear_scale</span>
		</IconButton>
	</Tooltip>
</aside>
