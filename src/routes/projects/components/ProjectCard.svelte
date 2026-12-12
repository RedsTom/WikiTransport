<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import * as m from '$lib/paraglide/messages.js';
	import type { Project } from '$lib/types';
	import { Button, IconButton, DropdownMenu, Icon } from '$lib/components/ui';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';

	let {
		project,
		onexport,
		onconfirmdelete
	}: {
		project: Project;
		onexport: (projectId: number, compact: boolean) => void;
		onconfirmdelete: (id: number) => void;
	} = $props();
</script>

<Card.Root class="group relative flex flex-col justify-between transition-shadow hover:shadow-md">
	<Card.Header class="gap-2 pb-2">
		<Card.Title class="truncate text-base font-semibold">{project.name}</Card.Title>
		<div class="flex flex-wrap items-center gap-2">
			{#if project.city}
				<Badge variant="secondary" class="gap-1 font-normal">
					<Icon name="location_city" class="size-3" />
					{project.city}
				</Badge>
			{/if}
			<Card.Description class="text-xs">
				{new Date(project.updatedAt).toLocaleDateString()}
			</Card.Description>
		</div>
	</Card.Header>
	<Card.Footer class="gap-2 pt-0">
		<div class="flex-1">
			<Button
				variant="filled"
				class="w-full"
				onclick={() => goto(resolve(`/project/${project.id}`))}
			>
				{m.open()}
			</Button>
		</div>
		<DropdownMenu
			items={[
				{
					label: m.export_standard(),
					icon: 'download',
					action: () => onexport(project.id!, false)
				},
				{
					label: m.export_compact(),
					icon: 'compress',
					action: () => onexport(project.id!, true)
				}
			]}
		>
			<IconButton>
				<Icon name="download" class="size-4" />
			</IconButton>
		</DropdownMenu>
		<IconButton onclick={() => onconfirmdelete(project.id!)}>
			<Icon name="delete" class="size-4" />
		</IconButton>
	</Card.Footer>
</Card.Root>
