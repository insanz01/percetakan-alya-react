import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('./api')>();
    return { ...actual, api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import { api } from './api';
import { productService } from './productService';

const m = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>;
beforeEach(() => Object.values(m).forEach((f) => f.mockReset()));

const mentah = { id: 'p1', nama: 'Kartu', harga_dasar: '1000', kategori_id: 'k1' };

describe('productService (baca)', () => {
    it('getProducts meneruskan filter dan mentransformasi data', async () => {
        m.get.mockResolvedValue({ success: true, message: 'ok', data: [mentah] });
        const res = await productService.getProducts({ search: 'kartu', page: 2 });
        expect(m.get).toHaveBeenCalledWith('/products', { search: 'kartu', page: 2 });
        expect(res.success).toBe(true);
        expect(res.message).toBe('ok');
        expect(res.data[0]).toMatchObject({ id: 'p1', hargaDasar: 1000, kategoriId: 'k1' });
    });

    it('getProducts menganggap data kosong/null sebagai array kosong', async () => {
        m.get.mockResolvedValue({ success: true, message: '', data: null });
        expect((await productService.getProducts()).data).toEqual([]);
    });

    it('getProductsPaginated default per_page 15, mempertahankan meta', async () => {
        const meta = { current_page: 1, per_page: 15, total: 1, last_page: 1 };
        m.get.mockResolvedValue({ success: true, message: '', data: [mentah], meta });
        const res = await productService.getProductsPaginated({ search: 'a' });
        expect(m.get).toHaveBeenCalledWith('/products', { search: 'a', per_page: 15 });
        expect(res.meta).toEqual(meta);
        expect(res.data[0].hargaDasar).toBe(1000);
        await productService.getProductsPaginated({ per_page: 5 });
        expect(m.get).toHaveBeenLastCalledWith('/products', { per_page: 5 });
    });

    it('getProductById / getProductBySlug memakai path berbeda', async () => {
        m.get.mockResolvedValue({ success: true, message: '', data: mentah });
        expect((await productService.getProductById('p1')).data.id).toBe('p1');
        expect(m.get).toHaveBeenLastCalledWith('/products/p1');
        await productService.getProductBySlug('kartu-nama');
        expect(m.get).toHaveBeenLastCalledWith('/products/slug/kartu-nama');
    });

    it('getProductsByCategory', async () => {
        m.get.mockResolvedValue({ success: true, message: '', data: [mentah] });
        await productService.getProductsByCategory('kartu');
        expect(m.get).toHaveBeenCalledWith('/products/category/kartu');
    });

    it('searchProducts mengirim q dan membentuk {products,total}', async () => {
        m.get.mockResolvedValue({ success: true, message: '', data: { products: [mentah], total: 9 } });
        const res = await productService.searchProducts('kartu');
        expect(m.get).toHaveBeenCalledWith('/products/search', { q: 'kartu' });
        expect(res.data.total).toBe(9);
        expect(res.data.products[0].hargaDasar).toBe(1000);
    });

    it('searchProducts tanpa data -> products [] dan total 0', async () => {
        m.get.mockResolvedValue({ success: false, message: 'x', data: undefined });
        expect((await productService.searchProducts('zz')).data).toEqual({ products: [], total: 0 });
    });

    it('getBestSellers / getPromoProducts / getNewProducts memakai filter dan limit bawaan 8', async () => {
        m.get.mockResolvedValue({ success: true, message: '', data: [] });
        await productService.getBestSellers();
        expect(m.get).toHaveBeenLastCalledWith('/products', { best_seller: true, active: true, per_page: 8 });
        await productService.getPromoProducts(3);
        expect(m.get).toHaveBeenLastCalledWith('/products', { promo: true, active: true, per_page: 3 });
        await productService.getNewProducts();
        expect(m.get).toHaveBeenLastCalledWith('/products', { active: true, sort_by: 'created_at', sort_dir: 'desc', per_page: 8 });
    });
});

describe('productService (admin)', () => {
    it('createProduct menserialisasi ke snake_case lalu mentransformasi respons', async () => {
        m.post.mockResolvedValue({ success: true, message: '', data: { id: 'n1', harga_dasar: '500' } });
        const res = await productService.createProduct({ nama: 'Baru', hargaDasar: 500, kategoriId: 'k1' } as never);
        expect(m.post).toHaveBeenCalledWith('/admin/products', { nama: 'Baru', harga_dasar: 500, kategori_id: 'k1' });
        expect(res.data).toMatchObject({ id: 'n1', hargaDasar: 500 });
    });

    it('updateProduct hanya mengirim field yang diubah', async () => {
        m.put.mockResolvedValue({ success: true, message: '', data: mentah });
        await productService.updateProduct('p1', { aktif: false });
        expect(m.put).toHaveBeenCalledWith('/admin/products/p1', { aktif: false });
    });

    it('delete, template desain, produk populer', async () => {
        m.delete.mockResolvedValue({}); m.post.mockResolvedValue({}); m.get.mockResolvedValue({});
        await productService.deleteProduct('p1');
        await productService.addDesignTemplate('p1', { nama: 'T', gambar: 'g' });
        await productService.deleteDesignTemplate('p1', 't1');
        await productService.getPopularProducts();
        expect(m.delete).toHaveBeenCalledWith('/admin/products/p1');
        expect(m.post).toHaveBeenCalledWith('/admin/products/p1/design-templates', { nama: 'T', gambar: 'g' });
        expect(m.delete).toHaveBeenCalledWith('/admin/products/p1/design-templates/t1');
        expect(m.get).toHaveBeenCalledWith('/admin/dashboard/popular-products', { limit: 5 });
    });
});
