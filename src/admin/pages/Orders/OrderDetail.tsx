/**
 * OrderDetail.tsx
 * Halaman admin "Detail Pesanan": menampilkan item, file desain, catatan, info pelanggan,
 * alamat kirim, ringkasan pembayaran, timeline; admin dapat mengubah status pesanan & pembayaran.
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
    Download,
    MessageSquare,
    Loader2,
    Copy
} from 'lucide-react';
import { orderService } from '../../../lib/orderService';
import { formatPrice } from '../../../lib/utils';
import { useUIStore } from '../../../store';
import type { Order } from '../../../types';
import './OrderDetail.css';

// Peta status pesanan -> label, warna, dan komponen ikon (disimpan sebagai komponen agar bisa dirender dinamis)
const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    pending_payment: { label: 'Menunggu Pembayaran', color: 'yellow', icon: Clock },
    payment_verified: { label: 'Pembayaran Terverifikasi', color: 'blue', icon: CheckCircle },
    file_verification: { label: 'Verifikasi File', color: 'blue', icon: FileText },
    file_rejected: { label: 'File Ditolak', color: 'red', icon: XCircle },
    in_production: { label: 'Dalam Produksi', color: 'purple', icon: Package },
    finishing: { label: 'Finishing', color: 'purple', icon: Package },
    shipped: { label: 'Dikirim', color: 'blue', icon: Truck },
    delivered: { label: 'Selesai', color: 'green', icon: CheckCircle },
    cancelled: { label: 'Dibatalkan', color: 'red', icon: XCircle },
};

// Peta status pembayaran -> label dan warna
const paymentStatusConfig: Record<string, { label: string; color: string }> = {
    pending: { label: 'Menunggu', color: 'yellow' },
    paid: { label: 'Lunas', color: 'green' },
    failed: { label: 'Gagal', color: 'red' },
    refunded: { label: 'Dikembalikan', color: 'gray' },
};

/**
 * Komponen detail pesanan.
 * Props: tidak ada (id pesanan dari URL lewat useParams).
 * State: order (data pesanan), isLoading (memuat), isUpdating (sedang mengubah status).
 * Alur: useEffect -> fetchOrder -> simpan ke state -> render; ubah status via dropdown -> API -> state diperbarui.
 */
export default function OrderDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { addToast } = useUIStore();

    const [order, setOrder] = useState<Order | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);

    // useEffect: ambil data pesanan setiap kali id di URL berubah
    useEffect(() => {
        if (id) {
            fetchOrder();
        }
    }, [id]);

    // Ambil detail pesanan dari API; gagal -> toast error & kembali ke daftar
    const fetchOrder = async () => {
        try {
            // Panggilan API ambil pesanan berdasarkan id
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
            navigate('/admin/orders');
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Ubah status pesanan (parameter: kode status baru). Panggil API, lalu ganti state order
     * dengan data terbaru dari server dan tampilkan toast. isUpdating menonaktifkan dropdown selama proses.
     */
    const handleUpdateStatus = async (newStatus: string) => {
        setIsUpdating(true);
        try {
            // Panggilan API ubah status pesanan
            const response = await orderService.updateOrderStatus(id!, newStatus);
            if (response.success) {
                setOrder(response.data);
                addToast({
                    type: 'success',
                    title: 'Berhasil',
                    message: `Status pesanan diubah menjadi ${statusConfig[newStatus]?.label || newStatus}`,
                });
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal mengubah status pesanan',
            });
        } finally {
            setIsUpdating(false);
        }
    };

    /**
     * Ubah status pembayaran (parameter: kode status baru). Alur sama seperti handleUpdateStatus.
     */
    const handleUpdatePaymentStatus = async (newStatus: string) => {
        setIsUpdating(true);
        try {
            // Panggilan API ubah status pembayaran
            const response = await orderService.updatePaymentStatus(id!, newStatus);
            if (response.success) {
                setOrder(response.data);
                addToast({
                    type: 'success',
                    title: 'Berhasil',
                    message: `Status pembayaran diubah menjadi ${paymentStatusConfig[newStatus]?.label || newStatus}`,
                });
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal mengubah status pembayaran',
            });
        } finally {
            setIsUpdating(false);
        }
    };

    // Salin teks (nomor pesanan) ke clipboard lalu tampilkan toast
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        addToast({
            type: 'success',
            title: 'Copied!',
            message: 'Teks berhasil disalin',
        });
    };

    // Format tanggal-jam lokal Indonesia (fungsi lokal, bukan formatDate dari lib/utils)
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    // Tampilan loading
    if (isLoading) {
        return (
            <div className="admin-order-detail">
                <div className="loading-state">
                    <Loader2 size={48} className="animate-spin" />
                    <p>Memuat detail pesanan...</p>
                </div>
            </div>
        );
    }

    // Pesanan tidak ditemukan / gagal dimuat
    if (!order) {
        return (
            <div className="admin-order-detail">
                <div className="error-state">
                    <XCircle size={48} />
                    <h3>Pesanan Tidak Ditemukan</h3>
                    <Link to="/admin/orders" className="btn btn-primary">
                        Kembali ke Daftar Pesanan
                    </Link>
                </div>
            </div>
        );
    }

    // Ambil konfigurasi tampilan status; fallback ke 'pending_payment' bila kode tidak dikenal
    const status = statusConfig[order.status] || statusConfig['pending_payment'];
    const paymentStatus = paymentStatusConfig[order.status_bayar] || paymentStatusConfig['pending'];
    const StatusIcon = status.icon;

    return (
        <div className="admin-order-detail">
            {/* Header */}
            <div className="page-header">
                <div className="page-header-left">
                    <Link to="/admin/orders" className="back-btn">
                        <ChevronLeft size={20} />
                        Kembali
                    </Link>
                    <div>
                        <h2>Detail Pesanan</h2>
                        <div className="order-number-row">
                            <span className="order-number">{order.nomor_pesanan}</span>
                            <button className="copy-btn" onClick={() => copyToClipboard(order.nomor_pesanan)}>
                                <Copy size={14} />
                            </button>
                        </div>
                    </div>
                </div>
                <div className="header-actions">
                    <div className={`status-badge status-${status.color}`}>
                        <StatusIcon size={16} />
                        {status.label}
                    </div>
                </div>
            </div>

            <div className="order-detail-content">
                {/* Kolom kiri: item, file desain, catatan */}
                <div className="order-main">
                    {/* Daftar item: gambar, nama produk, spesifikasi, jumlah, harga satuan & total */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3><Package size={20} /> Item Pesanan</h3>
                        </div>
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
                                        <div className="item-qty">Qty: {item.jumlah}</div>
                                    </div>
                                    <div className="item-price">
                                        <div className="unit-price">{formatPrice(item.harga_satuan)}/pcs</div>
                                        <div className="total-price">{formatPrice(item.harga_total)}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* File desain yang diunggah pelanggan (tautan unduh), atau pesan kosong */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3><FileText size={20} /> File Desain</h3>
                        </div>
                        <div className="design-files">
                            {order.items?.some(item => item.tautan_file_diunggah) ? (
                                order.items.map((item, index) => (
                                    item.tautan_file_diunggah && (
                                        <div key={index} className="file-item">
                                            <FileText size={24} />
                                            <div className="file-info">
                                                <span className="file-name">{item.nama_file_diunggah || 'Design File'}</span>
                                                <span className="file-size">{item.product?.nama}</span>
                                            </div>
                                            <a
                                                href={item.tautan_file_diunggah}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="btn btn-ghost btn-sm"
                                            >
                                                <Download size={16} />
                                                Download
                                            </a>
                                        </div>
                                    )
                                ))
                            ) : (
                                <div className="no-files">
                                    <FileText size={32} />
                                    <p>Belum ada file desain yang diupload</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Order Notes */}
                    {order.catatan && (
                        <div className="detail-card">
                            <div className="card-header">
                                <h3><MessageSquare size={20} /> Catatan Pesanan</h3>
                            </div>
                            <p className="order-notes">{order.catatan}</p>
                        </div>
                    )}
                </div>

                {/* Kolom kanan: update status, pelanggan, alamat, pembayaran, timeline */}
                <div className="order-sidebar">
                    {/* Dropdown ubah status pesanan & pembayaran: onChange langsung memanggil API */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3>Update Status</h3>
                        </div>
                        <div className="status-update">
                            <label>Status Pesanan</label>
                            <select
                                value={order.status}
                                onChange={(e) => handleUpdateStatus(e.target.value)}
                                disabled={isUpdating}
                            >
                                {Object.entries(statusConfig).map(([key, config]) => (
                                    <option key={key} value={key}>{config.label}</option>
                                ))}
                            </select>

                            <label>Status Pembayaran</label>
                            <select
                                value={order.status_bayar}
                                onChange={(e) => handleUpdatePaymentStatus(e.target.value)}
                                disabled={isUpdating}
                            >
                                {Object.entries(paymentStatusConfig).map(([key, config]) => (
                                    <option key={key} value={key}>{config.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Customer Info */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3>Informasi Pelanggan</h3>
                        </div>
                        <div className="customer-info">
                            <div className="info-row">
                                <span className="label">Nama</span>
                                <span className="value">{order.user?.nama}</span>
                            </div>
                            <div className="info-row">
                                <span className="label">Email</span>
                                <span className="value">{order.user?.email}</span>
                            </div>
                            <div className="info-row">
                                <span className="label">Telepon</span>
                                <span className="value">{order.user?.telepon || '-'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Shipping Info */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3><MapPin size={18} /> Alamat Pengiriman</h3>
                        </div>
                        <div className="shipping-info">
                            <p className="recipient">{order.shipping_address?.nama_penerima}</p>
                            <p className="phone">{order.shipping_address?.telepon}</p>
                            <p className="address">{order.shipping_address?.alamat}</p>
                            <p className="location">
                                {order.shipping_address?.kota}, {order.shipping_address?.provinsi} {order.shipping_address?.kode_pos}
                            </p>
                        </div>
                    </div>

                    {/* Ringkasan pembayaran: subtotal + ongkir - diskon = total */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3><CreditCard size={18} /> Ringkasan Pembayaran</h3>
                        </div>
                        <div className="payment-summary">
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
                            <div className="payment-status-row">
                                <span>Status Pembayaran</span>
                                <span className={`payment-badge status-${paymentStatus.color}`}>
                                    {paymentStatus.label}
                                </span>
                            </div>
                            <div className="payment-method">
                                <span>Metode</span>
                                <span>{order.metode_pembayaran || '-'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Timeline: waktu dibuat dan (jika berbeda) waktu terakhir diperbarui */}
                    <div className="detail-card">
                        <div className="card-header">
                            <h3><Clock size={18} /> Timeline</h3>
                        </div>
                        <div className="order-timeline">
                            <div className="timeline-item">
                                <div className="timeline-dot"></div>
                                <div className="timeline-content">
                                    <span className="timeline-label">Pesanan Dibuat</span>
                                    <span className="timeline-date">{formatDate(order.created_at?.toString() || '')}</span>
                                </div>
                            </div>
                            {order.updated_at && order.updated_at !== order.created_at && (
                                <div className="timeline-item">
                                    <div className="timeline-dot"></div>
                                    <div className="timeline-content">
                                        <span className="timeline-label">Terakhir Diupdate</span>
                                        <span className="timeline-date">{formatDate(order.updated_at.toString())}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
