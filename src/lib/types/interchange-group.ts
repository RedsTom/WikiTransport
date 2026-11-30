export type InterchangeStyle = 'narrow' | 'pill';

export interface InterchangeGroup {
	id?: number;
	projectId: number;
	viewId?: number;
	name?: string;
	style: InterchangeStyle;
	stationIds: number[];
	childGroupIds: number[];
	hiddenLabelStationIds: number[];
}
