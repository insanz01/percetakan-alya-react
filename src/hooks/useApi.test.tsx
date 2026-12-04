import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

vi.mock('../lib/productService', () => ({ productService: { getProducts: vi.fn(), getProductById: vi.fn(), getProductBySlug: vi.fn(), getProductsByCategory: vi.fn(), searchProducts: vi.fn(), getPopularProducts: vi.fn() } }));
vi.mock('../lib/categoryService', () => ({ categoryService: { getCategories: vi.fn(), getCategoryById: vi.fn(), getCategoryBySlug: vi.fn() } }));
vi.mock('../lib/orderService', () => ({ orderService: { getOrders: vi.fn(), getMyOrders: vi.fn(), getOrderById: vi.fn(), getOrderByNumber: vi.fn(), getStatistics: vi.fn(), getRecentOrders: vi.fn() } }));
vi.mock('../lib/customerService', () => ({ customerService: { getCustomers: vi.fn() } }));
vi.mock('../lib/promoService', () => ({ promoService: { getPromos: vi.fn() } }));

import { useProducts, useProduct, useOrders, useProductSearch, useCategories } from './useApi';
import { productService } from '../lib/productService';
import { categoryService } from '../lib/categoryService';
import { orderService } from '../lib/orderService';
import { ApiError } from '../lib/api';

const ps = productService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const cs = categoryService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const os = orderService as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
    [ps, cs, os].forEach((s) => Object.values(s).forEach((f) => f.mockReset()));
});

describe('useProducts', () => {
    it('awalnya loading, lalu mengisi data saat sukses', async () => {
        ps.getProducts.mockResolvedValue({ success: true, message: '', data: [{ id: 'p1' }] });
        const { result } = renderHook(() => useProducts({ search: 'a' }));
        expect(result.current).toMatchObject({ data: null, isLoading: true, error: null });
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.data).toEqual([{ id: 'p1' }]);
        expect(ps.getProducts).toHaveBeenCalledWith({ search: 'a' });
    });

    it('success=false mengisi error dengan pesan server', async () => {
        ps.getProducts.mockResolvedValue({ success: false, message: 'Gagal ambil', data: [] });
        const { result } = renderHook(() => useProducts());
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current).toMatchObject({ data: null, error: 'Gagal ambil' });
    });

    it('ApiError memakai pesannya; error lain pakai pesan bawaan', async () => {
        ps.getProducts.mockRejectedValueOnce(new ApiError('Server mati', 500));
        const a = renderHook(() => useProducts());
        await waitFor(() => expect(a.result.current.error).toBe('Server mati'));

        ps.getProducts.mockRejectedValueOnce(new TypeError('net'));
        const b = renderHook(() => useProducts());
        await waitFor(() => expect(b.result.current.error).toBe('Failed to fetch products'));
    });

    it('tidak fetch ulang bila filter berisi sama (dibandingkan lewat isi)', async () => {
        ps.getProducts.mockResolvedValue({ success: true, message: '', data: [] });
        const { result, rerender } = renderHook(({ f }) => useProducts(f), { initialProps: { f: { search: 'a' } } });
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        rerender({ f: { search: 'a' } });
        expect(ps.getProducts).toHaveBeenCalledTimes(1);
        rerender({ f: { search: 'b' } });
        await waitFor(() => expect(ps.getProducts).toHaveBeenCalledTimes(2));
    });

    it('refetch mengambil ulang data', async () => {
        ps.getProducts.mockResolvedValueOnce({ success: true, message: '', data: [{ id: 'a' }] });
        const { result } = renderHook(() => useProducts());
        await waitFor(() => expect(result.current.data).toEqual([{ id: 'a' }]));
        ps.getProducts.mockResolvedValueOnce({ success: true, message: '', data: [{ id: 'b' }] });
        await act(async () => { await result.current.refetch(); });
        expect(result.current.data).toEqual([{ id: 'b' }]);
    });
});

describe('useProduct', () => {
    it('memilih service berdasarkan isSlug', async () => {
        ps.getProductById.mockResolvedValue({ success: true, message: '', data: { id: 'p1' } });
        ps.getProductBySlug.mockResolvedValue({ success: true, message: '', data: { id: 'p2' } });
        const a = renderHook(() => useProduct('p1'));
        await waitFor(() => expect(a.result.current.data).toEqual({ id: 'p1' }));
        expect(ps.getProductById).toHaveBeenCalledWith('p1');
        const b = renderHook(() => useProduct('kartu', true));
        await waitFor(() => expect(b.result.current.data).toEqual({ id: 'p2' }));
        expect(ps.getProductBySlug).toHaveBeenCalledWith('kartu');
    });

    it('id kosong: tidak memanggil service', async () => {
        renderHook(() => useProduct(''));
        await Promise.resolve();
        expect(ps.getProductById).not.toHaveBeenCalled();
        expect(ps.getProductBySlug).not.toHaveBeenCalled();
    });
});

describe('useCategories', () => {
    it('mengisi data dan pesan error bawaan', async () => {
        cs.getCategories.mockResolvedValueOnce({ success: true, message: '', data: [{ id: 'k' }] });
        const a = renderHook(() => useCategories());
        await waitFor(() => expect(a.result.current.data).toEqual([{ id: 'k' }]));
        cs.getCategories.mockRejectedValueOnce(new Error('x'));
        const b = renderHook(() => useCategories());
        await waitFor(() => expect(b.result.current.error).toBe('Failed to fetch categories'));
    });
});

describe('useOrders', () => {
    it('memetakan meta ke {total, lastPage}', async () => {
        os.getOrders.mockResolvedValue({ success: true, message: '', data: [{ id: 'o' }], meta: { current_page: 1, per_page: 15, total: 42, last_page: 3 } });
        const { result } = renderHook(() => useOrders());
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.meta).toEqual({ total: 42, lastPage: 3 });
        expect(result.current.data).toEqual([{ id: 'o' }]);
    });
});

describe('useProductSearch (debounce 300 ms)', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('menunda pencarian 300 ms dan hanya memakai query terakhir', async () => {
        ps.searchProducts.mockResolvedValue({ success: true, message: '', data: { products: [{ id: 'hit' }], total: 1 } });
        const { result, rerender } = renderHook(({ q }) => useProductSearch(q), { initialProps: { q: 'ka' } });
        await act(async () => { vi.advanceTimersByTime(200); });
        rerender({ q: 'kar' });
        await act(async () => { vi.advanceTimersByTime(299); });
        expect(ps.searchProducts).not.toHaveBeenCalled();
        await act(async () => { vi.advanceTimersByTime(1); });
        expect(ps.searchProducts).toHaveBeenCalledTimes(1);
        expect(ps.searchProducts).toHaveBeenCalledWith('kar');
        expect(result.current.results).toEqual([{ id: 'hit' }]);
    });

    it('query < 2 karakter mengosongkan hasil tanpa request', async () => {
        ps.searchProducts.mockResolvedValue({ success: true, message: '', data: { products: [{ id: 'hit' }], total: 1 } });
        const { result, rerender } = renderHook(({ q }) => useProductSearch(q), { initialProps: { q: 'kartu' } });
        await act(async () => { vi.advanceTimersByTime(300); });
        expect(result.current.results).toHaveLength(1);
        rerender({ q: 'k' });
        await act(async () => { vi.advanceTimersByTime(300); });
        expect(result.current.results).toEqual([]);
        expect(ps.searchProducts).toHaveBeenCalledTimes(1);
    });

    it('error pencarian diisi pesan bawaan "Search failed"', async () => {
        ps.searchProducts.mockRejectedValue(new Error('x'));
        const { result } = renderHook(() => useProductSearch('kartu'));
        await act(async () => { vi.advanceTimersByTime(300); });
        expect(result.current.error).toBe('Search failed');
    });
});
