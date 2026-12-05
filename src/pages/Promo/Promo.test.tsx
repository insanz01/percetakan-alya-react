import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { promoService } from '../../lib/promoService';
import Promo from './Promo';

vi.mock('../../hooks', () => ({ useProducts: () => ({ data: [] }) }));

const aktif = (kode: string, over = {}) => ({ id: kode, kode, deskripsi: `Promo ${kode}`, tipe: 'percentage', diskon: 10, min_beli: 100000, maks_diskon: 50000, tanggal_berakhir: null, ...over });
const render_ = () => render(<MemoryRouter><Promo /></MemoryRouter>);

describe('halaman Promo (data dari API)', () => {
    beforeEach(() => vi.restoreAllMocks());

    it('menampilkan kode promo aktif dari server dengan syaratnya, tanpa data statis lama', async () => {
        vi.spyOn(promoService, 'getActive').mockResolvedValue({ success: true, message: '', data: [aktif('WELCOME10')] } as never);
        render_();
        expect(await screen.findByText('WELCOME10')).toBeInTheDocument();
        expect(screen.getByText(/Minimal belanja Rp 100\.000, maksimal potongan Rp 50\.000/)).toBeInTheDocument();
        expect(screen.queryByText('AKHIRTAHUN30')).toBeNull();
        expect(screen.queryByText(/2024|2025/)).toBeNull();
    });

    it('hitung mundur tampil hanya bila ada promo berbatas waktu', async () => {
        const besok = new Date(Date.now() + 36 * 3600 * 1000).toISOString();
        vi.spyOn(promoService, 'getActive').mockResolvedValue({ success: true, message: '', data: [aktif('A', { tanggal_berakhir: besok })] } as never);
        render_();
        expect(await screen.findByText(/Promo terdekat berakhir dalam/)).toBeInTheDocument();
    });

    it('tanpa promo aktif: pesan kosong dan tanpa hitung mundur', async () => {
        vi.spyOn(promoService, 'getActive').mockResolvedValue({ success: true, message: '', data: [] } as never);
        render_();
        expect(await screen.findByText('Belum ada kode promo aktif')).toBeInTheDocument();
        expect(screen.queryByText(/berakhir dalam/)).toBeNull();
    });
});
