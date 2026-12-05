import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { orderService } from '../../lib/orderService';
import UserOrderDetail from './UserOrderDetail';

const base = { id: 'o1', nomor_pesanan: 'ORD-1', status: 'shipped', items: [], subtotal: 0, biaya_kirim: 0, diskon: 0, total: 0, metode_pembayaran: 'Transfer', created_at: '2026-09-01T07:00:00Z' };

function renderWith(order: object) {
    vi.spyOn(orderService, 'getOrderById').mockResolvedValue({ success: true, message: '', data: order } as never);
    render(<MemoryRouter initialEntries={['/akun/pesanan/o1']}><Routes><Route path="/akun/pesanan/:id" element={<UserOrderDetail />} /></Routes></MemoryRouter>);
}

describe('UserOrderDetail - riwayat status', () => {
    it('menampilkan riwayat status dengan catatan, terbaru di atas', async () => {
        renderWith({ ...base, riwayat_status: [
            { id: 'h1', status: 'pending_payment', created_at: '2026-09-01T07:00:00Z' },
            { id: 'h2', status: 'shipped', catatan: 'Dikirim pagi', created_at: '2026-09-02T07:00:00Z' },
        ] });
        expect(await screen.findByText('Dikirim pagi')).toBeInTheDocument();
        const labels = Array.from(document.querySelectorAll('.timeline-label')).map((e) => e.textContent);
        expect(labels).toEqual(['Dikirim', 'Menunggu Pembayaran']);
    });

    it('pesanan tanpa riwayat tetap menampilkan satu entri awal', async () => {
        renderWith(base);
        await screen.findByText('Riwayat Status');
        expect(document.querySelectorAll('.timeline-item')).toHaveLength(1);
    });
});
