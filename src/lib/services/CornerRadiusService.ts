import { db } from './Database';
import { createScopedKeySettingService } from './ScopedKeySettingService';

export const CornerRadiusService = createScopedKeySettingService(
	db.cornerRadii,
	'cornerKey',
	'radius'
);
