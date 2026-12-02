import { db } from './Database';
import { createScopedKeySettingService } from './ScopedKeySettingService';

export const TunnelOrderService = createScopedKeySettingService(
	db.tunnelOrders,
	'tunnelKey',
	'lineIds'
);
