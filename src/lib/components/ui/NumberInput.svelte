<script lang="ts">
	import { Label } from '$lib/components/ui/label';
	import { cn } from '$lib/utils/cn';

	let {
		value = $bindable(0),
		min = undefined as number | undefined,
		max = undefined as number | undefined,
		step = 1,
		label = '',
		class: className = '',
		onchange
	}: {
		value?: number;
		min?: number;
		max?: number;
		step?: number;
		label?: string;
		class?: string;
		onchange?: () => void;
	} = $props();

	let inputEl: HTMLInputElement;
	let isDragging = $state(false);
	let didDrag = $state(false);
	let dragStartX = 0;
	let dragStartValue = 0;

	function clamp(v: number): number {
		if (min !== undefined) v = Math.max(min, v);
		if (max !== undefined) v = Math.min(max, v);
		return v;
	}

	function handleMouseDown(e: MouseEvent) {
		if (e.target !== inputEl) return;
		didDrag = false;
		dragStartX = e.clientX;
		dragStartValue = value;
		window.addEventListener('mousemove', handleMouseMove);
		window.addEventListener('mouseup', handleMouseUp);
	}

	function commit(v: number) {
		value = v;
		onchange?.();
	}

	function handleMouseMove(e: MouseEvent) {
		const delta = e.clientX - dragStartX;
		if (!didDrag && Math.abs(delta) > 3) {
			didDrag = true;
			isDragging = true;
		}
		if (!didDrag) return;
		const increment = Math.round(delta / 2) * step;
		const newValue = clamp(dragStartValue + increment);
		if (newValue !== value) {
			commit(newValue);
		}
	}

	function handleMouseUp() {
		window.removeEventListener('mousemove', handleMouseMove);
		window.removeEventListener('mouseup', handleMouseUp);
		if (!didDrag && inputEl) {
			inputEl.focus();
			inputEl.select();
		}
		isDragging = false;
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		const dir = e.deltaY > 0 ? -step : step;
		commit(clamp(value + dir));
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowUp') {
			e.preventDefault();
			commit(clamp(value + step));
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			commit(clamp(value - step));
		}
	}

	function handleInput(e: Event) {
		const raw = (e.target as HTMLInputElement).value;
		const parsed = Number(raw);
		if (!isNaN(parsed)) {
			commit(clamp(parsed));
		}
	}
</script>

<div class={cn('flex w-full min-w-0 flex-col gap-1.5', className)}>
	{#if label}
		<Label class="text-xs font-medium text-muted-foreground">{label}</Label>
	{/if}
	<input
		bind:this={inputEl}
		type="text"
		inputmode="numeric"
		{value}
		oninput={handleInput}
		onmousedown={handleMouseDown}
		onwheel={handleWheel}
		onkeydown={handleKeydown}
		class={cn(
			'h-9 w-full min-w-0 cursor-ew-resize rounded-md border border-input bg-transparent px-2.5 py-1 text-sm tabular-nums shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
			isDragging && 'border-ring bg-accent ring-3 ring-ring/30'
		)}
	/>
</div>
