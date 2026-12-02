import { DIR_CFG, POINT_RADIUS } from '$lib/constants/schematic';
import type { InterchangeBadgeDirection, InterchangeBadgeMode, Station } from '$lib/types';
import { getLabelLayout } from './geometry';
import { stationLabelOrigin, type StationPill } from './station-pill';
import { getBadgeLayout, type BadgeLayout } from './svg-export/badge-layout';
import { measureText } from './textMeasure';

export interface StationLabelPlacement {
	hasSubtitle: boolean;
	titleFontSize: number;
	subFontSize: number;
	titleX: number;
	subX: number;
	y: number;
	subtitleY: number;
	transform: string | undefined;
	badgeLayout: BadgeLayout;
}

export function computeStationLabelPlacement(params: {
	station: Station;
	pill: StationPill;
	labelDir: string;
	labelAnchor: string;
	subAlign: string | undefined;
	anchorDx: number;
	anchorDy: number;
	badgeMode: InterchangeBadgeMode;
	badgeDirection: InterchangeBadgeDirection;
	badgeCount: number;
	originRadius?: number;
	fallbackCharFactor?: boolean;
}): StationLabelPlacement {
	const {
		station,
		pill,
		labelDir,
		labelAnchor,
		subAlign,
		anchorDx,
		anchorDy,
		badgeMode,
		badgeDirection,
		badgeCount,
		originRadius = POINT_RADIUS,
		fallbackCharFactor = false
	} = params;

	const dCfg = DIR_CFG[labelDir] ?? DIR_CFG.E;
	const hasSubtitle = Boolean(station.subtitle);
	const labelOrigin = stationLabelOrigin(pill, labelAnchor, originRadius);
	const badgeOrigin = stationLabelOrigin(pill, badgeDirection, originRadius);
	const layout = getLabelLayout(
		labelAnchor,
		anchorDx,
		anchorDy,
		labelOrigin.x,
		labelOrigin.y,
		hasSubtitle,
		labelDir
	);

	const titleFontSize = hasSubtitle ? 11 : 12;
	const subFontSize = 9;
	const measuredTitle = measureText(station.name, titleFontSize, true);
	const titleW =
		measuredTitle || (fallbackCharFactor ? station.name.length * titleFontSize * 0.58 : 0);
	const measuredSub = hasSubtitle ? measureText(station.subtitle!, subFontSize) : 0;
	const subW = hasSubtitle
		? measuredSub || (fallbackCharFactor ? station.subtitle!.length * subFontSize * 0.58 : 0)
		: 0;

	const badgeLayout = getBadgeLayout(
		badgeMode,
		badgeDirection,
		badgeOrigin.x,
		badgeOrigin.y,
		labelDir,
		layout,
		badgeCount,
		Math.max(titleW, subW),
		dCfg.anchor,
		hasSubtitle
	);

	const centeringOffset = badgeCount > 0 ? badgeLayout.centeringOffset : 0;
	const rawTitleX =
		dCfg.anchor === 'end'
			? layout.x - titleW
			: dCfg.anchor === 'middle'
				? layout.x - titleW / 2
				: layout.x;
	const rawSubX =
		subAlign === 'left'
			? rawTitleX
			: subAlign === 'center'
				? rawTitleX + (titleW - subW) / 2
				: subAlign === 'right'
					? rawTitleX + titleW - subW
					: dCfg.anchor === 'end'
						? layout.x - subW
						: dCfg.anchor === 'middle'
							? layout.x - subW / 2
							: layout.x;

	const transform = dCfg.rotation
		? `rotate(${dCfg.rotation}, ${layout.pivotX}, ${layout.pivotY})`
		: undefined;

	return {
		hasSubtitle,
		titleFontSize,
		subFontSize,
		titleX: rawTitleX + centeringOffset,
		subX: rawSubX + centeringOffset,
		y: layout.y,
		subtitleY: layout.subtitleY,
		transform,
		badgeLayout
	};
}
