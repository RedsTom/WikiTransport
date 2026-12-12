import featherIconsJson from 'feather-icons/dist/icons.json';

const FEATHER_ICONS = featherIconsJson as Record<string, string>;

const CUSTOM_FEATHER_ICONS: Record<string, string> = {
	directions_bus:
		'<rect x="4" y="4" width="16" height="13" rx="2"/><line x1="4" y1="11" x2="20" y2="11"/><circle cx="7.5" cy="14" r="0.8"/><circle cx="16.5" cy="14" r="0.8"/><line x1="7" y1="17" x2="7" y2="20"/><line x1="17" y1="17" x2="17" y2="20"/>',
	train:
		'<rect x="5" y="3" width="14" height="13" rx="2"/><line x1="5" y1="10" x2="19" y2="10"/><circle cx="8.5" cy="13" r="0.8"/><circle cx="15.5" cy="13" r="0.8"/><line x1="8" y1="16" x2="5" y2="21"/><line x1="16" y1="16" x2="19" y2="21"/><line x1="6.5" y1="19" x2="17.5" y2="19"/>',
	subway:
		'<rect x="5" y="4" width="14" height="12" rx="4"/><line x1="5" y1="10" x2="19" y2="10"/><circle cx="8.5" cy="13" r="0.8"/><circle cx="15.5" cy="13" r="0.8"/><line x1="8" y1="16" x2="6" y2="20"/><line x1="16" y1="16" x2="18" y2="20"/>',
	tram: '<line x1="9" y1="2" x2="15" y2="2"/><line x1="12" y1="2" x2="12" y2="5"/><rect x="5" y="5" width="14" height="12" rx="2"/><line x1="5" y1="11" x2="19" y2="11"/><circle cx="8.5" cy="14" r="0.8"/><circle cx="15.5" cy="14" r="0.8"/><line x1="8" y1="17" x2="6" y2="21"/><line x1="16" y1="17" x2="18" y2="21"/>',
	directions_railway:
		'<rect x="5" y="3" width="14" height="13" rx="2"/><line x1="5" y1="9" x2="19" y2="9"/><line x1="12" y1="3" x2="12" y2="9"/><circle cx="8.5" cy="13" r="0.8"/><circle cx="15.5" cy="13" r="0.8"/><line x1="8" y1="16" x2="5" y2="21"/><line x1="16" y1="16" x2="19" y2="21"/>',
	directions_boat:
		'<path d="M2 20c2 0 3-1 4-1s2 1 4 1 3-1 4-1 2 1 4 1 2-1 4-1"/><path d="M4 17L3 11l9-3 9 3-1 6"/><path d="M12 8V4"/><path d="M9 4h6"/>',
	flight:
		'<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>',
	pedal_bike:
		'<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><polyline points="15 6 18.5 16.5"/><polyline points="5.5 16.5 10 10 16 10"/><line x1="9" y1="7" x2="12" y2="7"/>',
	electric_scooter:
		'<circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 17.5h7.5L14 7h3"/>',
	local_taxi:
		'<path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><path d="M9 7V5h6v2"/><circle cx="7.5" cy="14.5" r="1"/><circle cx="16.5" cy="14.5" r="1"/><line x1="5" y1="17" x2="5" y2="19"/><line x1="19" y1="17" x2="19" y2="19"/>',
	directions_car:
		'<path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="14.5" r="1"/><circle cx="16.5" cy="14.5" r="1"/><line x1="5" y1="17" x2="5" y2="19"/><line x1="19" y1="17" x2="19" y2="19"/>',
	airline_seat_flat:
		'<path d="M2 15h20"/><path d="M2 12v6"/><path d="M22 12v6"/><circle cx="6.5" cy="10" r="1.5"/><path d="M10 12h9a2 2 0 0 1 2 2v1H10v-3z"/>',
	directions_walk:
		'<circle cx="12" cy="4.5" r="1.5"/><path d="M10 21l2-6 3 3v3"/><path d="M12 10l-3 2-2 3"/><path d="M12 10l3 2 2-1"/><line x1="12" y1="6" x2="12" y2="15"/>',
	downhill_skiing:
		'<circle cx="15" cy="5" r="1.5"/><path d="M6 17l12 4"/><path d="M10 14l3-4 3 2 2-1"/><path d="M13 10l-1 4 2 3"/>',
	cable:
		'<line x1="3" y1="7" x2="21" y2="3"/><line x1="12" y1="5" x2="12" y2="9"/><rect x="6" y="9" width="12" height="10" rx="2"/><line x1="6" y1="14" x2="18" y2="14"/>',
	pill: '<rect x="3" y="8" width="18" height="8" rx="4"/>',
	unfold_more: '<polyline points="7 15 12 20 17 15"/><polyline points="7 9 12 4 17 9"/>',
	directions_transit:
		'<rect x="5" y="4" width="14" height="13" rx="3"/><line x1="5" y1="10" x2="19" y2="10"/><circle cx="8.5" cy="13.5" r="0.8"/><circle cx="15.5" cy="13.5" r="0.8"/><line x1="8" y1="17" x2="6" y2="20"/><line x1="16" y1="17" x2="18" y2="20"/>'
};

const MATERIAL_TO_FEATHER: Record<string, string> = {
	add: 'plus',
	add_circle: 'plus-circle',
	add_location: 'map-pin',
	align_horizontal_left: 'align-left',
	align_horizontal_right: 'align-right',
	anchor: 'anchor',
	arrow_back: 'arrow-left',
	arrow_downward: 'arrow-down',
	arrow_forward: 'arrow-right',
	arrow_upward: 'arrow-up',
	article: 'file-text',
	bug_report: 'alert-circle',
	category: 'layers',
	check: 'check',
	chevron_left: 'chevron-left',
	chevron_right: 'chevron-right',
	close: 'x',
	code: 'code',
	colorize: 'droplet',
	compress: 'minimize-2',
	content_copy: 'copy',
	cookie: 'shield',
	delete: 'trash-2',
	download: 'download',
	drag_indicator: 'menu',
	edit: 'edit-2',
	expand_less: 'chevron-up',
	expand_more: 'chevron-down',
	explore: 'compass',
	fit_screen: 'maximize',
	flag: 'flag',
	format_align_center: 'align-center',
	format_align_left: 'align-left',
	format_align_right: 'align-right',
	grid_on: 'grid',
	help: 'help-circle',
	hub: 'git-merge',
	info: 'info',
	language: 'globe',
	linear_scale: 'git-commit',
	link: 'link',
	link_off: 'link-2',
	location_city: 'map-pin',
	location_on: 'map-pin',
	lock: 'lock',
	lock_open: 'unlock',
	map: 'map',
	menu: 'menu',
	new_label: 'plus-square',
	north_east: 'arrow-up-right',
	north_west: 'arrow-up-left',
	offline_pin: 'check-circle',
	open_in_new: 'external-link',
	palette: 'droplet',
	remove: 'minus',
	remove_circle: 'minus-circle',
	route: 'git-branch',
	search: 'search',
	settings: 'settings',
	south_east: 'arrow-down-right',
	south_west: 'arrow-down-left',
	subdirectory_arrow_right: 'corner-down-right',
	trip_origin: 'disc',
	tune: 'sliders',
	undo: 'rotate-ccw',
	upload_file: 'upload',
	vertical_align_bottom: 'arrow-down',
	vertical_align_top: 'arrow-up',
	visibility: 'eye',
	visibility_off: 'eye-off',
	warning: 'alert-triangle',
	zoom_in: 'zoom-in',
	zoom_out: 'zoom-out'
};

export function getFeatherIconBody(name: string): string {
	if (!name) return FEATHER_ICONS['circle'] ?? '';
	if (CUSTOM_FEATHER_ICONS[name]) return CUSTOM_FEATHER_ICONS[name];
	const mapped = MATERIAL_TO_FEATHER[name];
	if (mapped && FEATHER_ICONS[mapped]) return FEATHER_ICONS[mapped];
	if (FEATHER_ICONS[name]) return FEATHER_ICONS[name];
	return FEATHER_ICONS['circle'] ?? '';
}

export function renderFeatherIconSvg(name: string, className = 'size-4'): string {
	const body = getFeatherIconBody(name);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="inline-block shrink-0 ${className}" aria-hidden="true">${body}</svg>`;
}
