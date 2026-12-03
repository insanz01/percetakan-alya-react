/**
 * shippingService.ts - Service ongkos kirim (ekspedisi, hitung biaya, daftar provinsi).
 */
import { api, ApiResponse } from './api';

// Shipping method
/** Satu layanan ekspedisi: provider (mis. JNE), service (mis. REG), kode-kodenya, dan estimasi hari. */
export interface ShippingMethod {
    id: string;
    provider: string;
    provider_code: string;
    service: string;
    service_code: string;
    estimated_days: string;
}

// Shipping option with cost
/** Layanan ekspedisi + hasil hitung: cost (biaya), weight_kg (berat tertagih), zone (zona tujuan). */
export interface ShippingOption extends ShippingMethod {
    cost: number;
    weight_kg: number;
    zone: string;
}

// Calculate response
/** Hasil hitung ongkir: daftar opsi, berat (gram & kg), dan tujuan (kota, provinsi, zona). */
export interface ShippingCalculateResponse {
    shipping_options: ShippingOption[];
    weight_grams: number;
    weight_kg: number;
    destination: {
        city: string;
        province: string;
        zone: string;
    };
}

// Calculate request
/** Data hitung ongkir: kota asal (opsional), kota & provinsi tujuan, berat (gram), provider (opsional, untuk memfilter). */
export interface ShippingCalculateRequest {
    origin_city?: string;
    destination_city: string;
    destination_province: string;
    weight: number; // in grams
    provider?: string;
}

// Shipping Service
export const shippingService = {
    /**
     * Mengambil daftar layanan ekspedisi.
     * Endpoint: GET /shipping/methods
     * @returns ApiResponse berisi array ShippingMethod.
     */
    async getMethods(): Promise<ApiResponse<ShippingMethod[]>> {
        return api.get<ApiResponse<ShippingMethod[]>>('/shipping/methods');
    },

    /**
     * Menghitung ongkos kirim berdasarkan tujuan dan berat.
     * Endpoint: POST /shipping/calculate
     * @param data data hitung (lihat ShippingCalculateRequest).
     * @returns ApiResponse berisi ShippingCalculateResponse.
     */
    async calculate(data: ShippingCalculateRequest): Promise<ApiResponse<ShippingCalculateResponse>> {
        return api.post<ApiResponse<ShippingCalculateResponse>>('/shipping/calculate', data);
    },

    /**
     * Mengambil daftar provinsi.
     * Endpoint: GET /shipping/provinces
     * @returns ApiResponse berisi array nama provinsi.
     */
    async getProvinces(): Promise<ApiResponse<string[]>> {
        return api.get<ApiResponse<string[]>>('/shipping/provinces');
    },
};

export default shippingService;
