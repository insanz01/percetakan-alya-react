import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../lib', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../lib')>();
    return {
        ...actual,
        authService: {
            login: vi.fn(), register: vi.fn(), logout: vi.fn(),
            getProfile: vi.fn(), isAuthenticated: vi.fn(),
        },
    };
});

import { useCartStore, useUIStore, useAuthStore, useProductConfigStore } from './index';
import { authService, ApiError } from '../lib';
import type { CartItemConfig, Product, User } from '../types';

const produk = (id: string, beratPerPcs = 10) => ({ id, nama: `P${id}`, beratPerPcs }) as unknown as Product;
const config = (jumlah: number): CartItemConfig => ({
    ukuran_id: 'u', bahan_id: 'b', sisi_cetak_id: 's', finishingIds: [], jumlah,
});
const user = { id: 'u1', nama: 'Budi', email: 'b@x.com', peran: 'pelanggan' } as unknown as User;
const auth = authService as unknown as Record<string, ReturnType<typeof vi.fn>>;

const cartInitial = useCartStore.getState();
const uiInitial = useUIStore.getState();
const authInitial = useAuthStore.getState();
const cfgInitial = useProductConfigStore.getState();

beforeEach(() => {
    useCartStore.setState(cartInitial, true);
    useUIStore.setState(uiInitial, true);
    useAuthStore.setState(authInitial, true);
    useProductConfigStore.setState(cfgInitial, true);
    Object.values(auth).forEach((f) => f.mockReset());
    localStorage.clear();
});

describe('useCartStore', () => {
    it('awalnya kosong dengan total 0', () => {
        const s = useCartStore.getState();
        expect(s.items).toEqual([]);
        expect(s.getTotalItems()).toBe(0);
        expect(s.getTotalPrice()).toBe(0);
        expect(s.getTotalWeight()).toBe(0);
    });

    it('addItem menambah item dengan data & id unik berawalan "cart-"', () => {
        const { addItem } = useCartStore.getState();
        addItem(produk('p1'), config(100), 500, 50000);
        addItem(produk('p1'), config(100), 500, 50000);
        const items = useCartStore.getState().items;
        expect(items).toHaveLength(2);
        expect(items[0]).toMatchObject({ produk_id: 'p1', harga_satuan: 500, harga_total: 50000, uploadedFile: undefined });
        expect(items[0].config.jumlah).toBe(100);
        expect(items[0].id).toMatch(/^cart-\d+-[a-z0-9]+$/);
        expect(items[0].id).not.toBe(items[1].id);
        expect(items[0].created_at).toBeInstanceOf(Date);
    });

    it('addItem menyimpan file unggahan', () => {
        useCartStore.getState().addItem(produk('p1'), config(1), 1, 1, { nama: 'a.pdf' } as never);
        expect(useCartStore.getState().items[0].uploadedFile).toEqual({ nama: 'a.pdf' });
    });

    it('removeItem hanya menghapus item dengan id tersebut', () => {
        const s = useCartStore.getState();
        s.addItem(produk('a'), config(1), 1, 1);
        s.addItem(produk('b'), config(1), 1, 1);
        const [a, b] = useCartStore.getState().items;
        useCartStore.getState().removeItem(a.id);
        expect(useCartStore.getState().items.map((i) => i.id)).toEqual([b.id]);
        useCartStore.getState().removeItem('tidak-ada');
        expect(useCartStore.getState().items).toHaveLength(1);
    });

    it('updateItemQuantity menghitung ulang harga_total = harga_satuan x jumlah, item lain tetap', () => {
        const s = useCartStore.getState();
        s.addItem(produk('a'), config(100), 250, 25000);
        s.addItem(produk('b'), config(10), 100, 1000);
        const [a, b] = useCartStore.getState().items;
        useCartStore.getState().updateItemQuantity(a.id, 300);
        const [a2, b2] = useCartStore.getState().items;
        expect(a2.config.jumlah).toBe(300);
        expect(a2.harga_total).toBe(75000);
        expect(a2.harga_satuan).toBe(250);
        expect(b2).toEqual(b);
    });

    it('updateItemFile mengganti dan menghapus file', () => {
        useCartStore.getState().addItem(produk('a'), config(1), 1, 1);
        const id = useCartStore.getState().items[0].id;
        useCartStore.getState().updateItemFile(id, { nama: 'x' } as never);
        expect(useCartStore.getState().items[0].uploadedFile).toEqual({ nama: 'x' });
        useCartStore.getState().updateItemFile(id, undefined);
        expect(useCartStore.getState().items[0].uploadedFile).toBeUndefined();
    });

    it('total item (pcs), harga, dan berat dihitung dari semua baris', () => {
        const s = useCartStore.getState();
        s.addItem(produk('a', 2), config(100), 500, 50000);   // 200 gr
        s.addItem(produk('b', 15), config(20), 1000, 20000);  // 300 gr
        const st = useCartStore.getState();
        expect(st.getTotalItems()).toBe(120);
        expect(st.getTotalPrice()).toBe(70000);
        expect(st.getTotalWeight()).toBe(500);
    });

    it('clearCart mengosongkan keranjang', () => {
        useCartStore.getState().addItem(produk('a'), config(1), 1, 1);
        useCartStore.getState().clearCart();
        expect(useCartStore.getState().items).toEqual([]);
    });

    it('persist: isi keranjang tersimpan di localStorage "printmaster-cart"', () => {
        useCartStore.getState().addItem(produk('a'), config(5), 10, 50);
        const raw = JSON.parse(localStorage.getItem('printmaster-cart') as string);
        expect(raw.state.items).toHaveLength(1);
        expect(raw.state.items[0].harga_total).toBe(50);
    });
});

describe('useUIStore', () => {
    it('setter membuka/menutup flag yang tepat saja', () => {
        const s = useUIStore.getState();
        s.setMobileMenuOpen(true);
        s.setSearchOpen(true);
        s.setCartOpen(true);
        s.setLoginModalOpen(true);
        s.setRegisterModalOpen(true);
        expect(useUIStore.getState()).toMatchObject({
            isMobileMenuOpen: true, isSearchOpen: true, isCartOpen: true, isLoginModalOpen: true, isRegisterModalOpen: true,
        });
        useUIStore.getState().setCartOpen(false);
        expect(useUIStore.getState().isCartOpen).toBe(false);
        expect(useUIStore.getState().isSearchOpen).toBe(true);
    });

    describe('toast', () => {
        beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
        afterEach(() => { vi.useRealTimers(); });

        it('addToast menambah toast; id memuat waktu dan nomor urut', () => {
            useUIStore.getState().addToast({ type: 'success', title: 'OK', message: 'm' });
            const toasts = useUIStore.getState().toasts;
            expect(toasts).toHaveLength(1);
            expect(toasts[0]).toMatchObject({ type: 'success', title: 'OK', message: 'm' });
            expect(toasts[0].id).toMatch(/^toast-1000000-\d+$/);
        });

        it('hilang otomatis setelah 5000 ms (default)', () => {
            useUIStore.getState().addToast({ type: 'info', title: 'x' });
            vi.advanceTimersByTime(4999);
            expect(useUIStore.getState().toasts).toHaveLength(1);
            vi.advanceTimersByTime(1);
            expect(useUIStore.getState().toasts).toHaveLength(0);
        });

        it('menghormati duration kustom', () => {
            useUIStore.getState().addToast({ type: 'info', title: 'x', duration: 1000 });
            vi.advanceTimersByTime(1000);
            expect(useUIStore.getState().toasts).toHaveLength(0);
        });

        it('removeToast menghapus manual', () => {
            useUIStore.getState().addToast({ type: 'error', title: 'x' });
            const id = useUIStore.getState().toasts[0].id;
            useUIStore.getState().removeToast(id);
            expect(useUIStore.getState().toasts).toEqual([]);
        });

        it('dua toast pada milidetik yang sama punya id berbeda', () => {
            useUIStore.getState().addToast({ type: 'info', title: 'A' });
            useUIStore.getState().addToast({ type: 'info', title: 'B' });
            const [a, b] = useUIStore.getState().toasts;
            expect(a.id).not.toBe(b.id);
        });

        it('menutup satu toast tidak menutup toast lain yang dibuat bersamaan', () => {
            useUIStore.getState().addToast({ type: 'info', title: 'A' });
            useUIStore.getState().addToast({ type: 'error', title: 'B' });
            useUIStore.getState().addToast({ type: 'success', title: 'C' });
            const [a] = useUIStore.getState().toasts;

            useUIStore.getState().removeToast(a.id);

            expect(useUIStore.getState().toasts.map((t) => t.title)).toEqual(['B', 'C']);
        });

        it('auto-dismiss satu toast tidak menghapus toast lain yang punya durasi lebih panjang', () => {
            useUIStore.getState().addToast({ type: 'info', title: 'Pendek', duration: 1000 });
            useUIStore.getState().addToast({ type: 'info', title: 'Panjang', duration: 5000 });

            vi.advanceTimersByTime(1000);

            expect(useUIStore.getState().toasts.map((t) => t.title)).toEqual(['Panjang']);
        });
    });
});

describe('useAuthStore', () => {
    it('login sukses: menyimpan user & isAuthenticated, mengirim kredensial', async () => {
        auth.login.mockResolvedValue({ success: true, message: '', data: { user, token: 't' } });
        const ok = await useAuthStore.getState().login('b@x.com', 'rahasia');
        expect(ok).toBe(true);
        expect(auth.login).toHaveBeenCalledWith({ email: 'b@x.com', password: 'rahasia' });
        expect(useAuthStore.getState()).toMatchObject({ user, isAuthenticated: true, isLoading: false, error: null });
    });

    it('isLoading true selama request berjalan', async () => {
        let selesai!: (v: unknown) => void;
        auth.login.mockReturnValue(new Promise((r) => { selesai = r; }));
        const p = useAuthStore.getState().login('a@b.c', 'x');
        expect(useAuthStore.getState().isLoading).toBe(true);
        selesai({ success: false, message: 'Salah' });
        await p;
        expect(useAuthStore.getState().isLoading).toBe(false);
    });

    it('login gagal (success=false): menyimpan pesan server', async () => {
        auth.login.mockResolvedValue({ success: false, message: 'Password salah' });
        expect(await useAuthStore.getState().login('a@b.c', 'x')).toBe(false);
        expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false, error: 'Password salah' });
    });

    it('login melempar ApiError: pakai pesan ApiError', async () => {
        auth.login.mockRejectedValue(new ApiError('Kredensial salah', 401));
        expect(await useAuthStore.getState().login('a@b.c', 'x')).toBe(false);
        expect(useAuthStore.getState().error).toBe('Kredensial salah');
    });

    it('login melempar error lain: pesan generik', async () => {
        auth.login.mockRejectedValue(new TypeError('network'));
        await useAuthStore.getState().login('a@b.c', 'x');
        expect(useAuthStore.getState().error).toBe('Login gagal. Silakan coba lagi.');
    });

    it('register mengirim password_confirmation = password dan telepon', async () => {
        auth.register.mockResolvedValue({ success: true, message: '', data: { user, token: 't' } });
        expect(await useAuthStore.getState().register('Budi', 'b@x.com', 'pw123456', '0812')).toBe(true);
        expect(auth.register).toHaveBeenCalledWith({
            nama: 'Budi', email: 'b@x.com', password: 'pw123456', password_confirmation: 'pw123456', telepon: '0812',
        });
        expect(useAuthStore.getState().isAuthenticated).toBe(true);
    });

    it('register gagal: pesan generik registrasi / pesan ApiError', async () => {
        auth.register.mockRejectedValue(new Error('x'));
        expect(await useAuthStore.getState().register('a', 'b', 'c')).toBe(false);
        expect(useAuthStore.getState().error).toBe('Registrasi gagal. Silakan coba lagi.');
        auth.register.mockRejectedValue(new ApiError('Email dipakai', 422));
        await useAuthStore.getState().register('a', 'b', 'c');
        expect(useAuthStore.getState().error).toBe('Email dipakai');
    });

    it('logout membersihkan state', async () => {
        useAuthStore.setState({ user, isAuthenticated: true });
        auth.logout.mockResolvedValue(undefined);
        await useAuthStore.getState().logout();
        expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false });
    });

    it('logout tetap membersihkan state walau request gagal (error diteruskan)', async () => {
        useAuthStore.setState({ user, isAuthenticated: true });
        auth.logout.mockRejectedValue(new Error('offline'));
        await expect(useAuthStore.getState().logout()).rejects.toThrow('offline');
        expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false });
    });

    it('fetchProfile tanpa token: logout lokal tanpa memanggil API', async () => {
        useAuthStore.setState({ user, isAuthenticated: true });
        auth.isAuthenticated.mockReturnValue(false);
        await useAuthStore.getState().fetchProfile();
        expect(auth.getProfile).not.toHaveBeenCalled();
        expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false });
    });

    it('fetchProfile sukses mengisi user; gagal/ditolak mengosongkan', async () => {
        auth.isAuthenticated.mockReturnValue(true);
        auth.getProfile.mockResolvedValue({ success: true, message: '', data: user });
        await useAuthStore.getState().fetchProfile();
        expect(useAuthStore.getState()).toMatchObject({ user, isAuthenticated: true });

        auth.getProfile.mockResolvedValue({ success: false, message: 'x', data: null });
        await useAuthStore.getState().fetchProfile();
        expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false });

        useAuthStore.setState({ user, isAuthenticated: true });
        auth.getProfile.mockRejectedValue(new Error('x'));
        await useAuthStore.getState().fetchProfile();
        expect(useAuthStore.getState().user).toBeNull();
    });

    it('setUser & clearError', () => {
        useAuthStore.getState().setUser(user);
        expect(useAuthStore.getState().isAuthenticated).toBe(true);
        useAuthStore.getState().setUser(null);
        expect(useAuthStore.getState().isAuthenticated).toBe(false);
        useAuthStore.setState({ error: 'e' });
        useAuthStore.getState().clearError();
        expect(useAuthStore.getState().error).toBeNull();
    });

    it('persist hanya menyimpan user & isAuthenticated (tanpa isLoading/error)', () => {
        useAuthStore.setState({ user, isAuthenticated: true, error: 'rahasia', isLoading: true });
        const raw = JSON.parse(localStorage.getItem('printmaster-auth') as string);
        expect(Object.keys(raw.state).sort()).toEqual(['isAuthenticated', 'user']);
    });
});

describe('useProductConfigStore', () => {
    it('nilai awal: jumlah 100, pilihan kosong', () => {
        expect(useProductConfigStore.getState()).toMatchObject({
            selectedSizeId: null, selectedMaterialId: null, selectedPrintSideId: null,
            selectedFinishingIds: [], quantity: 100, customWidth: null, customHeight: null,
        });
    });

    it('setter mengisi pilihan', () => {
        const s = useProductConfigStore.getState();
        s.setSize('u1'); s.setMaterial('b1'); s.setPrintSide('s1'); s.setQuantity(250); s.setCustomDimensions(30, 40);
        expect(useProductConfigStore.getState()).toMatchObject({
            selectedSizeId: 'u1', selectedMaterialId: 'b1', selectedPrintSideId: 's1', quantity: 250, customWidth: 30, customHeight: 40,
        });
    });

    it('toggleFinishing menambah lalu menghapus (bisa banyak)', () => {
        const t = (id: string) => useProductConfigStore.getState().toggleFinishing(id);
        t('f1'); t('f2');
        expect(useProductConfigStore.getState().selectedFinishingIds).toEqual(['f1', 'f2']);
        t('f1');
        expect(useProductConfigStore.getState().selectedFinishingIds).toEqual(['f2']);
    });

    it('resetConfig mengembalikan semua ke awal', () => {
        const s = useProductConfigStore.getState();
        s.setSize('u'); s.toggleFinishing('f'); s.setQuantity(5); s.setCustomDimensions(1, 2);
        useProductConfigStore.getState().resetConfig();
        expect(useProductConfigStore.getState()).toMatchObject({
            selectedSizeId: null, selectedFinishingIds: [], quantity: 100, customWidth: null, customHeight: null,
        });
    });
});
