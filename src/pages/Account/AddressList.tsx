/**
 * Halaman Daftar Alamat Pengiriman (/akun/alamat).
 * Peran: CRUD alamat user (lihat, tambah, ubah, hapus) lewat API /addresses, form di dalam modal.
 */
import { useState, useEffect } from 'react';
import {
    MapPin,
    Plus,
    Edit2,
    Trash2,
    Star,
    X,
    Loader2,
    Check
} from 'lucide-react';
import { useUIStore } from '../../store';
import { api, ApiResponse } from '../../lib/api';
import './AddressList.css';

// Bentuk data alamat dari API (utama = alamat default).
interface ShippingAddress {
    id: string;
    nama_penerima: string;
    telepon: string;
    alamat: string;
    kota: string;
    provinsi: string;
    kode_pos: string;
    utama: boolean;
}

/**
 * Komponen AddressList.
 * Props: tidak ada.
 * State: addresses (daftar), isLoading, showModal (modal terbuka), editingAddress (null = mode tambah),
 *   isSaving, formData (isi form).
 * Alur: fetch daftar -> render kartu -> tombol tambah/edit membuka modal -> submit POST/PUT -> fetch ulang.
 * Dirender: spinner / state kosong / kartu alamat + modal form.
 */
export default function AddressList() {
    const { addToast } = useUIStore();
    const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingAddress, setEditingAddress] = useState<ShippingAddress | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [formData, setFormData] = useState({
        nama_penerima: '',
        telepon: '',
        alamat: '',
        kota: '',
        provinsi: '',
        kode_pos: '',
        utama: false,
    });

    // Saat mount: muat daftar alamat.
    useEffect(() => {
        fetchAddresses();
    }, []);

    // GET /addresses -> simpan ke state addresses. Gagal -> toast error.
    const fetchAddresses = async () => {
        try {
            const response = await api.get<ApiResponse<ShippingAddress[]>>('/addresses');
            if (response.success) {
                setAddresses(response.data);
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal memuat alamat',
            });
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Membuka modal. Dengan parameter address -> mode edit (form diisi data lama);
     * tanpa parameter -> mode tambah (form dikosongkan).
     */
    const handleOpenModal = (address?: ShippingAddress) => {
        if (address) {
            setEditingAddress(address);
            setFormData({
                nama_penerima: address.nama_penerima,
                telepon: address.telepon,
                alamat: address.alamat,
                kota: address.kota,
                provinsi: address.provinsi,
                kode_pos: address.kode_pos,
                utama: address.utama,
            });
        } else {
            setEditingAddress(null);
            setFormData({
                nama_penerima: '',
                telepon: '',
                alamat: '',
                kota: '',
                provinsi: '',
                kode_pos: '',
                utama: false,
            });
        }
        setShowModal(true);
    };

    // Menutup modal dan menghapus status edit.
    const handleCloseModal = () => {
        setShowModal(false);
        setEditingAddress(null);
    };

    // Handler umum input form; checkbox memakai nilai checked, lainnya memakai value.
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
        }));
    };

    /**
     * Submit form alamat.
     * Mode edit -> PUT /addresses/:id; mode tambah -> POST /addresses.
     * Validasi dasar memakai atribut 'required' di input HTML. Sukses -> tutup modal & muat ulang daftar.
     */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        try {
            if (editingAddress) {
                await api.put(`/addresses/${editingAddress.id}`, formData);
                addToast({
                    type: 'success',
                    title: 'Berhasil',
                    message: 'Alamat berhasil diperbarui',
                });
            } else {
                await api.post('/addresses', formData);
                addToast({
                    type: 'success',
                    title: 'Berhasil',
                    message: 'Alamat baru berhasil ditambahkan',
                });
            }
            handleCloseModal();
            fetchAddresses();
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: error instanceof Error ? error.message : 'Gagal menyimpan alamat',
            });
        } finally {
            setIsSaving(false);
        }
    };

    // Hapus alamat: minta konfirmasi dulu (confirm), lalu DELETE /addresses/:id dan muat ulang daftar.
    const handleDelete = async (id: string) => {
        if (!confirm('Apakah Anda yakin ingin menghapus alamat ini?')) return;

        try {
            await api.delete(`/addresses/${id}`);
            addToast({
                type: 'success',
                title: 'Berhasil',
                message: 'Alamat berhasil dihapus',
            });
            fetchAddresses();
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal menghapus alamat',
            });
        }
    };

    // Daftar provinsi untuk dropdown.
    const provinces = [
        'Aceh', 'Bali', 'Banten', 'Bengkulu', 'DI Yogyakarta', 'DKI Jakarta',
        'Gorontalo', 'Jambi', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur',
        'Kalimantan Barat', 'Kalimantan Selatan', 'Kalimantan Tengah',
        'Kalimantan Timur', 'Kalimantan Utara', 'Kepulauan Bangka Belitung',
        'Kepulauan Riau', 'Lampung', 'Maluku', 'Maluku Utara',
        'Nusa Tenggara Barat', 'Nusa Tenggara Timur', 'Papua', 'Papua Barat',
        'Papua Barat Daya', 'Papua Pegunungan', 'Papua Selatan', 'Papua Tengah',
        'Riau', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tengah',
        'Sulawesi Tenggara', 'Sulawesi Utara', 'Sumatera Barat',
        'Sumatera Selatan', 'Sumatera Utara',
    ];

    // Loading: spinner.
    if (isLoading) {
        return (
            <div className="address-list">
                <div className="loading-state">
                    <Loader2 className="spinner" size={48} />
                    <p>Memuat alamat...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="address-list">
            <div className="section-header">
                <h1>Alamat Pengiriman</h1>
                <button className="btn btn-primary" onClick={() => handleOpenModal()}>
                    <Plus size={18} />
                    Tambah Alamat
                </button>
            </div>

            {/* Jika belum ada alamat tampilkan state kosong, jika ada tampilkan kartu */}
            {addresses.length === 0 ? (
                <div className="empty-state">
                    <MapPin size={64} />
                    <h3>Belum Ada Alamat</h3>
                    <p>Tambahkan alamat pengiriman untuk memudahkan checkout</p>
                    <button className="btn btn-primary" onClick={() => handleOpenModal()}>
                        <Plus size={18} />
                        Tambah Alamat Pertama
                    </button>
                </div>
            ) : (
                <div className="address-cards">
                    {addresses.map(address => (
                        <div key={address.id} className={`address-card ${address.utama ? 'default' : ''}`}>
                            {address.utama && (
                                <div className="default-badge">
                                    <Star size={14} />
                                    Alamat Utama
                                </div>
                            )}
                            <div className="address-content">
                                <div className="recipient-name">{address.nama_penerima}</div>
                                <div className="recipient-phone">{address.telepon}</div>
                                <div className="address-text">
                                    {address.alamat}
                                </div>
                                <div className="address-location">
                                    {address.kota}, {address.provinsi} {address.kode_pos}
                                </div>
                            </div>
                            <div className="address-actions">
                                <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleOpenModal(address)}
                                >
                                    <Edit2 size={16} />
                                    Edit
                                </button>
                                <button
                                    className="btn btn-ghost btn-sm text-error"
                                    onClick={() => handleDelete(address.id)}
                                >
                                    <Trash2 size={16} />
                                    Hapus
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal form tambah/edit alamat; klik overlay menutup, klik isi modal tidak (stopPropagation) */}
            {/* Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={handleCloseModal}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingAddress ? 'Edit Alamat' : 'Tambah Alamat Baru'}</h2>
                            <button className="modal-close" onClick={handleCloseModal}>
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="address-form">
                            <div className="form-group">
                                <label>Nama Penerima</label>
                                <input
                                    type="text"
                                    name="nama_penerima"
                                    value={formData.nama_penerima}
                                    onChange={handleChange}
                                    placeholder="Nama lengkap penerima"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Nomor Telepon</label>
                                <input
                                    type="tel"
                                    name="telepon"
                                    value={formData.telepon}
                                    onChange={handleChange}
                                    placeholder="08xxxxxxxxxx"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Alamat Lengkap</label>
                                <textarea
                                    name="alamat"
                                    value={formData.alamat}
                                    onChange={handleChange}
                                    placeholder="Nama jalan, nomor rumah, RT/RW, dll"
                                    rows={3}
                                    required
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Kota/Kabupaten</label>
                                    <input
                                        type="text"
                                        name="kota"
                                        value={formData.kota}
                                        onChange={handleChange}
                                        placeholder="Jakarta Selatan"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Kode Pos</label>
                                    <input
                                        type="text"
                                        name="kode_pos"
                                        value={formData.kode_pos}
                                        onChange={handleChange}
                                        placeholder="12345"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Provinsi</label>
                                <select
                                    name="provinsi"
                                    value={formData.provinsi}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="">Pilih Provinsi</option>
                                    {/* Opsi provinsi dari array provinces */}
                                    {provinces.map(prov => (
                                        <option key={prov} value={prov}>{prov}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group checkbox-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="utama"
                                        checked={formData.utama}
                                        onChange={handleChange}
                                    />
                                    <span className="checkmark"></span>
                                    Jadikan alamat utama
                                </label>
                            </div>

                            <div className="form-actions">
                                <button type="button" className="btn btn-outline" onClick={handleCloseModal}>
                                    Batal
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                                    {isSaving ? (
                                        <>
                                            <Loader2 className="spinner" size={18} />
                                            Menyimpan...
                                        </>
                                    ) : (
                                        <>
                                            <Check size={18} />
                                            Simpan Alamat
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
