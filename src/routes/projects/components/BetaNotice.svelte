<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { Button, Icon } from '$lib/components/ui';
	import * as Card from '$lib/components/ui/card';

	let {
		reportBugUrl = 'https://github.com/RedsTom/WikiTransport/issues/new/choose'
	}: {
		reportBugUrl?: string;
	} = $props();
</script>

<Card.Root class="mb-6 bg-muted/40 py-0 shadow-none">
	<Card.Content class="flex-row items-center gap-3 px-4 py-3 text-muted-foreground">
		<Icon name="info" class="size-4 shrink-0 text-primary" />
		<p class="flex-1 text-sm">
			{m.beta_notice()}
		</p>
		<Button variant="tonal" href={reportBugUrl} target="_blank" rel="noreferrer" class="shrink-0">
			<Icon name="bug_report" class="size-4" />
			{m.report_bug()}
		</Button>
	</Card.Content>
</Card.Root>
