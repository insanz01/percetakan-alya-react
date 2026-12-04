import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Checkout from './Checkout';
import { useCartStore, useAuthStore, useUIStore } from '../../store';
import { shippingService } from '../../lib/shippingService';
import { orderService } from '../../lib/orderService';
import { promoService } from '../../lib/promoService';
import { addressService } from '../../lib/authService';
import { fileService } from '../../lib/fileService';
import type { ShippingOption } from '../../lib/shippingService';
import type { CartItem, Product, ShippingAddress, User } from '../../types';

const addToast = vi.fn();

function Lokasi() {
    return <div data-testid="lokasi">{useLocation().pathname}</div>;
}
function tampil() {
    return render(
        <MemoryRouter initialEntries={['/checkout']}>
            <Routes>
                <Route path="/checkout" element={<Checkout />} />
                <Route path="*" element={<Lokasi />} />
            </Routes>
        </MemoryRouter>
    );
}

// ---------- fixture ----------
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
// Item A: 100 pcs x Rp500 = Rp50.000, berat 2 gr/pcs. Item B: 200 pcs x Rp300 = Rp60.000, 3 gr/pcs.
// Subtotal Rp110.000, total berat 100*2 + 200*3 = 800 gr.
const itemA = (): CartItem => ({
    id: 'c1', produk_id: 'p1', product: buatProduk(),
    config: { ukuran_id: 'u1', bahan_id: 'b1', sisi_cetak_id: 's1', finishingIds: ['f1', 'f2'], jumlah: 100, customWidth: 210, customHeight: 297 },
    uploadedFile: { id: 'up1', name: 'desain.pdf', size: 1, type: 'application/pdf', url: 'https://x.test/desain.pdf', status: 'success' },
    harga_satuan: 500, harga_total: 50000, created_at: new Date(0),
});
const itemB = (): CartItem => ({
    id: 'c2', produk_id: 'p2', product: buatProduk({ id: 'p2', nama: 'Kartu Nama', beratPerPcs: 3 }),
    config: { ukuran_id: 'u1', bahan_id: 'b1', sisi_cetak_id: 's1', finishingIds: [], jumlah: 200 },
    harga_satuan: 300, harga_total: 60000, created_at: new Date(0),
});
const alamatBudi: ShippingAddress = { id: 'a1', nama_penerima: 'Budi', telepon: '0811', alamat: 'Jl. Braga 1', kota: 'Bandung', provinsi: 'Jawa Barat', kode_pos: '40111', utama: false };
const alamatSiti: ShippingAddress = { id: 'a2', nama_penerima: 'Siti', telepon: '0822', alamat: 'Jl. Sudirman 2', kota: 'Jakarta Selatan', provinsi: 'DKI Jakarta', kode_pos: '12190', utama: true };
const user: User = { id: 'u1', email: 'siti@x.id', nama: 'Siti', addresses: [] };

const opsi = (id: string, service: string, cost: number): ShippingOption => ({
    id, provider: 'JNE', provider_code: 'jne', service, service_code: service.toLowerCase(),
    estimated_days: '2-3 hari', cost, weight_kg: 1, zone: 'Z1',
});
const REG = opsi('sm1', 'REG', 20000);
const YES = opsi('sm2', 'YES', 35000);

const ok = <T,>(data: T) => ({ success: true, message: 'ok', data });

let getAddresses: ReturnType<typeof vi.spyOn>;
let calculate: ReturnType<typeof vi.spyOn>;
let validateCode: ReturnType<typeof vi.spyOn>;
let createOrder: ReturnType<typeof vi.spyOn>;
let upload: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    addToast.mockReset();
    useCartStore.setState({ items: [itemA(), itemB()] });
    useAuthStore.setState({ user, isAuthenticated: true });
    useUIStore.setState({ addToast });
    getAddresses = vi.spyOn(addressService, 'getAddresses').mockResolvedValue(ok([alamatBudi, alamatSiti]));
    calculate = vi.spyOn(shippingService, 'calculate').mockResolvedValue(
        ok({ shipping_options: [REG, YES], weight_grams: 800, weight_kg: 1, destination: { city: 'x', province: 'y', zone: 'Z1' } }),
    );
    validateCode = vi.spyOn(promoService, 'validateCode');
    createOrder = vi.spyOn(orderService, 'createOrder').mockResolvedValue(ok({ nomor_pesanan: 'INV-001' }) as never);
    upload = vi.spyOn(fileService, 'upload').mockResolvedValue(ok({ id: 'file-9' }) as never);
    URL.createObjectURL = vi.fn(() => 'blob:preview');
});
afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error dibersihkan agar tidak bocor antar berkas
    delete URL.createObjectURL;
});

// ---------- helper alur ----------
const lanjut = () => userEvent.click(screen.getByRole('button', { name: /Lanjutkan/ }));
const sidebar = () => document.querySelector('.order-summary') as HTMLElement;
const barisSidebar = () => Array.from(sidebar().querySelectorAll('.summary-row'));
const totalSidebar = () => sidebar().querySelector('.summary-total') as HTMLElement;

async function keAlamat() {
    tampil();
    await screen.findByText('Siti');
}
async function keOngkir() {
    await keAlamat();
    await lanjut();
    await screen.findByText('REG');
}
async function pilihOngkir(service = 'REG') {
    await userEvent.click(screen.getByText(service));
}
async function keBayar() {
    await keOngkir();
    await pilihOngkir('REG');
    await lanjut();
}
async function unggahBukti(file = new File(['x'], 'bukti.png', { type: 'image/png' })) {
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.setup({ applyAccept: false }).upload(input, file);
}
async function keReview(metode: 'transfer' | 'cod' = 'transfer') {
    await keBayar();
    if (metode === 'cod') {
        await userEvent.click(screen.getByText('Bayar di Tempat'));
    } else {
        await unggahBukti();
        await screen.findByAltText('Bukti transfer');
    }
    await lanjut();
    await screen.findByRole('heading', { name: /Review Pesanan/ });
}
const buatPesanan = () => screen.getByRole('button', { name: /Buat Pesanan|Memproses/ });
const terapkanPromo = async (kode = 'hemat') => {
    await userEvent.type(screen.getByPlaceholderText('Kode promo'), kode);
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
};
const promoOk = (diskon: number) => ({
    success: true, message: 'ok',
    data: { promo: { id: 'pr1', kode: 'HEMAT' }, diskon, final_amount: 0 },
}) as never;

// ====================================================================
describe('Checkout - keranjang kosong dan sesi', () => {
    it('keranjang kosong menampilkan pesan dan tautan Mulai Belanja ke beranda, tanpa stepper', async () => {
        useCartStore.setState({ items: [] });
        tampil();
        expect(screen.getByText('Keranjang belanja Anda kosong')).toBeInTheDocument();
        expect(screen.queryByText('Ringkasan Pesanan')).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole('link', { name: 'Mulai Belanja' }));
        expect(screen.getByTestId('lokasi')).toHaveTextContent('/');
    });

    it('belum login: halaman tetap tampil (tidak redirect) tetapi Buat Pesanan ditolak dengan toast dan tanpa panggilan API', async () => {
        useAuthStore.setState({ user: null, isAuthenticated: false });
        await keReview('cod');
        await userEvent.click(buatPesanan());
        expect(addToast).toHaveBeenCalledWith({
            type: 'error', title: 'Belum Login',
            message: 'Silakan login terlebih dahulu untuk membuat pesanan',
        });
        expect(createOrder).not.toHaveBeenCalled();
        expect(useCartStore.getState().items).toHaveLength(2);
        expect(screen.queryByTestId('lokasi')).not.toBeInTheDocument();
    });
});

describe('Checkout - langkah alamat', () => {
    it('memuat alamat dan memilih otomatis alamat utama', async () => {
        await keAlamat();
        expect(getAddresses).toHaveBeenCalledTimes(1);
        expect(screen.getByText('Siti').closest('.address-card')).toHaveClass('selected');
        expect(screen.getByText('Budi').closest('.address-card')).not.toHaveClass('selected');
        expect(screen.getByText('Jl. Sudirman 2, Jakarta Selatan, DKI Jakarta 12190')).toBeInTheDocument();
    });

    it('tanpa alamat utama, alamat pertama yang dipilih', async () => {
        getAddresses.mockResolvedValue(ok([alamatBudi, { ...alamatSiti, utama: false }]));
        tampil();
        await screen.findByText('Budi');
        expect(screen.getByText('Budi').closest('.address-card')).toHaveClass('selected');
    });

    it('pengguna dapat mengganti alamat terpilih', async () => {
        await keAlamat();
        await userEvent.click(screen.getByText('Budi'));
        expect(screen.getByText('Budi').closest('.address-card')).toHaveClass('selected');
        expect(screen.getByText('Siti').closest('.address-card')).not.toHaveClass('selected');
    });

    it('menampilkan status memuat sebelum alamat tiba', async () => {
        getAddresses.mockReturnValue(new Promise(() => {}));
        tampil();
        expect(screen.getByText('Memuat alamat...')).toBeInTheDocument();
    });

    it('tanpa alamat: pesan kosong dan tombol Lanjutkan nonaktif', async () => {
        getAddresses.mockResolvedValue(ok([]));
        tampil();
        await screen.findByText('Belum ada alamat tersimpan');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('gagal memuat alamat: toast error dan loading berhenti', async () => {
        getAddresses.mockRejectedValue(new Error('jaringan'));
        tampil();
        await screen.findByText('Belum ada alamat tersimpan');
        expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Error', message: 'Gagal memuat alamat pengiriman' });
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('Tambah Alamat Baru menavigasi ke /akun/alamat', async () => {
        await keAlamat();
        await userEvent.click(screen.getByRole('button', { name: /Tambah Alamat Baru/ }));
        expect(screen.getByTestId('lokasi')).toHaveTextContent('/akun/alamat');
    });

    it('Lanjutkan aktif bila alamat terpilih dan tidak ada tombol Kembali di langkah pertama', async () => {
        await keAlamat();
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeEnabled();
        expect(screen.queryByRole('button', { name: /Kembali/ })).not.toBeInTheDocument();
    });
});

describe('Checkout - langkah pengiriman dan ongkir', () => {
    it('tidak menghitung ongkir sebelum masuk langkah pengiriman', async () => {
        await keAlamat();
        expect(calculate).not.toHaveBeenCalled();
    });

    it('memanggil shippingService.calculate dengan kota, provinsi alamat utama dan berat 800 gram', async () => {
        await keOngkir();
        expect(calculate).toHaveBeenCalledTimes(1);
        expect(calculate).toHaveBeenCalledWith({
            destination_city: 'Jakarta Selatan',
            destination_province: 'DKI Jakarta',
            weight: 800,
        });
    });

    it('memakai alamat yang dipilih pengguna (Bandung) untuk perhitungan', async () => {
        await keAlamat();
        await userEvent.click(screen.getByText('Budi'));
        await lanjut();
        await screen.findByText('REG');
        expect(calculate).toHaveBeenCalledWith({
            destination_city: 'Bandung', destination_province: 'Jawa Barat', weight: 800,
        });
    });

    it('berat ikut jumlah item: 150 pcs A + 200 pcs B = 900 gram', async () => {
        useCartStore.getState().updateItemQuantity('c1', 150);
        await keOngkir();
        expect(calculate).toHaveBeenCalledWith(expect.objectContaining({ weight: 900 }));
    });

    it('menampilkan opsi dengan penyedia, layanan, estimasi dan harga; Lanjutkan nonaktif sampai dipilih', async () => {
        await keOngkir();
        const reg = screen.getByText('REG').closest('.shipping-card') as HTMLElement;
        expect(reg).toHaveTextContent('JNE');
        expect(reg).toHaveTextContent('2-3 hari');
        expect(reg).toHaveTextContent('Rp 20.000');
        expect(screen.getByText('YES').closest('.shipping-card')).toHaveTextContent('Rp 35.000');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('sebelum memilih ongkir, sidebar menampilkan "-" dan total = subtotal Rp110.000', async () => {
        await keOngkir();
        expect(barisSidebar()[1]).toHaveTextContent('Ongkos Kirim-');
        expect(totalSidebar()).toHaveTextContent('Rp 110.000');
    });

    it('memilih REG: ongkir Rp20.000, total Rp130.000; ganti ke YES: Rp35.000 dan Rp145.000', async () => {
        await keOngkir();
        await pilihOngkir('REG');
        expect(screen.getByText('REG').closest('.shipping-card')).toHaveClass('selected');
        expect(barisSidebar()[1]).toHaveTextContent('Rp 20.000');
        expect(totalSidebar()).toHaveTextContent('Rp 130.000');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeEnabled();
        await pilihOngkir('YES');
        expect(screen.getByText('REG').closest('.shipping-card')).not.toHaveClass('selected');
        expect(barisSidebar()[1]).toHaveTextContent('Rp 35.000');
        expect(totalSidebar()).toHaveTextContent('Rp 145.000');
    });

    it('tanpa opsi pengiriman: pesan kosong dan Lanjutkan nonaktif', async () => {
        calculate.mockResolvedValue(ok({ shipping_options: [], weight_grams: 800, weight_kg: 1, destination: { city: '', province: '', zone: '' } }));
        await keAlamat();
        await lanjut();
        await screen.findByText('Tidak ada opsi pengiriman tersedia');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('gagal menghitung ongkir: toast error', async () => {
        calculate.mockRejectedValue(new Error('x'));
        await keAlamat();
        await lanjut();
        await screen.findByText('Tidak ada opsi pengiriman tersedia');
        expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Error', message: 'Gagal memuat opsi pengiriman' });
    });

    it('menampilkan status memuat selama ongkir dihitung', async () => {
        calculate.mockReturnValue(new Promise(() => {}));
        await keAlamat();
        await lanjut();
        expect(await screen.findByText('Memuat opsi pengiriman...')).toBeInTheDocument();
    });

    // Ongkir bergantung alamat tujuan: mengganti alamat membuang pilihan lama (Jakarta) agar biayanya tidak ikut terhitung.
    const opsiPerKota = () => calculate.mockImplementation(async (d: { destination_city: string }) => ok({
        shipping_options: [d.destination_city === 'Bandung' ? opsi('sm-bdg', 'REG', 30000) : opsi('sm1', 'REG', 20000)],
        weight_grams: 800, weight_kg: 1, destination: { city: '', province: '', zone: '' },
    }));
    const gantiAlamatKeBandung = async () => {
        await userEvent.click(screen.getByText('Alamat', { selector: '.step-label' }));
        await userEvent.click(screen.getByText('Budi'));
        await lanjut();
        await waitFor(() => expect(calculate).toHaveBeenCalledTimes(2));
        await screen.findByText('Rp 30.000');
    };

    it('mengganti alamat setelah memilih ongkir membuang pilihan lama: biaya alamat lama tidak ikut total', async () => {
        opsiPerKota();
        await keOngkir();
        await pilihOngkir('REG'); // Jakarta: Rp20.000
        expect(barisSidebar()[1]).toHaveTextContent('Rp 20.000');

        await gantiAlamatKeBandung();

        expect(barisSidebar()[1]).not.toHaveTextContent('Rp 20.000');
        expect(totalSidebar()).toHaveTextContent('Rp 110.000'); // subtotal saja, belum ada ongkir
        expect(document.querySelector('.shipping-card.selected')).toBeNull();
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled(); // harus memilih ulang

        await pilihOngkir('REG');
        expect(barisSidebar()[1]).toHaveTextContent('Rp 30.000');
        expect(totalSidebar()).toHaveTextContent('Rp 140.000');
    });

    it('payload pesanan memakai alamat dan opsi ongkir yang BARU, bukan id lama', async () => {
        opsiPerKota();
        await keOngkir();
        await pilihOngkir('REG');
        await gantiAlamatKeBandung();
        await pilihOngkir('REG');
        await lanjut();
        await userEvent.click(screen.getByText('Bayar di Tempat'));
        await lanjut();
        await screen.findByRole('heading', { name: /Review Pesanan/ });

        await userEvent.click(buatPesanan());

        await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
        expect(createOrder.mock.calls[0][0]).toMatchObject({ alamat_pengiriman_id: 'a1', metode_pengiriman_id: 'sm-bdg' });
        expect(createOrder.mock.calls[0][0].metode_pengiriman_id).not.toBe('sm1');
    });

    it('perhitungan ongkir untuk alamat baru GAGAL: opsi alamat lama tidak tersisa untuk dipilih', async () => {
        calculate.mockResolvedValueOnce(ok({
            shipping_options: [opsi('sm1', 'REG', 20000)], weight_grams: 800, weight_kg: 1, destination: { city: '', province: '', zone: '' },
        }));
        await keOngkir();
        await pilihOngkir('REG'); // Jakarta
        calculate.mockRejectedValueOnce(new Error('Layanan ongkir down'));

        await userEvent.click(screen.getByText('Alamat', { selector: '.step-label' }));
        await userEvent.click(screen.getByText('Budi'));
        await lanjut();
        await waitFor(() => expect(calculate).toHaveBeenCalledTimes(2));

        await waitFor(() => expect(addToast).toHaveBeenCalled());
        expect(screen.queryByText('REG')).not.toBeInTheDocument(); // opsi Jakarta tidak boleh tersisa
        expect(document.querySelector('.shipping-card')).toBeNull();
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('kembali ke langkah alamat TANPA mengganti alamat mempertahankan ongkir yang sudah dipilih', async () => {
        opsiPerKota();
        await keOngkir();
        await pilihOngkir('REG');
        await userEvent.click(screen.getByText('Alamat', { selector: '.step-label' }));

        await lanjut(); // alamat tidak berubah

        await screen.findByText('REG');
        expect(barisSidebar()[1]).toHaveTextContent('Rp 20.000');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeEnabled();
    });

    it('memilih ulang alamat yang SAMA tidak membuang ongkir', async () => {
        opsiPerKota();
        await keOngkir();
        await pilihOngkir('REG');
        await userEvent.click(screen.getByText('Alamat', { selector: '.step-label' }));
        await userEvent.click(screen.getByText('Siti')); // alamat yang sama

        await lanjut();
        await screen.findByText('REG');

        expect(barisSidebar()[1]).toHaveTextContent('Rp 20.000');
    });
});

describe('Checkout - langkah pembayaran', () => {
    it('transfer bank dipilih secara default: tampil rekening dan Lanjutkan nonaktif tanpa bukti', async () => {
        await keBayar();
        expect(screen.getByText('BCA')).toBeInTheDocument();
        expect(screen.getByText(/8600908473/)).toBeInTheDocument();
        expect(screen.getByText('a.n. Rudyanto SH')).toBeInTheDocument();
        expect(screen.getByText('Transfer Bank Manual').closest('.payment-card')).toHaveClass('selected');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('memilih Bayar di Tempat: Lanjutkan aktif tanpa bukti dan bagian unggah hilang', async () => {
        await keBayar();
        await userEvent.click(screen.getByText('Bayar di Tempat'));
        expect(screen.getByText('Bayar di Tempat').closest('.payment-card')).toHaveClass('selected');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeEnabled();
        expect(screen.queryByText('Unggah Bukti Transfer')).not.toBeInTheDocument();
        expect(screen.getByText(/pembayaran tunai/)).toBeInTheDocument();
    });

    it('tombol salin menyalin nomor rekening ke clipboard dan memberi toast', async () => {
        const user = userEvent.setup();
        await keBayar();
        const tulis = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
        await user.click(document.querySelector('.copy-btn') as HTMLElement);
        expect(tulis).toHaveBeenCalledWith('8600908473');
        expect(addToast).toHaveBeenCalledWith({ type: 'success', title: 'Disalin!', message: 'Nomor rekening disalin' });
    });

    it('unggah gambar valid: fileService.upload(file, "payment_proof"), preview tampil, Lanjutkan aktif', async () => {
        await keBayar();
        const file = new File(['abc'], 'bukti.png', { type: 'image/png' });
        await unggahBukti(file);
        expect(upload).toHaveBeenCalledWith(file, 'payment_proof');
        expect(await screen.findByAltText('Bukti transfer')).toHaveAttribute('src', 'blob:preview');
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeEnabled();
    });

    it('unggah PDF valid: tanpa preview gambar, tampil "Bukti terunggah"', async () => {
        await keBayar();
        await unggahBukti(new File(['abc'], 'bukti.pdf', { type: 'application/pdf' }));
        expect(await screen.findByText('Bukti terunggah')).toBeInTheDocument();
        expect(screen.queryByAltText('Bukti transfer')).not.toBeInTheDocument();
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it('tipe file tidak didukung ditolak dengan toast dan tanpa unggah', async () => {
        await keBayar();
        await unggahBukti(new File(['abc'], 'a.gif', { type: 'image/gif' }));
        expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'File Tidak Didukung', message: 'Gunakan JPG, PNG, atau PDF' });
        expect(upload).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('file lebih dari 5 MB ditolak, tepat 5 MB diterima', async () => {
        await keBayar();
        const besar = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'besar.png', { type: 'image/png' });
        await unggahBukti(besar);
        expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'File Terlalu Besar', message: 'Ukuran maksimal 5 MB' });
        expect(upload).not.toHaveBeenCalled();
        const pas = new File([new Uint8Array(5 * 1024 * 1024)], 'pas.png', { type: 'image/png' });
        await unggahBukti(pas);
        expect(upload).toHaveBeenCalledWith(pas, 'payment_proof');
    });

    it('unggah gagal: toast dengan pesan error dan bukti tidak tersimpan', async () => {
        upload.mockRejectedValue(new Error('Server penuh'));
        await keBayar();
        await unggahBukti();
        await waitFor(() => expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Upload Gagal', message: 'Server penuh' }));
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });

    it('unggah gagal tanpa objek Error memakai pesan bawaan', async () => {
        upload.mockRejectedValue('x');
        await keBayar();
        await unggahBukti();
        await waitFor(() => expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Upload Gagal', message: 'Gagal mengunggah bukti transfer' }));
    });

    it('tombol Hapus membuang bukti sehingga Lanjutkan nonaktif lagi', async () => {
        await keBayar();
        await unggahBukti();
        await userEvent.click(await screen.findByRole('button', { name: /Hapus/ }));
        expect(screen.getByText('Unggah Bukti Transfer')).toBeInTheDocument();
        expect(screen.queryByAltText('Bukti transfer')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Lanjutkan/ })).toBeDisabled();
    });
});

describe('Checkout - stepper dan navigasi langkah', () => {
    it('stepper tidak bisa melompat maju, tetapi bisa kembali ke langkah sebelumnya', async () => {
        await keOngkir();
        await userEvent.click(screen.getByText('Review', { selector: '.step-label' }));
        expect(screen.getByRole('heading', { name: /Metode Pengiriman/ })).toBeInTheDocument();
        await userEvent.click(screen.getByText('Alamat', { selector: '.step-label' }));
        expect(screen.getByRole('heading', { name: /Alamat Pengiriman/ })).toBeInTheDocument();
    });

    it('tombol Kembali pindah ke langkah sebelumnya dan pilihan ongkir tetap tersimpan', async () => {
        await keBayar();
        await userEvent.click(screen.getByRole('button', { name: /Kembali/ }));
        expect(screen.getByRole('heading', { name: /Metode Pengiriman/ })).toBeInTheDocument();
        expect(totalSidebar()).toHaveTextContent('Rp 130.000');
    });

    it('langkah yang sudah dilewati bertanda completed', async () => {
        await keBayar();
        expect(screen.getByText('Alamat', { selector: '.step-label' }).closest('.step')).toHaveClass('completed');
        expect(screen.getByText('Pembayaran', { selector: '.step-label' }).closest('.step')).toHaveClass('active');
    });

    it('tautan Kembali ke Keranjang menuju /keranjang', async () => {
        await keAlamat();
        expect(screen.getByRole('link', { name: /Kembali ke Keranjang/ })).toHaveAttribute('href', '/keranjang');
    });
});

describe('Checkout - ringkasan dan kode promo', () => {
    it('sidebar mencantumkan tiap item dengan jumlah dan harga, subtotal Rp110.000 tanpa baris diskon', async () => {
        await keAlamat();
        const s = sidebar();
        expect(within(s).getByText('Brosur A5 x100').parentElement).toHaveTextContent('Rp 50.000');
        expect(within(s).getByText('Kartu Nama x200').parentElement).toHaveTextContent('Rp 60.000');
        expect(barisSidebar()[0]).toHaveTextContent('SubtotalRp 110.000');
        expect(s.querySelector('.discount')).toBeNull();
        expect(totalSidebar()).toHaveTextContent('Rp 110.000');
    });

    it('Apply nonaktif bila kode kosong atau hanya spasi', async () => {
        await keAlamat();
        expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
        await userEvent.type(screen.getByPlaceholderText('Kode promo'), '   ');
        expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
        expect(validateCode).not.toHaveBeenCalled();
    });

    it('kode diubah ke huruf besar dan dikirim bersama subtotal 110000', async () => {
        validateCode.mockResolvedValue(promoOk(11000));
        await keAlamat();
        await terapkanPromo('hemat10');
        expect(screen.getByPlaceholderText('Kode promo')).toHaveValue('HEMAT10');
        expect(validateCode).toHaveBeenCalledWith('HEMAT10', 110000);
    });

    it('promo berhasil: diskon Rp11.000 dikurangkan dari total, input dikunci, toast sukses', async () => {
        validateCode.mockResolvedValue(promoOk(11000));
        await keAlamat();
        await terapkanPromo();
        expect(await screen.findByText(/Promo HEMAT diterapkan/)).toBeInTheDocument();
        expect(sidebar().querySelector('.discount')).toHaveTextContent('-Rp 11.000');
        expect(totalSidebar()).toHaveTextContent('Rp 99.000');
        expect(screen.getByPlaceholderText('Kode promo')).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
        expect(addToast).toHaveBeenCalledWith({ type: 'success', title: 'Promo Applied!', message: 'Diskon Rp\u00a011.000 berhasil diterapkan' });
    });

    it('diskon nominal tetap Rp25.000 + ongkir Rp20.000: total 110.000 + 20.000 - 25.000 = Rp105.000', async () => {
        validateCode.mockResolvedValue(promoOk(25000));
        await keOngkir();
        await pilihOngkir('REG');
        await terapkanPromo();
        await screen.findByText(/Promo HEMAT diterapkan/);
        expect(totalSidebar()).toHaveTextContent('Rp 105.000');
    });

    it('nilai diskon mengikuti hasil validasi server (mis. sudah dibatasi maks_diskon Rp15.000)', async () => {
        validateCode.mockResolvedValue(promoOk(15000));
        await keAlamat();
        await terapkanPromo();
        await screen.findByText(/Promo HEMAT diterapkan/);
        expect(sidebar().querySelector('.discount')).toHaveTextContent('-Rp 15.000');
        expect(totalSidebar()).toHaveTextContent('Rp 95.000');
    });

    it('kode tidak valid: toast error dengan pesan server, tidak ada diskon, input masih bisa diubah', async () => {
        validateCode.mockRejectedValue(new Error('Minimal belanja Rp200.000'));
        await keAlamat();
        await terapkanPromo('salah');
        await waitFor(() => expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Promo Tidak Valid', message: 'Minimal belanja Rp200.000' }));
        expect(sidebar().querySelector('.discount')).toBeNull();
        expect(totalSidebar()).toHaveTextContent('Rp 110.000');
        expect(screen.getByPlaceholderText('Kode promo')).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled();
    });

    it('kegagalan tanpa objek Error memakai pesan bawaan', async () => {
        validateCode.mockRejectedValue('x');
        await keAlamat();
        await terapkanPromo('salah');
        await waitFor(() => expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Promo Tidak Valid', message: 'Kode promo tidak dapat digunakan' }));
    });

    it('respons tanpa data promo tidak menerapkan diskon', async () => {
        validateCode.mockResolvedValue({ success: true, message: 'ok', data: { promo: null, diskon: 5000, final_amount: 0 } } as never);
        await keAlamat();
        await terapkanPromo();
        await waitFor(() => expect(validateCode).toHaveBeenCalled());
        expect(sidebar().querySelector('.discount')).toBeNull();
        expect(totalSidebar()).toHaveTextContent('Rp 110.000');
    });

    it('tombol Apply nonaktif saat validasi berjalan', async () => {
        validateCode.mockReturnValue(new Promise(() => {}));
        await keAlamat();
        await terapkanPromo();
        expect(screen.getByRole('button', { name: '' })).toBeDisabled(); // tombol berisi spinner
        expect(screen.getByPlaceholderText('Kode promo')).toBeDisabled();
    });

    // Diskon dibatasi sebesar subtotal + ongkir agar total tidak pernah minus (promo nominal Rp200.000 pada pesanan Rp110.000).
    const barisDiskon = () => barisSidebar().find((r) => /Diskon/.test(r.textContent ?? '')) as HTMLElement;

    it('total tidak minus: diskon melebihi subtotal dibatasi, total Rp0', async () => {
        validateCode.mockResolvedValue(promoOk(200000));
        await keAlamat();
        await terapkanPromo();
        await screen.findByText(/Promo HEMAT diterapkan/);

        expect(totalSidebar()).toHaveTextContent('Rp 0');
        expect(barisDiskon()).toHaveTextContent('Rp 110.000'); // dibatasi sebesar subtotal, bukan Rp200.000
        expect(barisDiskon()).not.toHaveTextContent('Rp 200.000');
    });

    it('batas diskon ikut bertambah saat ongkir dipilih, total tetap Rp0 dan tidak minus', async () => {
        validateCode.mockResolvedValue(promoOk(200000));
        await keAlamat();
        await terapkanPromo();
        await screen.findByText(/Promo HEMAT diterapkan/);
        await lanjut();
        await screen.findByText('REG');
        await pilihOngkir('REG'); // ongkir Rp20.000 -> subtotal + ongkir = Rp130.000

        expect(barisDiskon()).toHaveTextContent('Rp 130.000');
        expect(totalSidebar()).toHaveTextContent('Rp 0');
    });

    it('diskon di bawah batas tidak diubah (tetap persis sesuai server)', async () => {
        validateCode.mockResolvedValue(promoOk(50000));
        await keAlamat();
        await terapkanPromo();
        await screen.findByText(/Promo HEMAT diterapkan/);

        expect(barisDiskon()).toHaveTextContent('Rp 50.000');
        expect(totalSidebar()).toHaveTextContent('Rp 60.000');
    });

    it('diskon sama persis dengan subtotal + ongkir: total tepat Rp0', async () => {
        validateCode.mockResolvedValue(promoOk(110000));
        await keAlamat();
        await terapkanPromo();
        await screen.findByText(/Promo HEMAT diterapkan/);
        expect(totalSidebar()).toHaveTextContent('Rp 0');
    });
});

describe('Checkout - review dan pembuatan pesanan', () => {
    it('review menampilkan item, alamat, kurir, metode bayar, dan catatan dapat diisi', async () => {
        await keReview('cod');
        const main = document.querySelector('.checkout-main') as HTMLElement;
        const review = main.querySelector('.review-items') as HTMLElement;
        expect(review).toHaveTextContent('Brosur A5');
        expect(review).toHaveTextContent('A5 • Art Paper • Bolak-balik');
        expect(review).toHaveTextContent('Qty: 100');
        expect(review).toHaveTextContent('Rp 50.000');
        expect(main).toHaveTextContent('Siti');
        expect(main).toHaveTextContent('Jl. Sudirman 2, Jakarta Selatan');
        expect(main).toHaveTextContent('JNE - REG');
        expect(main).toHaveTextContent('Bayar di Tempat');
        await userEvent.type(screen.getByPlaceholderText(/Tambahkan catatan/), 'Cetak tipis');
        expect(screen.getByPlaceholderText(/Tambahkan catatan/)).toHaveValue('Cetak tipis');
    });

    it('payload transfer: alamat, kurir, metode, bukti, tanpa kode promo, catatan, dan item lengkap', async () => {
        await keReview('transfer');
        await userEvent.type(screen.getByPlaceholderText(/Tambahkan catatan/), 'Tolong cepat');
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
        expect(createOrder).toHaveBeenCalledWith({
            alamat_pengiriman_id: 'a2',
            metode_pengiriman_id: 'sm1',
            metode_pembayaran: 'Transfer Bank Manual',
            bukti_transfer_file_id: 'file-9',
            kode_promo: undefined,
            catatan: 'Tolong cepat',
            items: [
                {
                    produk_id: 'p1', ukuran_id: 'u1', nama_ukuran: 'A5', bahan_id: 'b1', nama_bahan: 'Art Paper',
                    sisi_cetak_id: 's1', nama_sisi_cetak: 'Bolak-balik',
                    finishing_ids: ['f1', 'f2'], nama_finishing: ['Laminasi Doff', 'Potong Rapi'],
                    lebar_kustom: 210, tinggi_kustom: 297, jumlah: 100, harga_satuan: 500, harga_total: 50000,
                    nama_file_diunggah: 'desain.pdf', tautan_file_diunggah: 'https://x.test/desain.pdf',
                },
                {
                    produk_id: 'p2', ukuran_id: 'u1', nama_ukuran: 'A5', bahan_id: 'b1', nama_bahan: 'Art Paper',
                    sisi_cetak_id: 's1', nama_sisi_cetak: 'Bolak-balik',
                    finishing_ids: [], nama_finishing: [],
                    lebar_kustom: undefined, tinggi_kustom: undefined, jumlah: 200, harga_satuan: 300, harga_total: 60000,
                    nama_file_diunggah: undefined, tautan_file_diunggah: undefined,
                },
            ],
        });
        const payload = createOrder.mock.calls[0][0] as Record<string, unknown>;
        expect(payload.kode_promo).toBeUndefined();
    });

    it('payload COD: metode "Bayar di Tempat", tanpa bukti transfer walau bukti sempat diunggah', async () => {
        await keBayar();
        await unggahBukti();
        await screen.findByAltText('Bukti transfer');
        await userEvent.click(screen.getByText('Bayar di Tempat'));
        await lanjut();
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
        const payload = createOrder.mock.calls[0][0] as Record<string, unknown>;
        expect(payload.metode_pembayaran).toBe('Bayar di Tempat');
        expect(payload.bukti_transfer_file_id).toBeUndefined();
    });

    it('payload menyertakan kode promo (huruf besar) bila promo diterapkan', async () => {
        validateCode.mockResolvedValue(promoOk(11000));
        await keAlamat();
        await terapkanPromo('hemat');
        await screen.findByText(/Promo HEMAT diterapkan/);
        await lanjut();
        await screen.findByText('REG');
        await pilihOngkir('YES');
        await lanjut();
        await userEvent.click(screen.getByText('Bayar di Tempat'));
        await lanjut();
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
        expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({
            kode_promo: 'HEMAT', metode_pengiriman_id: 'sm2', alamat_pengiriman_id: 'a2', catatan: '',
        }));
    });

    it('kode promo yang diketik tetapi belum diterapkan tidak ikut terkirim', async () => {
        await keAlamat();
        await userEvent.type(screen.getByPlaceholderText('Kode promo'), 'belum');
        await lanjut();
        await screen.findByText('REG');
        await pilihOngkir('REG');
        await lanjut();
        await userEvent.click(screen.getByText('Bayar di Tempat'));
        await lanjut();
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
        expect((createOrder.mock.calls[0][0] as Record<string, unknown>).kode_promo).toBeUndefined();
    });

    it('sukses: keranjang dikosongkan, toast nomor pesanan, dan berpindah ke /akun/pesanan', async () => {
        await keReview('cod');
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(screen.getByTestId('lokasi')).toHaveTextContent('/akun/pesanan'));
        expect(useCartStore.getState().items).toEqual([]);
        expect(addToast).toHaveBeenCalledWith({ type: 'success', title: 'Pesanan Berhasil!', message: 'Nomor pesanan: INV-001' });
    });

    it('gagal: toast error dengan pesan server, keranjang tetap, tidak berpindah halaman, tombol aktif lagi', async () => {
        createOrder.mockRejectedValue(new Error('Stok habis'));
        await keReview('cod');
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Gagal Membuat Pesanan', message: 'Stok habis' }));
        expect(useCartStore.getState().items).toHaveLength(2);
        expect(screen.queryByTestId('lokasi')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Buat Pesanan/ })).toBeEnabled();
    });

    it('gagal tanpa objek Error memakai pesan bawaan "Terjadi kesalahan"', async () => {
        createOrder.mockRejectedValue('x');
        await keReview('cod');
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(addToast).toHaveBeenCalledWith({ type: 'error', title: 'Gagal Membuat Pesanan', message: 'Terjadi kesalahan' }));
    });

    it('selama diproses tombol nonaktif ("Memproses...") dan klik ganda hanya membuat satu pesanan', async () => {
        let selesai!: (v: unknown) => void;
        createOrder.mockReturnValue(new Promise(r => { selesai = r; }));
        await keReview('cod');
        await userEvent.click(buatPesanan());
        const tombol = await screen.findByRole('button', { name: /Memproses/ });
        expect(tombol).toBeDisabled();
        fireEvent.click(tombol);
        expect(createOrder).toHaveBeenCalledTimes(1);
        selesai(ok({ nomor_pesanan: 'INV-002' }));
        await waitFor(() => expect(screen.getByTestId('lokasi')).toHaveTextContent('/akun/pesanan'));
    });

    it('respons success=false tidak mengosongkan keranjang maupun berpindah halaman', async () => {
        createOrder.mockResolvedValue({ success: false, message: 'gagal', data: null } as never);
        await keReview('cod');
        await userEvent.click(buatPesanan());
        await waitFor(() => expect(screen.getByRole('button', { name: /Buat Pesanan/ })).toBeEnabled());
        expect(useCartStore.getState().items).toHaveLength(2);
        expect(screen.queryByTestId('lokasi')).not.toBeInTheDocument();
    });
});
