import AuthService from './auth';

import { BASE_URL } from '@/constants/config';
import { statusMessage } from '@/utils/friendlyError';

export const AdHelper = {
    /**
     * Check if user can watch an ad
     */
    async canWatchAd() {
        try {
            const token = await AuthService.getValidAccessToken();

            if (!token) {
                await AuthService.logout();
                throw new Error("Session expired. Please login again.");
            }

            const response = await fetch(`${BASE_URL}/api/ads/check-limit/`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });

            if (!response.ok) {
                throw new Error(statusMessage(response.status));
            }

            return await response.json();
        } catch (error) {
            console.error("Ad check error:", error);
            throw error;
        }
    },

    /**
     * Record ad watch completion
     */
    async recordAdWatch(duration = 60) {
        try {
            const token = await AuthService.getValidAccessToken();

            if (!token) {
                await AuthService.logout();
                throw new Error("Session expired. Please login again.");
            }

            const response = await fetch(`${BASE_URL}/api/ads/record-watch/`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ad_duration: duration,
                    is_completed: true,
                }),
            });

            if (!response.ok) {
                throw new Error(statusMessage(response.status));
            }

            return await response.json();
        } catch (error) {
            console.error('Record ad error:', error);
            throw error;
        }
    },

    /**
     * Get complete dashboard stats
     */
    async getDashboardStats() {
        try {
            const token = await AuthService.getValidAccessToken();

            if (!token) {
                await AuthService.logout();
                throw new Error("Session expired. Please login again.");
            }

            const response = await fetch(`${BASE_URL}/api/dashboard/stats/`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error(statusMessage(response.status));
            }

            return await response.json();
        } catch (error) {
            console.error('Dashboard stats error:', error);
            throw error;
        }
    },

    /**
     * Get recent winners
     */
    async getRecentWinners() {
        try {
            const token = await AuthService.getValidAccessToken();

            if (!token) {
                await AuthService.logout();
                throw new Error("Session expired. Please login again.");
            }

            const response = await fetch(`${BASE_URL}/api/winners/recent/`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error(statusMessage(response.status));
            }

            return await response.json();
        } catch (error) {
            console.error('Recent winners error:', error);
            throw error;
        }
    },
};

export default AdHelper;