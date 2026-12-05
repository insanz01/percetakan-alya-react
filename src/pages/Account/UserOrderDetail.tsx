/**
 * Halaman Detail Pesanan milik user (/akun/pesanan/:id).
 * Peran: menampilkan status, item, alamat, ringkasan pembayaran, dan timeline satu pesanan.
 */
import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
    ChevronLeft,
    Package,
    MapPin,
    CreditCard,
    Truck,
    Clock,
    CheckCircle,
    XCircle,
    FileText,
    MessageSquare,
    Loader2,
    Copy,
    HelpCircle
} from 'lucide-react';
import { orderService } from '../../lib/orderService';
import { formatPrice } from '../../lib/utils';
import { useUIStore } from '../../store';
import type { Order } from '../../types';
import './UserOrderDetail.css';

// Pemetaan status pesanan -> label, warna badge, ikon, dan deskripsi singkat untuk user.
const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType; description: string }> = {
    pending_payment: {
        label: 'Menunggu Pembayaran',
        color: 'yellow',
        icon: Clock,
        description: 'Silahkan selesaikan pembayaran Anda'
    },
    payment_verified: {
        label: 'Pembayaran Terverifikasi',
        color: 'blue',
        icon: CheckCircle,
        description: 'Pembayaran Anda telah diterima'
    },
    file_verification: {
        label: 'Verifikasi File',
        color: 'blue',
        icon: FileText,
        description: 'Tim kami sedang memeriksa file desain Anda'
    },
    file_rejected: {
        label: 'File Ditolak',
        color: 'red',
        icon: XCircle,
        description: 'File desain Anda perlu diperbaiki'
    },
    in_production: {
        label: 'Dalam Produksi',
        color: 'purple',
        icon: Package,
        description: 'Pesanan Anda sedang dicetak'
    },
    finishing: {
        label: 'Finishing',
        color: 'purple',
        icon: Package,
        description: 'Proses finishing sedang berlangsung'
    },
    shipped: {
        label: 'Dikirim',
        color: 'blue',
        icon: Truck,
        description: 'Pesanan dalam perjalanan'
    },
    delivered: {
        label: 'Selesai',
        color: 'green',
        icon: CheckCircle,
        description: 'Pesanan telah diterima'
    },
    cancelled: {
        label: 'Dibatalkan',
        color: 'red',
        icon: XCircle,
        description: 'Pesanan telah dibatalkan'
    },
};

// Tahapan alur normal pesanan (urut) untuk pelacak progres; status lain (file_rejected/cancelled) tidak masuk alur.
const STEPS: { key: string; label: string }[] = [
    { key: 'pending_payment', label: 'Menunggu Bayar' },
    { key: 'payment_verified', label: 'Dibayar' },
    { key: 'file_verification', label: 'Cek File' },
    { key: 'in_production', label: 'Produksi' },
    { key: 'finishing', label: 'Finishing' },
    { key: 'shipped', label: 'Dikirim' },
    { key: 'delivered', label: 'Selesai' },
];

/**
 * Komponen UserOrderDetail.
 * Props: tidak ada (id pesanan dari URL lewat useParams).
 * State: order (data pesanan), isLoading.
 * Alur: ambil id dari URL -> fetch pesanan -> simpan ke state -> render detail.
 * Dirender: spinner / 'Pesanan Tidak Ditemukan' / halaman detail lengkap.
 */
export default function UserOrderDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { addToast } = useUIStore();

    const [order, setOrder] = useState<Order | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Ambil pesanan setiap kali id di URL berubah.
    useEffect(() => {
        if (id) {
            fetchOrder();
        }
    }, [id]);

    /**
     * Mengambil detail pesanan dari API (orderService.getOrderById) lalu menyimpannya ke state.
     * Jika gagal: toast error dan kembali ke daftar pesanan.
     */
    const fetchOrder = async () => {
        try {
            const response = await orderService.getOrderById(id!);
            if (response.success) {
                setOrder(response.data);
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal memuat detail pesanan',
            });
            navigate('/akun/pesanan');
        } finally {
            setIsLoading(false);
        }
    };

    // Menyalin nomor pesanan ke clipboard dan memberi notifikasi toast.
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        addToast({
            type: 'success',
            title: 'Copied!',
            message: 'Nomor pesanan disalin',
        });
    };

    // Format tanggal + jam gaya Indonesia (mis. 3 Desember 2026 10.30).
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    // Loading: spinner.
    if (isLoading) {
        return (
            <div className="user-order-detail">
                <div className="container">
                    <div className="loading-state">
                        <Loader2 size={48} className="spinner" />
                        <p>Memuat detail pesanan...</p>
                    </div>
                </div>
            </div>
        );
    }

    // Data tidak ada (mis. gagal/kosong): tampilkan pesan dan tombol kembali.
    if (!order) {
        return (
            <div className="user-order-detail">
                <div className="container">
                    <div className="error-state">
                        <XCircle size={48} />
                        <h3>Pesanan Tidak Ditemukan</h3>
                        <Link to="/akun/pesanan" className="btn btn-primary">
                            Kembali ke Riwayat Pesanan
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    // Pilih konfigurasi status sesuai status pesanan (default: pending_payment).
    const status = statusConfig[order.status] || statusConfig['pending_payment'];
    const StatusIcon = status.icon;

    return (
        <div className="user-order-detail">
            <div className="container">
                {/* Header */}
                <div className="order-header">
                    <Link to="/akun/pesanan" className="back-btn">
                        <ChevronLeft size={20} />
                        Kembali
                    </Link>
                    <div className="order-title">
                        <h1>Detail Pesanan</h1>
                        <div className="order-number-row">
                            <span className="order-id">{order.nomor_pesanan}</span>
                            <button className="copy-btn" onClick={() => copyToClipboard(order.nomor_pesanan)}>
                                <Copy size={14} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Kartu status: ikon, label, dan deskripsi sesuai status pesanan */}
                {/* Status Card */}
                <div className={`status-card status-${status.color}`}>
                    <StatusIcon size={32} />
                    <div className="status-info">
                        <h2>{status.label}</h2>
                        <p>{status.description}</p>
                    </div>
                </div>

                {/* Pelacak progres: tahap yang sudah dilewati/sedang berjalan diberi tanda */}
                {order.status !== 'cancelled' && (
                    <ol className="progress-steps" aria-label="Progres pesanan">
                        {STEPS.map((step, i) => {
                            const current = STEPS.findIndex((x) => x.key === (order.status === 'file_rejected' ? 'file_verification' : order.status));
                            const state = i < current || order.status === 'delivered' ? 'done' : i === current ? 'active' : '';
                            return <li key={step.key} className={`progress-step ${state}`}><span className="dot" />{step.label}</li>;
                        })}
                    </ol>
                )}
                {order.nomor_resi && (
                    <p className="tracking-info"><Truck size={16} /> {order.kurir || 'Kurir'} - No. Resi: <b>{order.nomor_resi}</b></p>
                )}

                <div className="order-content">
                    {/* Main Content */}
                    <div className="order-main">
                        {/* Daftar item: gambar, nama produk, spesifikasi (ukuran/bahan/sisi cetak), qty, harga total */}
                        {/* Order Items */}
                        <div className="detail-section">
                            <h3><Package size={20} /> Item Pesanan</h3>
                            <div className="order-items">
                                {order.items?.map((item, index) => (
                                    <div key={index} className="order-item">
                                        <img
                                            src={item.product?.gambar?.[0] || 'https://via.placeholder.com/80'}
                                            alt={item.product?.nama}
                                        />
                                        <div className="item-info">
                                            <div className="item-name">{item.product?.nama}</div>
                                            <div className="item-specs">
                                                {item.nama_ukuran && <span>{item.nama_ukuran}</span>}
                                                {item.nama_bahan && <span>{item.nama_bahan}</span>}
                                                {item.nama_sisi_cetak && <span>{item.nama_sisi_cetak}</span>}
                                            </div>
                                            <div className="item-qty">Qty: {item.jumlah} pcs</div>
                                        </div>
                                        <div className="item-price">
                                            {formatPrice(item.harga_total)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Alamat pengiriman (snapshot alamat di pesanan) */}
                        {/* Shipping Info */}
                        <div className="detail-section">
                            <h3><MapPin size={20} /> Alamat Pengiriman</h3>
                            <div className="info-card">
                                <p className="recipient">{order.shipping_address?.nama_penerima}</p>
                                <p className="phone">{order.shipping_address?.telepon}</p>
                                <p className="address">{order.shipping_address?.alamat}</p>
                                <p className="location">
                                    {order.shipping_address?.kota}, {order.shipping_address?.provinsi} {order.shipping_address?.kode_pos}
                                </p>
                            </div>
                        </div>

                        {/* Catatan pesanan, hanya muncul jika diisi */}
                        {/* Notes */}
                        {order.catatan && (
                            <div className="detail-section">
                                <h3><MessageSquare size={20} /> Catatan</h3>
                                <p className="order-notes">{order.catatan}</p>
                            </div>
                        )}
                    </div>

                    {/* Sidebar */}
                    <div className="order-sidebar">
                        {/* Ringkasan pembayaran: total = subtotal + ongkir - diskon (nilai dihitung backend); baris diskon hanya jika > 0 */}
                        {/* Payment Summary */}
                        <div className="summary-card">
                            <h3>Ringkasan Pembayaran</h3>
                            <div className="summary-rows">
                                <div className="summary-row">
                                    <span>Subtotal</span>
                                    <span>{formatPrice(order.subtotal)}</span>
                                </div>
                                <div className="summary-row">
                                    <span>Ongkos Kirim</span>
                                    <span>{formatPrice(order.biaya_kirim)}</span>
                                </div>
                                {order.diskon > 0 && (
                                    <div className="summary-row discount">
                                        <span>Diskon</span>
                                        <span>-{formatPrice(order.diskon)}</span>
                                    </div>
                                )}
                                <div className="summary-divider"></div>
                                <div className="summary-row total">
                                    <span>Total</span>
                                    <span>{formatPrice(order.total)}</span>
                                </div>
                            </div>
                            <div className="payment-method">
                                <CreditCard size={16} />
                                <span>{order.metode_pembayaran || 'Transfer Bank'}</span>
                            </div>
                        </div>

                        {/* Timeline: riwayat perubahan status dari backend (terbaru di atas); pesanan lama tanpa riwayat jatuh ke 'Pesanan Dibuat' */}
                        <div className="timeline-card">
                            <h3><Clock size={18} /> Riwayat Status</h3>
                            <div className="timeline">
                                {(order.riwayat_status?.length
                                    ? [...order.riwayat_status].reverse()
                                    : [{ id: 'dibuat', status: 'pending_payment' as const, created_at: order.created_at, catatan: null }]
                                ).map((h) => (
                                    <div key={h.id} className="timeline-item">
                                        <div className="timeline-dot"></div>
                                        <div className="timeline-content">
                                            <span className="timeline-label">{statusConfig[h.status]?.label ?? h.status}</span>
                                            <span className="timeline-date">{formatDate(h.created_at?.toString() || '')}</span>
                                            {h.catatan && <span className="timeline-note">{h.catatan}</span>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Help */}
                        <div className="help-card">
                            <HelpCircle size={24} />
                            <h4>Butuh Bantuan?</h4>
                            <p>Tim kami siap membantu</p>
                            <Link to="/kontak" className="btn btn-outline btn-block">
                                Hubungi Kami
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
