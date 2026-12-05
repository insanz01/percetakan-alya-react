/**
 * ============================================================
 * store/index.ts - State global aplikasi dengan Zustand.
 * ============================================================
 * Zustand = library state sederhana. `create()` membuat hook (useXxxStore)
 * yang berisi state + action; komponen memakainya, mis.
 *   const items = useCartStore((s) => s.items);
 * `set(...)` mengubah state (selalu membuat objek baru/immutable) dan
 * `get()` membaca state saat ini. Middleware `persist` menyimpan state ke
 * localStorage sehingga tidak hilang saat halaman di-refresh.
 * Ada 4 store: Cart (keranjang, persisten), UI (modal/toast), Auth (login,
 * persisten), ProductConfig (pilihan di halaman detail produk).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, CartItemConfig, Product, Toast, User } from '../types';
import { calculatePrice } from '../lib/pricing';

// Cart Store
/**
 * Bentuk state keranjang belanja.
 * items = daftar item; sisanya adalah action (fungsi pengubah) dan getter (penghitung).
 */
interface CartState {
    items: CartItem[];
    addItem: (product: Product, config: CartItemConfig, unitPrice: number, totalPrice: number, uploadedFile?: CartItem['uploadedFile']) => void;
    removeItem: (itemId: string) => void;
    updateItemQuantity: (itemId: string, quantity: number) => void;
    updateItemFile: (itemId: string, file: CartItem['uploadedFile']) => void;
    clearCart: () => void;
    getTotalItems: () => number;
    getTotalPrice: () => number;
    getTotalWeight: () => number;
}

/**
 * Store keranjang. Disimpan di localStorage dengan kunci 'printmaster-cart'
 * (persist) sehingga isi keranjang bertahan setelah refresh. Murni di sisi frontend,
 * tidak memanggil backend (baru dikirim saat checkout lewat orderService.createOrder).
 */
export const useCartStore = create<CartState>()(
    persist(
        (set, get) => ({
            /**
             * State awal: keranjang kosong.
             */
            items: [],

            /**
             * Menambah satu item ke keranjang.
             * @param product produk yang dipilih.
             * @param config konfigurasi pilihan (ukuran, bahan, jumlah, dst.).
             * @param unitPrice harga satuan.
             * @param totalPrice harga total item.
             * @param uploadedFile (opsional) file desain yang diunggah.
             * Alur: buat item baru dengan id unik (waktu + angka acak) lalu tambahkan ke akhir array.
             */
            addItem: (product, config, unitPrice, totalPrice, uploadedFile) => {
                const newItem: CartItem = {
                    id: `cart-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    produk_id: product.id,
                    product,
                    config,
                    uploadedFile,
                    harga_satuan: unitPrice,
                    harga_total: totalPrice,
                    created_at: new Date(),
                };
                set((state) => ({ items: [...state.items, newItem] }));
            },

            /**
             * Menghapus item dari keranjang.
             * @param itemId id item keranjang (bukan id produk).
             */
            removeItem: (itemId) => {
                set((state) => ({ items: state.items.filter((item) => item.id !== itemId) }));
            },

            /**
             * Mengubah jumlah item dan menghitung ulang harga total (harga_satuan x jumlah).
             * @param itemId id item keranjang.
             * @param quantity jumlah baru.
             */
            updateItemQuantity: (itemId, quantity) => {
                set((state) => ({
                    items: state.items.map((item) => {
                        if (item.id === itemId) {
                            // Harga satuan dihitung ulang dari tier jumlah (sama dengan halaman produk); produk tanpa tier memakai harga lama.
                            const c = item.config;
                            const harga_satuan = item.product.tierJumlah?.length
                                ? calculatePrice(item.product, {
                                    ukuranId: c.ukuran_id, bahanId: c.bahan_id, sisiCetakId: c.sisi_cetak_id,
                                    finishingIds: c.finishingIds, customWidth: c.customWidth ?? 0, customHeight: c.customHeight ?? 0,
                                }, quantity).unitPrice
                                : item.harga_satuan;
                            return { ...item, config: { ...c, jumlah: quantity }, harga_satuan, harga_total: harga_satuan * quantity };
                        }
                        return item;
                    }),
                }));
            },

            /**
             * Mengganti/menambah file desain pada item.
             * @param itemId id item keranjang.
             * @param file file hasil unggahan (atau undefined untuk menghapus).
             */
            updateItemFile: (itemId, file) => {
                set((state) => ({
                    items: state.items.map((item) =>
                        item.id === itemId ? { ...item, uploadedFile: file } : item
                    ),
                }));
            },

            /**
             * Mengosongkan keranjang (mis. setelah checkout berhasil).
             */
            clearCart: () => set({ items: [] }),

            /**
             * Menghitung total kuantitas semua item (jumlah pcs, bukan jumlah baris).
             * @returns angka total.
             */
            getTotalItems: () => {
                return get().items.reduce((total, item) => total + item.config.jumlah, 0);
            },

            /**
             * Menghitung total harga semua item (jumlah dari harga_total).
             * @returns total dalam Rupiah.
             */
            getTotalPrice: () => {
                return get().items.reduce((total, item) => total + item.harga_total, 0);
            },

            /**
             * Menghitung total berat (berat per pcs x jumlah), dipakai untuk ongkos kirim.
             * @returns total berat dalam gram.
             */
            getTotalWeight: () => {
                return get().items.reduce((total, item) => {
                    return total + item.product.beratPerPcs * item.config.jumlah;
                }, 0);
            },
        }),
        {
            name: 'printmaster-cart',
        }
    )
);

// UI Store
/**
 * State tampilan: buka/tutup menu mobile, pencarian, keranjang, modal login & daftar,
 * serta daftar toast (notifikasi). Tidak dipersist (reset saat refresh).
 */
interface UIState {
    isMobileMenuOpen: boolean;
    isSearchOpen: boolean;
    isCartOpen: boolean;
    isLoginModalOpen: boolean;
    isRegisterModalOpen: boolean;
    toasts: Toast[];
    setMobileMenuOpen: (open: boolean) => void;
    setSearchOpen: (open: boolean) => void;
    setCartOpen: (open: boolean) => void;
    setLoginModalOpen: (open: boolean) => void;
    setRegisterModalOpen: (open: boolean) => void;
    addToast: (toast: Omit<Toast, 'id'>) => void;
    removeToast: (id: string) => void;
}

/**
 * Store UI. Semua setXxx hanya mengubah flag true/false untuk membuka/menutup komponen terkait.
 */
let toastSeq = 0; // urutan pembuat id toast

export const useUIStore = create<UIState>((set) => ({
    isMobileMenuOpen: false,
    isSearchOpen: false,
    isCartOpen: false,
    isLoginModalOpen: false,
    isRegisterModalOpen: false,
    toasts: [],

    // Setter sederhana: open=true membuka, false menutup
    setMobileMenuOpen: (open) => set({ isMobileMenuOpen: open }),
    setSearchOpen: (open) => set({ isSearchOpen: open }),
    setCartOpen: (open) => set({ isCartOpen: open }),
    setLoginModalOpen: (open) => set({ isLoginModalOpen: open }),
    setRegisterModalOpen: (open) => set({ isRegisterModalOpen: open }),

    /**
     * Menampilkan notifikasi (toast).
     * @param toast isi toast tanpa id (id dibuat otomatis).
     * Alur: tambah ke daftar -> timer menghapusnya otomatis setelah toast.duration (default 5000 ms).
     */
    addToast: (toast) => {
        // Penghitung menjamin id unik walau dua toast dibuat dalam milidetik yang sama
        const id = `toast-${Date.now()}-${++toastSeq}`;
        set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));

        // Auto remove after duration
        setTimeout(() => {
            set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
        }, toast.duration || 5000);
    },

    /**
     * Menghapus toast secara manual (mis. saat tombol tutup diklik).
     * @param id id toast.
     */
    removeToast: (id) => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    },
}));

// Auth Store
/**
 * State autentikasi: user (data user login atau null), isAuthenticated, isLoading (sedang
 * request), error (pesan error terakhir) dan action login/register/logout/fetchProfile.
 */
interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
    login: (email: string, password: string) => Promise<boolean>;
    register: (nama: string, email: string, password: string, telepon?: string) => Promise<boolean>;
    logout: () => Promise<void>;
    fetchProfile: () => Promise<void>;
    clearError: () => void;
    setUser: (user: User | null) => void;
}

// Import authService for API calls
// (diimpor di tengah file; tetap valid karena import di-hoist oleh JavaScript)
import { authService, ApiError } from '../lib';

/**
 * Store autentikasi. Hanya `user` dan `isAuthenticated` yang dipersist ke localStorage
 * ('printmaster-auth') lewat partialize; isLoading/error tidak disimpan.
 * Token JWT sendiri disimpan terpisah oleh api.ts (kunci 'auth_token').
 */
export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,

            /**
             * Login pelanggan.
             * Endpoint: POST /auth/login (lewat authService.login).
             * @param email email.
             * @param password password.
             * Alur: set loading -> panggil API -> sukses: simpan user & isAuthenticated=true; gagal: simpan pesan error.
             * @returns true jika berhasil, false jika gagal.
             */
            login: async (email, password) => {
                set({ isLoading: true, error: null });

                try {
                    const response = await authService.login({ email, password });

                    if (response.success) {
                        set({
                            user: response.data.user,
                            isAuthenticated: true,
                            isLoading: false,
                            error: null
                        });
                        return true;
                    }

                    set({ isLoading: false, error: response.message });
                    return false;
                } catch (error) {
                    const message = error instanceof ApiError ? error.message : 'Login gagal. Silakan coba lagi.';
                    set({ isLoading: false, error: message });
                    return false;
                }
            },

            /**
             * Mendaftarkan akun baru dan langsung login.
             * Endpoint: POST /auth/register (lewat authService.register).
             * @param nama nama lengkap.
             * @param email email.
             * @param password password (dikirim juga sebagai password_confirmation, karena form tidak punya kolom konfirmasi).
             * @param telepon (opsional) nomor telepon.
             * @returns true jika berhasil, false jika gagal.
             */
            register: async (nama, email, password, telepon) => {
                set({ isLoading: true, error: null });

                try {
                    const response = await authService.register({
                        nama,
                        email,
                        password,
                        password_confirmation: password,
                        telepon
                    });

                    if (response.success) {
                        set({
                            user: response.data.user,
                            isAuthenticated: true,
                            isLoading: false,
                            error: null
                        });
                        return true;
                    }

                    set({ isLoading: false, error: response.message });
                    return false;
                } catch (error) {
                    const message = error instanceof ApiError ? error.message : 'Registrasi gagal. Silakan coba lagi.';
                    set({ isLoading: false, error: message });
                    return false;
                }
            },

            /**
             * Logout.
             * Endpoint: POST /auth/logout (lewat authService.logout).
             * Alur: minta server mencabut token; `finally` memastikan state lokal tetap dibersihkan walau request gagal.
             */
            logout: async () => {
                try {
                    await authService.logout();
                } finally {
                    set({ user: null, isAuthenticated: false, error: null });
                }
            },

            /**
             * Menyinkronkan data user dari server (dipanggil saat aplikasi dibuka).
             * Endpoint: GET /auth/me (lewat authService.getProfile).
             * Alur: tanpa token -> langsung dianggap logout; ada token -> ambil profil;
             * gagal/token tidak valid -> user dikosongkan.
             */
            fetchProfile: async () => {
                if (!authService.isAuthenticated()) {
                    set({ user: null, isAuthenticated: false });
                    return;
                }

                try {
                    const response = await authService.getProfile();
                    if (response.success) {
                        set({ user: response.data, isAuthenticated: true });
                    } else {
                        set({ user: null, isAuthenticated: false });
                    }
                } catch {
                    set({ user: null, isAuthenticated: false });
                }
            },

            /**
             * Menghapus pesan error (mis. saat modal login ditutup/dibuka ulang).
             */
            clearError: () => set({ error: null }),

            /**
             * Mengisi user langsung (mis. setelah edit profil). isAuthenticated otomatis true jika user ada.
             * @param user data user atau null.
             */
            setUser: (user) => set({ user, isAuthenticated: !!user }),
        }),
        {
            name: 'printmaster-auth',
            partialize: (state) => ({
                user: state.user,
                isAuthenticated: state.isAuthenticated
            }),
        }
    )
);


// Product Configuration Store (for product detail page)
/**
 * State pilihan pelanggan di halaman detail produk: id ukuran, bahan, sisi cetak,
 * daftar id finishing, jumlah, serta ukuran kustom (lebar x tinggi, null jika tidak dipakai).
 */
interface ProductConfigState {
    selectedSizeId: string | null;
    selectedMaterialId: string | null;
    selectedPrintSideId: string | null;
    selectedFinishingIds: string[];
    quantity: number;
    customWidth: number | null;
    customHeight: number | null;

    setSize: (sizeId: string) => void;
    setMaterial: (materialId: string) => void;
    setPrintSide: (printSideId: string) => void;
    toggleFinishing: (finishingId: string) => void;
    setQuantity: (quantity: number) => void;
    setCustomDimensions: (width: number, height: number) => void;
    resetConfig: () => void;
}

/**
 * Store konfigurasi produk (sementara, tidak dipersist). Nilai ini dipakai untuk menghitung
 * harga dan dibuat menjadi item keranjang. Jumlah awal 100 pcs.
 */
export const useProductConfigStore = create<ProductConfigState>((set) => ({
    selectedSizeId: null,
    selectedMaterialId: null,
    selectedPrintSideId: null,
    selectedFinishingIds: [],
    quantity: 100,
    customWidth: null,
    customHeight: null,

    // Setter pilihan tunggal: simpan id pilihan
    setSize: (sizeId) => set({ selectedSizeId: sizeId }),
    setMaterial: (materialId) => set({ selectedMaterialId: materialId }),
    setPrintSide: (printSideId) => set({ selectedPrintSideId: printSideId }),

    /**
     * Menyalakan/mematikan satu finishing (boleh lebih dari satu).
     * @param finishingId id finishing.
     * Alur: jika sudah dipilih dihapus dari daftar, jika belum ditambahkan.
     */
    toggleFinishing: (finishingId) => {
        set((state) => {
            const isSelected = state.selectedFinishingIds.includes(finishingId);
            return {
                selectedFinishingIds: isSelected
                    ? state.selectedFinishingIds.filter((id) => id !== finishingId)
                    : [...state.selectedFinishingIds, finishingId],
            };
        });
    },

    /**
     * Mengatur jumlah pesanan.
     * @param quantity jumlah.
     */
    setQuantity: (quantity) => set({ quantity }),
    /**
     * Mengatur ukuran kustom (untuk produk dengan ukuran bebas).
     * @param width lebar.
     * @param height tinggi.
     */
    setCustomDimensions: (width, height) => set({ customWidth: width, customHeight: height }),

    /**
     * Mengembalikan semua pilihan ke nilai awal (dipanggil saat berpindah produk).
     */
    resetConfig: () => set({
        selectedSizeId: null,
        selectedMaterialId: null,
        selectedPrintSideId: null,
        selectedFinishingIds: [],
        quantity: 100,
        customWidth: null,
        customHeight: null,
    }),
}));
