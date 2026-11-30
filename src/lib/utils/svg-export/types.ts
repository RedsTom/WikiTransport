import type {
	Project,
	Line,
	Station,
	RoutePoint,
	AnchorPoint,
	TransitType,
	ViewStation,
	InterchangeGroup
} from '$lib/types';

export interface ExportData {
	project: Project;
	lines: Line[];
	stations: Station[];
	routePoints: RoutePoint[];
	anchorPoints: AnchorPoint[];
	transitTypes: TransitType[];
	viewStations: ViewStation[];
	hiddenLineIds: number[];
	hiddenStationIds: number[];
	tunnelOrder?: Record<string, number[]>;
	tunnelSpacings?: Record<string, number>;
	cornerRadii?: Record<string, number>;
	interchangeGroups?: InterchangeGroup[];
	linkedInterchangeGroups?: InterchangeGroup[];
}

export interface ExportOptions {
	showLegend: boolean;
}
