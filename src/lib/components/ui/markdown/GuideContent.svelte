<script lang="ts">
	import { Marked } from 'marked';
	import { renderFeatherIconSvg } from '$lib/utils/icons';

	let { content = '' }: { content: string } = $props();

	function isIcon(text: string): boolean {
		return /^[a-z][a-z0-9_]*[a-z0-9]$/.test(text);
	}

	function renderMarkdown(value: string) {
		const md = new Marked({
			gfm: true,
			breaks: false,
			async: false
		});

		md.use({
			renderer: {
				codespan({ text }: { text: string }) {
					if (isIcon(text)) {
						return renderFeatherIconSvg(text, 'size-3.5 align-middle');
					}
					return `<kbd class="inline-flex min-w-[1.5em] items-center justify-center rounded border border-border bg-muted/50 px-1.5 py-[1px] font-mono text-[11px] font-medium text-muted-foreground shadow-xs">${text}</kbd>`;
				}
			}
		});

		return md.parse(value) as string;
	}

	let html = $derived(renderMarkdown(content));

	let processedHtml = $derived(
		html
			.replace(
				/<guide-btn\s+icon="([a-z_]+)"\s*>([\s\S]*?)<\/guide-btn>/g,
				(_match: string, icon: string, label: string) =>
					`<span class="guide-btn">${renderFeatherIconSvg(icon, 'size-3.5')} ${label.trim()}</span>`
			)
			.replace(
				/<strong>([^<]+)<\/strong>\s*\((<svg[\s\S]*?<\/svg>)\)/g,
				(_match: string, label: string, svg: string) =>
					`<span class="guide-btn">${svg} ${label}</span>`
			)
	);
</script>

<div class="guide-content prose prose-sm max-w-none">
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html processedHtml}
</div>

<style>
	:global(.guide-content.prose) {
		--tw-prose-body: var(--muted-foreground);
		--tw-prose-headings: var(--foreground);
		--tw-prose-links: var(--primary);
		--tw-prose-bold: var(--foreground);
		--tw-prose-code: var(--foreground);
		--tw-prose-quotes: var(--muted-foreground);
		--tw-prose-quote-borders: var(--primary);
		--tw-prose-hr: var(--border);
		--tw-prose-th-borders: var(--border);
		--tw-prose-td-borders: var(--border);
		max-width: none;
	}
</style>
