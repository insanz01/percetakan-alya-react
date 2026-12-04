import { useState, useEffect, useCallback } from 'react';
import { productService, ProductFilters } from '../lib/productService';
import { categoryService, CategoryFilters } from '../lib/categoryService';
import { orderService } from '../lib/orderService';
import type { Product, ProductCategory, Order } from '../types';
import { ApiError } from '../lib/api';

/**
 * ============================================================
 * useApi.ts - Kumpulan custom hook untuk mengambil data dari backend.
 * Tiap hook membungkus satu service (lib/*Service.ts) dan menyediakan
 * state loading/error supaya komponen cukup memakai hasilnya.
 * ============================================================
 */

// Generic fetch hook
/** Bentuk hasil umum hook fetch: data (null sebelum selesai), isLoading, error (pesan atau null), refetch (ambil ulang). */
interface UseFetchState<T> {
    data: T | null;
    isLoading: boolean;
    error: string | null;
    refetch: () => Promise<void>;
}

// ==================== PRODUCTS ====================

/**
 * Mengambil daftar produk.
 * Endpoint: GET /products
 * @param filters (opsional) filter produk; dipantau lewat JSON.stringify agar fetch ulang hanya saat isi filter berubah.
 * Pola hook: state data/isLoading/error; fetchData (useCallback) memanggil service di try/catch/finally; useEffect menjalankannya saat dependensi berubah.
 * @returns { data, isLoading, error, refetch } (refetch = ambil ulang manual).
 */
export function useProducts(filters?: ProductFilters): UseFetchState<Product[]> {
    const [data, setData] = useState<Product[] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await productService.getProducts(filters);
            if (response.success) {
                setData(response.data);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Failed to fetch products');
        } finally {
            setIsLoading(false);
        }
    // JSON.stringify: objek filters baru tiap render, jadi dibandingkan lewat isinya
    }, [JSON.stringify(filters)]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}

/**
 * Mengambil satu produk.
 * Endpoint: GET /products/slug/{slug} (jika isSlug) atau GET /products/{id}.
 * @param idOrSlug id atau slug produk; kosong = tidak fetch.
 * @param isSlug true jika parameter pertama adalah slug.
 * Pola hook: state data/isLoading/error; fetchData (useCallback) memanggil service di try/catch/finally; useEffect menjalankannya saat dependensi berubah.
 * @returns { data, isLoading, error, refetch } (refetch = ambil ulang manual).
 */
export function useProduct(idOrSlug: string, isSlug = false): UseFetchState<Product> {
    const [data, setData] = useState<Product | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        // Tanpa id/slug tidak ada yang diambil
        if (!idOrSlug) return;

        setIsLoading(true);
        setError(null);
        try {
            const response = isSlug
                ? await productService.getProductBySlug(idOrSlug)
                : await productService.getProductById(idOrSlug);
            if (response.success) {
                setData(response.data);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Failed to fetch product');
        } finally {
            setIsLoading(false);
        }
    }, [idOrSlug, isSlug]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}

/**
 * Mengambil produk dalam satu kategori.
 * Endpoint: GET /products/category/{categorySlug}
 * @param categorySlug slug kategori; kosong = tidak fetch.
 * Pola hook: state data/isLoading/error; fetchData (useCallback) memanggil service di try/catch/finally; useEffect menjalankannya saat dependensi berubah.
 * @returns { data, isLoading, error, refetch } (refetch = ambil ulang manual).
 */
export function useProductsByCategory(categorySlug: string): UseFetchState<Product[]> {
    const [data, setData] = useState<Product[] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        // Tanpa slug tidak ada yang diambil
        if (!categorySlug) return;

        setIsLoading(true);
        setError(null);
        try {
            const response = await productService.getProductsByCategory(categorySlug);
            if (response.success) {
                setData(response.data);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Failed to fetch products');
        } finally {
            setIsLoading(false);
        }
    }, [categorySlug]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}

// ==================== CATEGORIES ====================

/**
 * Mengambil daftar kategori.
 * Endpoint: GET /categories
 * @param filters (opsional) filter kategori.
 * Pola hook: state data/isLoading/error; fetchData (useCallback) memanggil service di try/catch/finally; useEffect menjalankannya saat dependensi berubah.
 * @returns { data, isLoading, error, refetch } (refetch = ambil ulang manual).
 */
export function useCategories(filters?: CategoryFilters): UseFetchState<ProductCategory[]> {
    const [data, setData] = useState<ProductCategory[] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await categoryService.getCategories(filters);
            if (response.success) {
                setData(response.data);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Failed to fetch categories');
        } finally {
            setIsLoading(false);
        }
    // JSON.stringify: objek filters baru tiap render, jadi dibandingkan lewat isinya
    }, [JSON.stringify(filters)]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}

/**
 * Mengambil satu kategori.
 * Endpoint: GET /categories/slug/{slug} (jika isSlug) atau GET /categories/{id}.
 * @param idOrSlug id atau slug kategori; kosong = tidak fetch.
 * @param isSlug true jika parameter pertama adalah slug.
 * Pola hook: state data/isLoading/error; fetchData (useCallback) memanggil service di try/catch/finally; useEffect menjalankannya saat dependensi berubah.
 * @returns { data, isLoading, error, refetch } (refetch = ambil ulang manual).
 */
export function useCategory(idOrSlug: string, isSlug = false): UseFetchState<ProductCategory> {
    const [data, setData] = useState<ProductCategory | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        // Tanpa id/slug tidak ada yang diambil
        if (!idOrSlug) return;

        setIsLoading(true);
        setError(null);
        try {
            const response = isSlug
                ? await categoryService.getCategoryBySlug(idOrSlug)
                : await categoryService.getCategoryById(idOrSlug);
            if (response.success) {
                setData(response.data);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Failed to fetch category');
        } finally {
            setIsLoading(false);
        }
    }, [idOrSlug, isSlug]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}

// ==================== ORDERS ====================

/**
 * Mengambil pesanan milik user yang login.
 * Endpoint: GET /my-orders
 * Pola hook: state data/isLoading/error; fetchData (useCallback) memanggil service di try/catch/finally; useEffect menjalankannya saat dependensi berubah.
 * @returns { data, isLoading, error, refetch } (refetch = ambil ulang manual).
 */
export function useMyOrders(): UseFetchState<Order[]> {
    const [data, setData] = useState<Order[] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await orderService.getMyOrders();
            if (response.success) {
                setData(response.data);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Failed to fetch orders');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}

/**
 * Pencarian produk dengan debounce.
 * Endpoint: GET /products/search?q={query}
 * Alur: tunggu 300 ms setelah user berhenti mengetik (debounce) -> search(); query kurang dari 2 karakter dikosongkan tanpa request.
 * @param query kata kunci pencarian.
 * @returns { results, isLoading, error }.
 */
export function useProductSearch(query: string) {
    const [results, setResults] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const search = useCallback(async (searchQuery: string) => {
        if (!searchQuery || searchQuery.length < 2) {
            setResults([]);
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const response = await productService.searchProducts(searchQuery);
            if (response.success) {
                setResults(response.data.products);
            } else {
                setError(response.message);
            }
        } catch (err) {
            // ApiError = pesan dari server; selain itu pakai pesan bawaan
            setError(err instanceof ApiError ? err.message : 'Search failed');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            search(query);
        }, 300); // Debounce

        return () => clearTimeout(timer);
    }, [query, search]);

    return { results, isLoading, error };
}

// ==================== DASHBOARD STATS ====================
