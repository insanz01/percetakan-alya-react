/**
 * settingService.ts - Service pengaturan situs (tabel setting di backend).
 * Dipakai antara lain oleh CMS konten (lihat content.ts & hooks/useContent.ts).
 */
import { api, ApiResponse } from './api';

// Setting types
/** Satu pengaturan: key (nama), value (nilai), type (tipe data), group (kelompok, opsional). */
export interface Setting {
    key: string;
    value: string | boolean | number | Record<string, unknown>;
    type: string;
    group?: string;
}

/** Peta pengaturan sederhana: key -> value. */
export interface SettingsMap {
    [key: string]: string | boolean | number | Record<string, unknown>;
}

/** Pengaturan dikelompokkan: group -> key -> { value, type }. */
export interface GroupedSettings {
    [group: string]: {
        [key: string]: {
            value: string | boolean | number | Record<string, unknown>;
            type: string;
        };
    };
}

// Settings Service
export const settingService = {
    /**
     * Mengambil pengaturan publik (boleh diakses tanpa login).
     * Endpoint: GET /settings/public
     * @returns ApiResponse berisi SettingsMap.
     */
    async getPublicSettings(): Promise<ApiResponse<SettingsMap>> {
        return api.get<ApiResponse<SettingsMap>>('/settings/public');
    },

    // ==================== ADMIN ====================

    /**
     * Mengambil semua pengaturan, dikelompokkan (Admin).
     * Endpoint: GET /admin/settings
     * @returns ApiResponse berisi GroupedSettings.
     */
    async getAllSettings(): Promise<ApiResponse<GroupedSettings>> {
        return api.get<ApiResponse<GroupedSettings>>('/admin/settings');
    },

    /**
     * Mengambil pengaturan dalam satu grup (Admin).
     * Endpoint: GET /admin/settings/group/{group}
     * @param group nama grup, mis. 'content'.
     * @returns ApiResponse berisi SettingsMap.
     */
    async getSettingsByGroup(group: string): Promise<ApiResponse<SettingsMap>> {
        return api.get<ApiResponse<SettingsMap>>(`/admin/settings/group/${group}`);
    },

    /**
     * Mengambil satu pengaturan (Admin).
     * Endpoint: GET /admin/settings/{key}
     * @param key nama pengaturan.
     * @returns ApiResponse berisi Setting.
     */
    async getSetting(key: string): Promise<ApiResponse<Setting>> {
        return api.get<ApiResponse<Setting>>(`/admin/settings/${key}`);
    },

    /**
     * Mengubah banyak pengaturan sekaligus (Admin).
     * Endpoint: PUT /admin/settings
     * Alur: ubah nama field key/value menjadi kunci/nilai (sesuai validasi backend) -> kirim.
     * @param settings daftar { key, value }.
     * @returns ApiResponse berisi daftar key yang diperbarui dan jumlahnya.
     */
    async updateSettings(settings: { key: string; value: unknown }[]): Promise<ApiResponse<{ updated: string[]; count: number }>> {
        // Backend (Lumen) memvalidasi field `kunci`/`nilai`, bukan `key`/`value`.
        return api.put<ApiResponse<{ updated: string[]; count: number }>>('/admin/settings', {
            settings: settings.map(s => ({ kunci: s.key, nilai: s.value })),
        });
    },

    /**
     * Mengubah satu pengaturan (Admin).
     * Endpoint: PUT /admin/settings/{key} (body: { nilai })
     * @param key nama pengaturan.
     * @param value nilai baru.
     * @returns ApiResponse berisi Setting terbaru.
     */
    async updateSetting(key: string, value: unknown): Promise<ApiResponse<Setting>> {
        return api.put<ApiResponse<Setting>>(`/admin/settings/${key}`, { nilai: value });
    },
};

export default settingService;
