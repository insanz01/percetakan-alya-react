/**
 * Halaman Riwayat Pesanan (/akun/pesanan).
 * Peran: menampilkan daftar pesanan milik user, dengan pencarian dan filter status.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Package,
    ChevronRight,
    Clock,
    CheckCircle,
    Truck,
    XCircle,
    Eye,
    Loader2,
    Filter,
    Search
} from 'lucide-react';
import { useMyOrders } from '../../hooks';
import { formatPrice } from '../../lib/utils';
import './OrderHistory.css';

// Pemetaan kode status pesanan dari backend -> label Indonesia, warna badge, dan ikon.
const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    pending_payment: { label: 'Menunggu Pembayaran', color: 'yellow', icon: Clock },
    payment_verified: { label: 'Pembayaran Terverifikasi', color: 'blue', icon: CheckCircle },
    file_verification: { label: 'Verifikasi File', color: 'blue', icon: Clock },
    file_rejected: { label: 'File Ditolak', color: 'red', icon: XCircle },
    in_production: { label: 'Dalam Produksi', color: 'purple', icon: Package },
    finishing: { label: 'Finishing', color: 'purple', icon: Package },
    shipped: { label: 'Dikirim', color: 'blue', icon: Truck },
    delivered: { label: 'Selesai', color: 'green', icon: CheckCircle },
    cancelled: { label: 'Dibatalkan', color: 'red', icon: XCircle },
};

/**
 * Komponen OrderHistory.
 * Props: tidak ada.
 * Data: hook useMyOrders() -> orders, isLoading, error.
 * State: searchQuery (kata kunci), filterStatus (status terpilih, 'all' = semua).
 * Alur: ambil pesanan -> filter di sisi klien -> render kartu pesanan.
 * Dirender: spinner / pesan error / state kosong / daftar kartu pesanan.
 */
export default function OrderHistory() {
    const { data: orders, isLoading, error } = useMyOrders();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('all');

    // Filter di klien: cocok jika kata kunci ada di nomor pesanan ATAU nama produk, DAN status sesuai pilihan.
    const filteredOrders = orders?.filter(order => {
        const matchesSearch =
            order.nomor_pesanan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            order.items?.some(item => item.product?.nama?.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesStatus = filterStatus === 'all' || order.status === filterStatus;

        return matchesSearch && matchesStatus;
    });

    // Format tanggal pendek gaya Indonesia (mis. 3 Des 2026).
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });
    };

    // Loading: tampilkan spinner.
    if (isLoading) {
        return (
            <div className="order-history">
                <div className="loading-state">
                    <Loader2 className="spinner" size={48} />
                    <p>Memuat pesanan...</p>
                </div>
            </div>
        );
    }

    // Error: tampilkan pesan error dari hook.
    if (error) {
        return (
            <div className="order-history">
                <div className="error-state">
                    <XCircle size={48} />
                    <p>{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="order-history">
            <div className="section-header">
                <h1>Riwayat Pesanan</h1>
            </div>

            {/* Kolom pencarian dan dropdown filter status */}
            {/* Filters */}
            <div className="order-filters">
                <div className="search-box">
                    <Search size={18} />
                    <input
                        type="text"
                        placeholder="Cari nomor pesanan atau produk..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="filter-select">
                    <Filter size={18} />
                    <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                    >
                        <option value="all">Semua Status</option>
                        <option value="pending_payment">Menunggu Pembayaran</option>
                        <option value="in_production">Dalam Produksi</option>
                        <option value="shipped">Dikirim</option>
                        <option value="delivered">Selesai</option>
                        <option value="cancelled">Dibatalkan</option>
                    </select>
                </div>
            </div>

            {/* Daftar pesanan; jika kosong tampilkan ajakan belanja */}
            {/* Order List */}
            {!filteredOrders || filteredOrders.length === 0 ? (
                <div className="empty-state">
                    <Package size={64} />
                    <h3>Belum Ada Pesanan</h3>
                    <p>Anda belum memiliki riwayat pesanan</p>
                    <Link to="/kategori" className="btn btn-primary">
                        Mulai Belanja
                    </Link>
                </div>
            ) : (
                <div className="order-list">
                    {filteredOrders.map(order => {
                        // Ambil konfigurasi status; jika status tak dikenal, pakai 'pending_payment' sebagai default.
                        const status = statusConfig[order.status] || statusConfig['pending_payment'];
                        const StatusIcon = status.icon;

                        return (
                            <div key={order.id} className="order-card">
                                <div className="order-header">
                                    <div className="order-number">
                                        <span className="label">No. Pesanan</span>
                                        <span className="value">{order.nomor_pesanan}</span>
                                    </div>
                                    <div className="order-date">
                                        {formatDate(order.created_at?.toString() || '')}
                                    </div>
                                    <div className={`order-status status-${status.color}`}>
                                        <StatusIcon size={16} />
                                        <span>{status.label}</span>
                                    </div>
                                </div>

                                <div className="order-items">
                                    {/* Hanya tampilkan 2 produk pertama; sisanya diringkas di bawah. */}
                                    {order.items?.slice(0, 2).map((item, index) => (
                                        <div key={index} className="order-item">
                                            <img
                                                src={item.product?.gambar?.[0] || 'https://via.placeholder.com/80'}
                                                alt={item.product?.nama}
                                            />
                                            <div className="item-info">
                                                <div className="item-name">{item.product?.nama}</div>
                                                <div className="item-qty">Qty: {item.jumlah}</div>
                                            </div>
                                            <div className="item-price">{formatPrice(item.harga_total)}</div>
                                        </div>
                                    ))}
                                    {order.items && order.items.length > 2 && (
                                        <div className="more-items">
                                            +{order.items.length - 2} produk lainnya
                                        </div>
                                    )}
                                </div>

                                <div className="order-footer">
                                    <div className="order-total">
                                        <span className="label">Total Pesanan</span>
                                        <span className="value">{formatPrice(order.total)}</span>
                                    </div>
                                    <Link to={`/akun/pesanan/${order.id}`} className="btn btn-outline btn-sm">
                                        <Eye size={16} />
                                        Lihat Detail
                                        <ChevronRight size={16} />
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
