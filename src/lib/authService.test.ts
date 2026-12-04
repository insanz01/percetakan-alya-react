import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('./api')>();
    return { ...actual, api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import { api } from './api';
import { authService, addressService } from './authService';

const m = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>;
const ok = (token?: string) => ({ success: true, message: '', data: { user: { id: 'u' }, token } });

beforeEach(() => Object.values(m).forEach((f) => f.mockReset()));

describe.each([
    ['login', '/auth/login'],
    ['register', '/auth/register'],
    ['adminLogin', '/auth/admin/login'],
] as const)('authService.%s', (nama, endpoint) => {
    it(`memanggil POST ${endpoint} dan menyimpan token`, async () => {
        m.post.mockResolvedValue(ok('tok-1'));
        const payload = { email: 'a@b.c', password: 'x', nama: 'n', password_confirmation: 'x' };
        const res = await authService[nama](payload);
        expect(m.post).toHaveBeenCalledWith(endpoint, payload);
        expect(localStorage.getItem('auth_token')).toBe('tok-1');
        expect(res.success).toBe(true);
    });

    it('tidak menyimpan token bila success=false', async () => {
        m.post.mockResolvedValue({ success: false, message: 'x', data: { token: 'jangan' } });
        await authService[nama]({ email: 'a', password: 'b', nama: 'n', password_confirmation: 'b' });
        expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('tidak menyimpan token bila token kosong', async () => {
        m.post.mockResolvedValue(ok(''));
        await authService[nama]({ email: 'a', password: 'b', nama: 'n', password_confirmation: 'b' });
        expect(localStorage.getItem('auth_token')).toBeNull();
    });
});

describe('authService lainnya', () => {
    it('logout memanggil API lalu menghapus token', async () => {
        localStorage.setItem('auth_token', 't');
        m.post.mockResolvedValue({});
        await authService.logout();
        expect(m.post).toHaveBeenCalledWith('/auth/logout');
        expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('logout menghapus token walau API gagal', async () => {
        localStorage.setItem('auth_token', 't');
        m.post.mockRejectedValue(new Error('x'));
        await expect(authService.logout()).rejects.toThrow('x');
        expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('endpoint profil, password, reset', async () => {
        m.get.mockResolvedValue({}); m.put.mockResolvedValue({}); m.post.mockResolvedValue({});
        await authService.getProfile();
        await authService.updateProfile({ nama: 'B' });
        await authService.changePassword({ current_password: 'a', password: 'b', password_confirmation: 'b' });
        await authService.resetPassword({ email: 'e', password: 'p', password_confirmation: 'p' });
        expect(m.get).toHaveBeenCalledWith('/auth/me');
        expect(m.put).toHaveBeenCalledWith('/auth/profile', { nama: 'B' });
        expect(m.put).toHaveBeenCalledWith('/auth/password', { current_password: 'a', password: 'b', password_confirmation: 'b' });
        expect(m.post).toHaveBeenCalledWith('/auth/reset-password', { email: 'e', password: 'p', password_confirmation: 'p' });
    });

    it('isAuthenticated bergantung pada keberadaan token', () => {
        expect(authService.isAuthenticated()).toBe(false);
        localStorage.setItem('auth_token', 't');
        expect(authService.isAuthenticated()).toBe(true);
    });

    it('isSuperAdmin: peran super_admin atau role "Super Admin"', () => {
        expect(authService.isSuperAdmin()).toBe(false);
        localStorage.setItem('adminUser', JSON.stringify({ peran: 'super_admin' }));
        expect(authService.isSuperAdmin()).toBe(true);
        localStorage.setItem('adminUser', JSON.stringify({ role: 'Super Admin' }));
        expect(authService.isSuperAdmin()).toBe(true);
        localStorage.setItem('adminUser', JSON.stringify({ peran: 'admin' }));
        expect(authService.isSuperAdmin()).toBe(false);
    });

    it('isSuperAdmin aman terhadap JSON rusak', () => {
        localStorage.setItem('adminUser', '{rusak');
        expect(authService.isSuperAdmin()).toBe(false);
    });

    it('isAdminLoggedIn hanya true untuk string "true"', () => {
        expect(authService.isAdminLoggedIn()).toBe(false);
        localStorage.setItem('adminLoggedIn', 'yes');
        expect(authService.isAdminLoggedIn()).toBe(false);
        localStorage.setItem('adminLoggedIn', 'true');
        expect(authService.isAdminLoggedIn()).toBe(true);
    });

    it('adminLogout membersihkan flag admin, data admin, dan token', () => {
        localStorage.setItem('adminLoggedIn', 'true');
        localStorage.setItem('adminUser', '{}');
        localStorage.setItem('auth_token', 't');
        localStorage.setItem('lain', 'tetap');
        authService.adminLogout();
        expect(localStorage.getItem('adminLoggedIn')).toBeNull();
        expect(localStorage.getItem('adminUser')).toBeNull();
        expect(localStorage.getItem('auth_token')).toBeNull();
        expect(localStorage.getItem('lain')).toBe('tetap');
    });
});

describe('addressService', () => {
    it('memanggil endpoint alamat yang benar', async () => {
        m.get.mockResolvedValue({}); m.post.mockResolvedValue({}); m.put.mockResolvedValue({}); m.delete.mockResolvedValue({});
        await addressService.getAddresses();
        await addressService.createAddress({ nama: 'Rumah' } as never);
        await addressService.updateAddress('a1', { nama: 'Kantor' } as never);
        await addressService.deleteAddress('a1');
        expect(m.get).toHaveBeenCalledWith('/addresses');
        expect(m.post).toHaveBeenCalledWith('/addresses', { nama: 'Rumah' });
        expect(m.put).toHaveBeenCalledWith('/addresses/a1', { nama: 'Kantor' });
        expect(m.delete).toHaveBeenCalledWith('/addresses/a1');
    });
});
