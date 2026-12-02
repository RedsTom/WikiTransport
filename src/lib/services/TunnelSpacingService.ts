import { db } from './Database';
import { createScopedKeySettingService } from './ScopedKeySettingService';

export const TunnelSpacingService = createScopedKeySettingService(
	db.tunnelSpacings,
	'tunnelKey',
	'spacing'
);
