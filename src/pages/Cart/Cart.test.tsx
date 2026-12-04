import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Cart from './Cart';
import { useCartStore, useUIStore } from '../../store';
import { categoryService } from '../../lib/categoryService';
import type { CartItem, Product } from '../../types';

const addToast = vi.fn();

function Lokasi() {
    return <div data-testid="lokasi">{useLocation().pathname}</div>;
}
function tampil() {
    return render(
        <MemoryRouter initialEntries={['/keranjang']}>
            <Routes>
                <Route path="/keranjang" element={<Cart />} />
                <Route path="*" element={<Lokasi />} />
            </Routes>
        </MemoryRouter>
    );
}

function buatProduk(over: Partial<Product> = {}): Product {
    return {
        id: 'p1', nama: 'Brosur A5', slug: 'brosur-a5', kategoriId: 'k1',
        deskripsi: '', deskripsiSingkat: '', gambar: ['/img/brosur.jpg'], hargaDasar: 500,
        ukuran: [{ id: 'u1', name: 'A5', priceMultiplier: 1 }],
        bahan: [{ id: 'b1', name: 'Art Paper', weight: '150gsm', pricePerUnit: 0 }],
        sisiCetak: [{ id: 's1', name: 'Bolak-balik', code: '4/4', priceMultiplier: 1 }],
        finishing: [
            { id: 'f1', name: 'Laminasi Doff', price: 0 },
            { id: 'f2', name: 'Potong Rapi', price: 0 },
            { id: 'f3', name: 'Tidak Dipilih', price: 0 },
        ],
        tierJumlah: [], terlaris: false, promo: false, minPesan: 100, estimasiHari: 3,
        beratPerPcs: 2, tipeFileDiperbolehkan: [], ukuranFileMaks: 0,
        ...over,
    };
}

function buatItem(over: Partial<CartItem> = {}): CartItem {
    return {
        id: 'c1', produk_id: 'p1', product: buatProduk(),
        config: { ukuran_id: 'u1', bahan_id: 'b1', sisi_cetak_id: 's1', finishingIds: ['f1', 'f2'], jumlah: 100 },
        harga_satuan: 500, harga_total: 50000, created_at: new Date(0),
        ...over,
    };
}

// Item B: 200 pcs x Rp300 = Rp60.000, berat 3 gr/pcs.
const itemB = () => buatItem({
    id: 'c2', produk_id: 'p2',
    product: buatProduk({ id: 'p2', nama: 'Kartu Nama', kategoriId: 'k2', beratPerPcs: 3, minPesan: 100 }),
    config: { ukuran_id: 'u1', bahan_id: 'b1', sisi_cetak_id: 's1', finishingIds: [], jumlah: 200 },
    harga_satuan: 300, harga_total: 60000,
});

const kartu = (nama: string) => screen.getByRole('heading', { name: nama }).closest('.cart-item-card') as HTMLElement;
const isiKeranjang = (...items: CartItem[]) => useCartStore.setState({ items });

beforeEach(() => {
    addToast.mockReset();
    useCartStore.setState({ items: [] });
    useUIStore.setState({ addToast });
    vi.spyOn(categoryService, 'getCategories').mockResolvedValue({
        success: true, message: 'ok',
        data: [
            { id: 'k1', nama: 'Brosur & Flyer', slug: 'brosur-flyer' },
            { id: 'k2', nama: 'Kartu', slug: 'kartu' },
        ],
    });
});
afterEach(() => vi.restoreAllMocks());

describe('halaman Keranjang - keranjang kosong', () => {
    it('menampilkan pesan kosong dan tautan Mulai Belanja ke beranda', async () => {
        tampil();
        expect(screen.getByRole('heading', { name: 'Keranjang Belanja Kosong' })).toBeInTheDocument();
        expect(screen.queryByText('Ringkasan Pesanan')).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole('link', { name: /Mulai Belanja/ }));
        expect(screen.getByTestId('lokasi')).toHaveTextContent('/');
    });
});

describe('halaman Keranjang - daftar item', () => {
    it('menampilkan nama, spesifikasi, harga satuan dan total tiap item', async () => {
        isiKeranjang(buatItem(), itemB());
        tampil();
        expect(screen.getByText('2 item')).toBeInTheDocument();
        const a = kartu('Brosur A5');
        expect(a).toHaveTextContent('Ukuran:A5');
        expect(a).toHaveTextContent('Bahan:Art Paper 150gsm');
        expect(a).toHaveTextContent('Cetak:Bolak-balik (4/4)');
        expect(a).toHaveTextContent('Finishing:Laminasi Doff, Potong Rapi');
        expect(a).not.toHaveTextContent('Tidak Dipilih');
        expect(a.querySelector('.unit-price')).toHaveTextContent('Rp 500/pcs');
        expect(a.querySelector('.total-price')).toHaveTextContent('Rp 50.000');
        expect(within(a).getByRole('spinbutton')).toHaveValue(100);
        const b = kartu('Kartu Nama');
        expect(b.querySelector('.unit-price')).toHaveTextContent('Rp 300/pcs');
        expect(b.querySelector('.total-price')).toHaveTextContent('Rp 60.000');
        expect(b).not.toHaveTextContent('Finishing:');
    });

    it('menampilkan nama kategori sebagai tautan ke /kategori/slug setelah kategori dimuat', async () => {
        isiKeranjang(buatItem());
        tampil();
        const link = await screen.findByRole('link', { name: 'Brosur & Flyer' });
        expect(link).toHaveAttribute('href', '/kategori/brosur-flyer');
    });

    it('menampilkan ukuran kustom hanya bila lebar dan tinggi keduanya diisi', () => {
        isiKeranjang(buatItem({ config: { ...buatItem().config, customWidth: 210, customHeight: 297 } }));
        tampil();
        expect(kartu('Brosur A5')).toHaveTextContent('(210 x 297 mm)');
    });

    it('tidak menampilkan ukuran kustom bila tinggi kosong', () => {
        isiKeranjang(buatItem({ config: { ...buatItem().config, customWidth: 210 } }));
        tampil();
        expect(kartu('Brosur A5')).not.toHaveTextContent('mm)');
    });

    it('menampilkan nama file desain yang diunggah hanya bila ada', () => {
        const file = { id: 'f', name: 'desain-final.pdf', size: 10, type: 'application/pdf', url: '/u/x.pdf', status: 'success' as const };
        isiKeranjang(buatItem({ uploadedFile: file }), itemB());
        tampil();
        expect(kartu('Brosur A5')).toHaveTextContent('desain-final.pdf');
        expect(kartu('Kartu Nama').querySelector('.cart-item-file')).toBeNull();
    });
});

describe('halaman Keranjang - ubah jumlah', () => {
    it('tombol + menambah 50 pcs dan harga total dihitung ulang (150 x 500 = Rp75.000)', async () => {
        isiKeranjang(buatItem());
        tampil();
        await userEvent.click(kartu('Brosur A5').querySelectorAll('.quantity-btn')[1]);
        const item = useCartStore.getState().items[0];
        expect(item.config.jumlah).toBe(150);
        expect(item.harga_total).toBe(75000);
        expect(kartu('Brosur A5').querySelector('.total-price')).toHaveTextContent('Rp 75.000');
        expect(within(kartu('Brosur A5')).getByRole('spinbutton')).toHaveValue(150);
    });

    it('tombol - mengurangi 50 pcs selama hasilnya tidak di bawah minimum (200 -> 150)', async () => {
        isiKeranjang(itemB());
        tampil();
        await userEvent.click(kartu('Kartu Nama').querySelectorAll('.quantity-btn')[0]);
        expect(useCartStore.getState().items[0].config.jumlah).toBe(150);
        expect(useCartStore.getState().items[0].harga_total).toBe(45000);
    });

    it('tombol - nonaktif ketika jumlah sama dengan minimum pesan', async () => {
        isiKeranjang(buatItem());
        tampil();
        const minus = kartu('Brosur A5').querySelectorAll('.quantity-btn')[0];
        expect(minus).toBeDisabled();
        await userEvent.click(minus);
        expect(useCartStore.getState().items[0].config.jumlah).toBe(100);
    });

    it('tombol - aktif bila jumlah di atas minimum', () => {
        isiKeranjang(itemB());
        tampil();
        expect(kartu('Kartu Nama').querySelectorAll('.quantity-btn')[0]).toBeEnabled();
    });

    it('pengurangan yang akan melewati minimum diabaikan (120 - 50 = 70 < 100)', async () => {
        isiKeranjang(buatItem({ config: { ...buatItem().config, jumlah: 120 }, harga_total: 60000 }));
        tampil();
        await userEvent.click(kartu('Brosur A5').querySelectorAll('.quantity-btn')[0]);
        expect(useCartStore.getState().items[0].config.jumlah).toBe(120);
        expect(useCartStore.getState().items[0].harga_total).toBe(60000);
    });

    it('mengetik jumlah langsung memperbarui store; nilai di bawah minimum ditolak', () => {
        isiKeranjang(buatItem());
        tampil();
        const input = within(kartu('Brosur A5')).getByRole('spinbutton');
        fireEvent.change(input, { target: { value: '300' } });
        expect(useCartStore.getState().items[0].config.jumlah).toBe(300);
        expect(useCartStore.getState().items[0].harga_total).toBe(150000);
        fireEvent.change(input, { target: { value: '99' } });
        expect(useCartStore.getState().items[0].config.jumlah).toBe(300);
    });

    it('hanya item yang diubah yang berubah', async () => {
        isiKeranjang(buatItem(), itemB());
        tampil();
        await userEvent.click(kartu('Brosur A5').querySelectorAll('.quantity-btn')[1]);
        const [a, b] = useCartStore.getState().items;
        expect(a.config.jumlah).toBe(150);
        expect(b.config.jumlah).toBe(200);
        expect(b.harga_total).toBe(60000);
    });
});

describe('halaman Keranjang - hapus item', () => {
    it('menghapus item yang dipilih saja, memberi toast info, dan menyisakan item lain', async () => {
        isiKeranjang(buatItem(), itemB());
        tampil();
        await userEvent.click(within(kartu('Brosur A5')).getByTitle('Hapus item'));
        expect(useCartStore.getState().items.map(i => i.id)).toEqual(['c2']);
        expect(screen.queryByRole('heading', { name: 'Brosur A5' })).not.toBeInTheDocument();
        expect(screen.getByText('1 item')).toBeInTheDocument();
        expect(addToast).toHaveBeenCalledWith({ type: 'info', title: 'Item dihapus dari keranjang' });
    });

    it('menghapus item terakhir menampilkan keranjang kosong', async () => {
        isiKeranjang(buatItem());
        tampil();
        await userEvent.click(screen.getByTitle('Hapus item'));
        expect(screen.getByRole('heading', { name: 'Keranjang Belanja Kosong' })).toBeInTheDocument();
    });

    it('tombol Kosongkan Keranjang menghapus semua item dan memberi toast', async () => {
        isiKeranjang(buatItem(), itemB());
        tampil();
        await userEvent.click(screen.getByRole('button', { name: /Kosongkan Keranjang/ }));
        expect(useCartStore.getState().items).toEqual([]);
        expect(addToast).toHaveBeenCalledWith({ type: 'info', title: 'Keranjang dikosongkan' });
        expect(screen.getByRole('heading', { name: 'Keranjang Belanja Kosong' })).toBeInTheDocument();
    });
});

describe('halaman Keranjang - ringkasan', () => {
    it('subtotal dan total = Rp110.000, berat = 800 gr (100x2 + 200x3)', () => {
        isiKeranjang(buatItem(), itemB());
        tampil();
        const rows = document.querySelectorAll('.summary-row');
        expect(rows[0]).toHaveTextContent('Subtotal (2 item)');
        expect(rows[0]).toHaveTextContent('Rp 110.000');
        expect(rows[1]).toHaveTextContent('Total Berat800 gr');
        expect(rows[2]).toHaveTextContent('Dihitung saat checkout');
        expect(document.querySelector('.summary-total')).toHaveTextContent('Rp 110.000');
    });

    it('berat 1000 gr atau lebih ditampilkan dalam kg satu desimal (500 x 2 = 1,0 kg)', () => {
        isiKeranjang(buatItem({ config: { ...buatItem().config, jumlah: 500 }, harga_total: 250000 }));
        tampil();
        expect(document.querySelectorAll('.summary-row')[1]).toHaveTextContent('Total Berat1.0 kg');
    });

    it('berat 999 gr masih dalam gram', () => {
        isiKeranjang(buatItem({
            product: buatProduk({ beratPerPcs: 3 }),
            config: { ...buatItem().config, jumlah: 333 }, harga_total: 166500,
        }));
        tampil();
        expect(document.querySelectorAll('.summary-row')[1]).toHaveTextContent('Total Berat999 gr');
    });

    it('ringkasan ikut berubah setelah jumlah diubah (150 x 2 + 200 x 3 = 900 gr; 75.000 + 60.000)', async () => {
        isiKeranjang(buatItem(), itemB());
        tampil();
        await userEvent.click(kartu('Brosur A5').querySelectorAll('.quantity-btn')[1]);
        expect(document.querySelector('.summary-total')).toHaveTextContent('Rp 135.000');
        expect(document.querySelectorAll('.summary-row')[1]).toHaveTextContent('900 gr');
    });
});

describe('halaman Keranjang - navigasi', () => {
    it('Lanjut ke Checkout menuju /checkout tanpa syarat login', async () => {
        isiKeranjang(buatItem());
        tampil();
        const link = screen.getByRole('link', { name: /Lanjut ke Checkout/ });
        expect(link).toHaveAttribute('href', '/checkout');
        await userEvent.click(link);
        await waitFor(() => expect(screen.getByTestId('lokasi')).toHaveTextContent('/checkout'));
    });

    it('Lanjut Belanja menuju beranda', async () => {
        isiKeranjang(buatItem());
        tampil();
        await userEvent.click(screen.getByRole('link', { name: 'Lanjut Belanja' }));
        expect(screen.getByTestId('lokasi')).toHaveTextContent('/');
    });
});
