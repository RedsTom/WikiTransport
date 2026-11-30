---
id: segments
title: Segments & Corners
order: 6
updated: 2026-11-29
---

## What are Segments?

When **two or more lines share the same segment** between two stations, they form a shared segment. Instead of drawing them on top of each other, WikiTransport offsets them so each line is visible side by side.

Shared segments are detected automatically — you don't need to create them manually.

## Adjusting Line Order in a Shared Segment

When lines share a segment, you can control which line appears on top:

1. Open <guide-btn icon="linear_scale">Segments</guide-btn> in the left bar
2. Click on a shared segment in the list
3. In the right panel, drag the lines to reorder them

The top line in the list is drawn on the outside (furthest from the center), and the bottom line is drawn on the inside.

## Line Spacing in a Shared Segment

You can customize the gap between lines on any shared segment:

1. Select a shared segment (with the **Segments** panel open)
2. In the right panel, adjust the **Line spacing** numeric field (drag horizontally or type a value) to increase or decrease the distance between parallel lines
3. Click <guide-btn icon="undo">Reset</guide-btn> next to the field to restore the default spacing

When a station sits on a shared segment or near a rounded corner where lines fan out, the station marker automatically widens into a pill shape to cover all serving lines.

## Single Segments

A segment used by only one line appears under **Single segments** in the Segments panel. Click it to see its endpoints and jump to that spot on the canvas.

## Corner Rounding

When a line changes direction at a station, it creates a corner. You can adjust how rounded these corners are:

1. Hover over a junction point — a circle indicator appears
2. Click to select it
3. In the right panel (Corners section), use the slider to adjust the **corner radius**

Smaller values = sharper corners. Larger values = rounder curves.

Reset a corner to its default radius with <guide-btn icon="restore">Reset to default</guide-btn>.

## Selecting Segments

Segments can only be selected when the **Segments** panel is open in the left bar:

- With the panel closed, clicking a segment behaves like a normal click — it selects the line or station underneath.
- With the panel open, clicking a shared segment selects it and opens its properties in the right panel.

When a segment is selected, it highlights on the canvas so you can see exactly which path it covers.
