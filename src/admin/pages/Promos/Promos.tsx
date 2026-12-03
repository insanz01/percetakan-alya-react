/**
 * Promos.tsx
 * Halaman admin "Manajemen Promo": daftar kode promo (kartu) dengan info diskon, masa berlaku,
 * pemakaian, serta tombol tambah/edit/hapus (hapus lewat dialog konfirmasi).
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit2, Trash2, Tag, Calendar, Percent, Clock, Loader2 } from 'lucide-react';
import { usePromos } from '../../../hooks';
import { formatPrice, formatDate } from '../../../lib/utils';
import { promoService } from '../../../lib/promoService';
import { useUIStore } from '../../../store';
import ConfirmDialog from '../../components/ConfirmDialog';
import type { Promo } from '../../../lib/promoService';
import './Promos.css';

// Data promo contoh (dummy): dipakai bila API tidak mengembalikan data (apiPromos kosong/null)
const fallbackPromos: Promo[] = [
    {
        id: '1',
        kode: 'BROSUR20',
        tipe: 'percentage',
        diskon: 20,
        deskripsi: 'Diskon 20% untuk semua produk brosur',
        min_beli: 100000,
        maks_diskon: 50000,
        batas_penggunaan: 100,
        jumlah_penggunaan: 45,
        tanggal_mulai: '2024-12-01',
        tanggal_berakhir: '2024-12-31',
        aktif: true,
        created_at: '2024-12-01',
        updated_at: '2024-12-01',
    },
    {
        id: '2',
        kode: 'KARTUNAMA15',
        tipe: 'percentage',
        diskon: 15,
        deskripsi: 'Diskon 15% untuk kartu nama premium',
        min_beli: 50000,
        maks_diskon: 25000,
        batas_penggunaan: 50,
        jumlah_penggunaan: 23,
        tanggal_mulai: '2024-12-01',
        tanggal_berakhir: '2024-12-15',
        aktif: true,
        created_at: '2024-12-01',
        updated_at: '2024-12-01',
    },
    {
        id: '3',
        kode: 'FREESHIP',
        tipe: 'fixed',
        diskon: 15000,
        deskripsi: 'Gratis ongkir untuk pembelian min Rp 200.000',
        min_beli: 200000,
        maks_diskon: 15000,
        batas_penggunaan: 200,
        jumlah_penggunaan: 156,
        tanggal_mulai: '2024-11-01',
        tanggal_berakhir: '2024-12-31',
        aktif: true,
        created_at: '2024-11-01',
        updated_at: '2024-11-01',
    },
];

/**
 * Komponen halaman daftar promo.
 * Props: tidak ada.
 * State: deletingId (id yang sedang dihapus), promoToDelete (promo menunggu konfirmasi).
 * Alur: usePromos() fetch -> pilih data API atau fallback -> hitung promo aktif -> render kartu.
 * Alur hapus: klik Hapus -> ConfirmDialog -> confirmDeletePromo -> API -> refetch.
 */
export default function Promos() {
    // Fetch promo dari API; refetch untuk memuat ulang setelah hapus
    const { data: apiPromos, isLoading, refetch: refetchPromos } = usePromos();
    const { addToast } = useUIStore();
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [promoToDelete, setPromoToDelete] = useState<Promo | null>(null);

    // Pakai data API; jika tidak ada, pakai fallbackPromos
    const promos = useMemo(() => {
        return apiPromos || fallbackPromos;
    }, [apiPromos]);

    // Hitung promo berstatus aktif untuk subjudul
    const activeCount = promos.filter(p => p.aktif).length;

    /**
     * Dijalankan saat konfirmasi hapus: panggil API hapus, tampilkan toast,
     * muat ulang daftar, lalu tutup dialog. deletingId mencegah klik ganda.
     */
    const confirmDeletePromo = async () => {
        if (!promoToDelete) return;

        setDeletingId(promoToDelete.id);
        try {
            // Panggilan API hapus promo
            await promoService.deletePromo(promoToDelete.id);
            addToast({ type: 'success', title: 'Promo dihapus', message: promoToDelete.kode });
            refetchPromos();
            setPromoToDelete(null);
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Gagal menghapus promo',
                message: error instanceof Error ? error.message : 'Terjadi kesalahan, silakan coba lagi',
            });
        } finally {
            setDeletingId(null);
        }
    };

    // Tampilan loading
    if (isLoading) {
        return (
            <div className="admin-promos">
                <div className="loading-state">
                    <Loader2 size={48} className="animate-spin" />
                    <p>Memuat promo...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-promos">
            {/* Header */}
            <div className="page-header">
                <div className="page-header-left">
                    <h2>Manajemen Promo</h2>
                    <p>{activeCount} promo aktif</p>
                </div>
                <Link to="/admin/promos/new" className="btn btn-primary">
                    <Plus size={20} />
                    Buat Promo Baru
                </Link>
            </div>

            {/* Grid kartu promo: tipe, status, kode, nilai diskon, periode, pemakaian, aksi */}
            <div className="promos-grid">
                {promos.map((promo) => (
                    <div key={promo.id} className="promo-card">
                        <div className="promo-card-header">
                            <span className="promo-type-badge">
                                {promo.tipe === 'percentage' ? <Percent size={14} /> : null}
                                {promo.tipe === 'percentage' ? 'Persentase' : 'Fixed'}
                            </span>
                            <span className={`promo-status ${promo.aktif ? 'active' : 'inactive'}`}>
                                {promo.aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                        </div>

                        <div className="promo-code-display">
                            <Tag size={20} />
                            <span className="promo-code">{promo.kode}</span>
                        </div>

                        <div className="promo-discount">
                            {/* Persentase tampil "x% OFF", tipe fixed tampil nominal rupiah */}
                            {promo.tipe === 'percentage'
                                ? `${promo.diskon}% OFF`
                                : formatPrice(promo.diskon)
                            }
                        </div>

                        <p className="promo-description">{promo.deskripsi}</p>

                        <div className="promo-details">
                            <div className="promo-detail-item">
                                <Calendar size={14} />
                                <span>{promo.tanggal_mulai ? formatDate(promo.tanggal_mulai) : '-'} - {promo.tanggal_berakhir ? formatDate(promo.tanggal_berakhir) : '-'}</span>
                            </div>
                            <div className="promo-detail-item">
                                <Clock size={14} />
                                <span>Digunakan: {promo.jumlah_penggunaan}/{promo.batas_penggunaan || '∞'}</span>
                            </div>
                        </div>

                        {/* Bar pemakaian = terpakai / batas * 100 (hanya jika ada batas) */}
                        {promo.batas_penggunaan && (
                            <div className="promo-usage-bar">
                                <div
                                    className="promo-usage-fill"
                                    style={{ width: `${(promo.jumlah_penggunaan / promo.batas_penggunaan) * 100}%` }}
                                />
                            </div>
                        )}

                        <div className="promo-card-actions">
                            <Link to={`/admin/promos/${promo.id}/edit`} className="action-btn edit">
                                <Edit2 size={18} />
                                Edit
                            </Link>
                            <button
                                className="action-btn delete"
                                disabled={deletingId === promo.id}
                                onClick={() => setPromoToDelete(promo)}
                            >
                                <Trash2 size={18} />
                                {deletingId === promo.id ? 'Menghapus...' : 'Hapus'}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Dialog konfirmasi hapus */}
            <ConfirmDialog
                open={!!promoToDelete}
                title="Hapus Promo"
                message={`Hapus promo "${promoToDelete?.kode}"? Tindakan ini tidak bisa dibatalkan.`}
                isLoading={deletingId === promoToDelete?.id}
                onConfirm={confirmDeletePromo}
                onCancel={() => setPromoToDelete(null)}
            />
        </div>
    );
}
