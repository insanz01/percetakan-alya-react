import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('./api')>();
    return { ...actual, api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import { api } from './api';
import { orderService } from './orderService';
import { shippingService } from './shippingService';

const m = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>;
beforeEach(() => { Object.values(m).forEach((f) => f.mockReset()); Object.values(m).forEach((f) => f.mockResolvedValue({})); });

describe('orderService', () => {
    it('endpoint pelanggan', async () => {
        await orderService.getMyOrders();
        await orderService.getOrderById('o1');
        await orderService.getOrderByNumber('INV-1');
        const req = { alamat_pengiriman_id: 'a', metode_pengiriman_id: 'jne_reg', metode_pembayaran: 'transfer', items: [] };
        await orderService.createOrder(req);
        expect(m.get).toHaveBeenCalledWith('/my-orders');
        expect(m.get).toHaveBeenCalledWith('/orders/o1');
        expect(m.get).toHaveBeenCalledWith('/orders/number/INV-1');
        expect(m.post).toHaveBeenCalledWith('/orders', req);
    });

    it('getOrders (admin) default per_page 15 dan menghormati nilai eksplisit', async () => {
        await orderService.getOrders({ status: 'baru' });
        expect(m.get).toHaveBeenLastCalledWith('/admin/orders', { status: 'baru', per_page: 15 });
        await orderService.getOrders({ per_page: 50, page: 2 });
        expect(m.get).toHaveBeenLastCalledWith('/admin/orders', { per_page: 50, page: 2 });
        await orderService.getOrders();
        expect(m.get).toHaveBeenLastCalledWith('/admin/orders', { per_page: 15 });
    });

    it('updateOrderStatus memetakan trackingNumber ke nomor_resi', async () => {
        await orderService.updateOrderStatus('o1', 'dikirim', 'RESI123');
        expect(m.put).toHaveBeenCalledWith('/admin/orders/o1/status', { status: 'dikirim', nomor_resi: 'RESI123' });
    });

    it('updatePaymentStatus memetakan ke status_bayar', async () => {
        await orderService.updatePaymentStatus('o1', 'lunas');
        expect(m.put).toHaveBeenCalledWith('/admin/orders/o1/payment-status', { status_bayar: 'lunas' });
    });

    it('statistik & pesanan terbaru (limit bawaan 10)', async () => {
        await orderService.getStatistics();
        await orderService.getRecentOrders();
        expect(m.get).toHaveBeenCalledWith('/admin/dashboard/stats');
        expect(m.get).toHaveBeenCalledWith('/admin/dashboard/recent-orders', { limit: 10 });
    });
});

describe('shippingService', () => {
    it('memanggil endpoint ongkir', async () => {
        const req = { destination_city: 'Palangka Raya', destination_province: 'Kalteng', weight: 1500 };
        await shippingService.getMethods();
        await shippingService.calculate(req);
        await shippingService.getProvinces();
        expect(m.get).toHaveBeenCalledWith('/shipping/methods');
        expect(m.post).toHaveBeenCalledWith('/shipping/calculate', req);
        expect(m.get).toHaveBeenCalledWith('/shipping/provinces');
    });
});
