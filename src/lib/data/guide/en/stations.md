---
id: stations
title: Working with Stations
order: 2
updated: 2026-11-29
---

## Adding a Station

**Method 1 — Toolbar:** Click <guide-btn icon="add_location">Add station</guide-btn> in the bottom toolbar (or press `S`). The cursor becomes a crosshair. Click anywhere on the canvas to place the station, then enter its name in the dialog.

**Method 2 — Right-click:** Right-click on empty canvas space and choose <guide-btn icon="add_location">Add station</guide-btn>. The station will be placed where you clicked.

## Selecting a Station

Simply click a station to select it. A selected station has a **thick black outline**. The right panel will show its properties.

## Moving a Station

Click and drag a station to move it. The connecting lines follow automatically.

## Multi-Selecting Stations

You can work with multiple stations at once:

- **Ctrl+click** or **Shift+click** a station to add it to (or remove it from) the selection
- **Shift+drag** on empty canvas draws a **selection rectangle** — everything inside gets selected
- Once multiple stations are selected, **drag any one of them** to move all selected stations together (snapping to half-grid steps). Editing label direction, positioning, distances, axis alignment (X/Y), or badge settings in the right panel updates all selected stations at once.
- Press `Delete` to remove all selected stations at once

## Station Properties

Select a station to edit its properties in the right panel:

- **Name** and **subtitle** — the station's label text
- **Position** (X, Y) — fine-tune the location numerically
- **Label direction** — choose where the name appears: N, NE, E, SE, S, SW, W, or NW
- **Label distance** — how far from the station point the label sits (Dx, Dy)
- **Subtitle alignment** — left, center, or right aligned under the main name

All label settings can also be adjusted per view (see the Views section).

## Interchange Badges

When working in a **view**, lines that are hidden for that view can still appear as **interchange badges** on stations they serve. This is useful for showing "you can transfer here" without cluttering the map.

To set this up:

1. Switch to a non-global view
2. Select a station that is served by a hidden line
3. In the right panel, under **Interchange display**, choose:
   - **Relative to station** — badges positioned relative to the station point
   - **Next to text** — badges aligned next to the station name
   - **Stack with text** — badges stacked with the station name
4. Adjust **Interchange position** to place badges in one of 8 directions
5. Toggle individual lines on/off in the serving lines list

## Interchange Connections (Grouping Stations)

You can group two or more nearby stations into an **Interchange** so their markers open into each other with a seamless border (both in the editor and in SVG export):

**Method 1 — Stations tab (left panel):** Open <guide-btn icon="location_on">Stations</guide-btn> and click **+** next to **Interchanges**, or click an existing interchange to edit it.

**Method 2 — Station right panel:** Select a station, open the **Interchange** card, and pick another station from **Add station to group**.

**Method 3 — Multi-select:** Select two or more stations with **Ctrl+click**, **Shift+click**, or **Shift+drag**, then click <guide-btn icon="link">Group as interchange</guide-btn> in the bottom toolbar or right-click one of them.

### Interchange Options (Right Panel)

Click a connector on the canvas or open the <guide-btn icon="hub">Interchange</guide-btn> tab on the right to customize it:

- **Connector style** — choose **Tapered** (a narrower white bridge opening into each circle) or **Pill** (a full-width continuous capsule)
- **Stations & labels** — toggle the eye icon next to each station to hide duplicate station names inside the interchange
- **Nested interchanges** — nest one interchange inside another (for example, a pill-style metro interchange connected via a tapered bridge to a nearby tram stop)

Interchanges can be customized per view and are preserved in `.wtp` exports.

## Deleting a Station

Select a station and press `Delete` or `Backspace`, or right-click the station and choose <guide-btn icon="delete">Delete station</guide-btn>. You can also use the **Delete** button in the station properties panel.
