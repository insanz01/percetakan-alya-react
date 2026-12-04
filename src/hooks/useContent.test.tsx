import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('../lib/settingService', () => ({ settingService: { getPublicSettings: vi.fn() } }));

// Modul useContent punya cache level-modul: impor ulang segar di setiap tes.
async function muat() {
    vi.resetModules();
    const { settingService } = await import('../lib/settingService');
    const { useContent } = await import('./useContent');
    const { contentDefaults } = await import('../lib/content');
    return { useContent, contentDefaults, get: settingService.getPublicSettings as unknown as ReturnType<typeof vi.fn> };
}

beforeEach(() => vi.clearAllMocks());

describe('useContent', () => {
    it('awalnya default, lalu diganti konten dari API', async () => {
        const { useContent, contentDefaults, get } = await muat();
        get.mockResolvedValue({ success: true, message: '', data: { content_contact: { phone: '0811' } } });
        const { result } = renderHook(() => useContent());
        expect(result.current).toEqual(contentDefaults);
        await waitFor(() => expect(result.current.contact.phone).toBe('0811'));
        expect(result.current.contact.email).toBe(contentDefaults.contact.email);
    });

    it('API gagal: tetap default', async () => {
        const { useContent, contentDefaults, get } = await muat();
        get.mockRejectedValue(new Error('down'));
        const { result } = renderHook(() => useContent());
        await waitFor(() => expect(get).toHaveBeenCalled());
        await new Promise((r) => setTimeout(r, 0));
        expect(result.current).toEqual(contentDefaults);
    });

    it('success=false memakai default', async () => {
        const { useContent, contentDefaults, get } = await muat();
        get.mockResolvedValue({ success: false, message: 'x', data: { content_contact: { phone: 'x' } } });
        const { result } = renderHook(() => useContent());
        await new Promise((r) => setTimeout(r, 0));
        expect(result.current).toEqual(contentDefaults);
    });

    it('request dibagi & di-cache: dua hook + hook ketiga setelahnya hanya 1 request', async () => {
        const { useContent, get } = await muat();
        get.mockResolvedValue({ success: true, message: '', data: { content_footer: { instagram: 'ig' } } });
        const a = renderHook(() => useContent());
        const b = renderHook(() => useContent());
        await waitFor(() => expect(a.result.current.footer.instagram).toBe('ig'));
        await waitFor(() => expect(b.result.current.footer.instagram).toBe('ig'));
        const c = renderHook(() => useContent());
        expect(c.result.current.footer.instagram).toBe('ig'); // langsung dari cache
        expect(get).toHaveBeenCalledTimes(1);
    });
});
