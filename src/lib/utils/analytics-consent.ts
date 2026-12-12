export type AnalyticsConsent = 'granted' | 'denied';

export const CONSENT_STORAGE_KEY = 'wikitransport_analytics_consent';

export function getStoredConsent(): AnalyticsConsent | null {
	if (typeof window === 'undefined') return null;
	try {
		const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
		if (value === 'granted' || value === 'denied') return value;
		return null;
	} catch {
		return null;
	}
}

export function setAnalyticsConsent(choice: AnalyticsConsent): void {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
	} catch {
		void 0;
	}
	if (typeof window.gtag === 'function') {
		window.gtag('consent', 'update', {
			analytics_storage: choice,
			ad_storage: 'denied',
			ad_user_data: 'denied',
			ad_personalization: 'denied'
		});
	}
}
