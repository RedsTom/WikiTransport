import { db } from './Database';
import { LineService } from './LineService';
import type { TransitType } from '../types';

export class TransitTypeService {
	static async getTypes(projectId: number): Promise<TransitType[]> {
		return await db.transitTypes.where({ projectId }).toArray();
	}

	static async createType(
		projectId: number,
		name: string,
		iconShape: TransitType['iconShape'] = 'circle',
		icon?: string
	): Promise<number> {
		const newType: TransitType = {
			projectId,
			name,
			iconShape,
			icon
		};
		return (await db.transitTypes.add(newType)) as number;
	}

	static async updateType(id: number, changes: Partial<TransitType>): Promise<number> {
		return await db.transitTypes.update(id, changes);
	}

	static async deleteType(id: number): Promise<void> {
		await db.transaction(
			'rw',
			[
				db.transitTypes,
				db.lines,
				db.routePoints,
				db.anchorPoints,
				db.views,
				db.viewStations,
				db.tunnelOrders
			],
			async () => {
				const linesUsingIt = await db.lines.where({ transitTypeId: id }).toArray();
				const lineIds = linesUsingIt.map((l) => l.id).filter((lid): lid is number => lid != null);
				if (lineIds.length > 0) {
					await LineService.deleteLines(lineIds);
				}
				await db.transitTypes.delete(id);
			}
		);
	}
}
