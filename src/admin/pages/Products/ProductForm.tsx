/**
 * ProductForm.tsx
 * Form tambah / edit produk (halaman paling kompleks di admin). Ada `id` di URL -> mode edit.
 * Terdiri dari 5 tab: Informasi Dasar, Opsi Produk (ukuran/bahan/sisi cetak/finishing),
 * Harga & Tier, Template Desain (hanya mode edit), dan Pengaturan.
 * Penting: nama field form (Inggris) dipetakan ke nama field API (Indonesia) saat load & submit.
 */
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    ChevronLeft,
    Save,
    Plus,
    Trash2,
    Loader2
} from 'lucide-react';
import { productService } from '../../../lib/productService';
import { fileService } from '../../../lib/fileService';
import { useCategories } from '../../../hooks';
import { useUIStore } from '../../../store';
import { ImageUploader } from '../../../components';
import ConfirmDialog from '../../components/ConfirmDialog';
import type { Product, ProductDesignTemplate, QuantityTier } from '../../../types';
import './ProductForm.css';

// Tipe opsi-opsi produk: ukuran (pengali harga), bahan (harga tambahan), sisi cetak (pengali), finishing (harga tetap)
interface SizeOption {
    id: string;
    name: string;
    dimensions?: string;
    priceMultiplier: number;
}

interface MaterialOption {
    id: string;
    name: string;
    description?: string;
    pricePerUnit: number;
}

interface PrintSideOption {
    id: string;
    name: string;
    priceMultiplier: number;
}

interface FinishingOption {
    id: string;
    name: string;
    price: number;
}

// Bentuk seluruh data form produk dalam satu objek state
interface ProductFormData {
    name: string;
    slug: string;
    shortDescription: string;
    description: string;
    categoryId: string;
    basePrice: number;
    minOrderQty: number;
    estimatedDays: number;
    weightPerPiece: number;
    images: string[];
    sizes: SizeOption[];
    materials: MaterialOption[];
    printSides: PrintSideOption[];
    finishings: FinishingOption[];
    quantityTiers: QuantityTier[];
    isBestSeller: boolean;
    isPromo: boolean;
    isRetailProduct?: boolean;
    isActive: boolean;
    promoPercentage?: number;
    requiresDesignFile?: boolean;
    allowedFileTypes: string[];
    maxFileSize: number;
}

// Nilai awal form produk baru (satu tier harga awal, format file default)
const defaultFormData: ProductFormData = {
    name: '',
    slug: '',
    shortDescription: '',
    description: '',
    categoryId: '',
    basePrice: 0,
    minOrderQty: 100,
    estimatedDays: 3,
    weightPerPiece: 10,
    images: [],
    sizes: [],
    materials: [],
    printSides: [],
    finishings: [],
    quantityTiers: [{ minQty: 100, maxQty: 499, pricePerUnit: 0 }],
    isBestSeller: false,
    isPromo: false,
    isRetailProduct: false,
    isActive: true,
    promoPercentage: undefined,
    requiresDesignFile: true,
    allowedFileTypes: ['pdf', 'ai', 'psd', 'jpg', 'png'],
    maxFileSize: 50,
};

/**
 * Komponen form produk.
 * Props: tidak ada (id dari URL lewat useParams).
 * State: formData (isi form), isLoading, isSaving, activeTab, templates (template desain produk),
 *        templateToDelete / deletingTemplateId (hapus template), newTemplateName, isUploadingTemplate.
 * Alur: (edit) useEffect -> fetchProduct -> isi formData & templates; user mengisi per tab
 *       -> handleSubmit -> validasi -> payload -> API create/update -> navigasi ke daftar.
 */
export default function ProductForm() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { addToast } = useUIStore();
    // true bila ada id di URL (mode edit)
    const isEdit = !!id;

    // Daftar kategori untuk dropdown (fetch dari API)
    const { data: categories } = useCategories();
    const [formData, setFormData] = useState<ProductFormData>(defaultFormData);
    const [isLoading, setIsLoading] = useState(isEdit);
    const [isSaving, setIsSaving] = useState(false);
    const [activeTab, setActiveTab] = useState<'basic' | 'options' | 'pricing' | 'templates' | 'settings'>('basic');

    const [templates, setTemplates] = useState<ProductDesignTemplate[]>([]);
    const [templateToDelete, setTemplateToDelete] = useState<ProductDesignTemplate | null>(null);
    const [deletingTemplateId, setDeletingTemplateId] = useState<string | null>(null);
    const [newTemplateName, setNewTemplateName] = useState('');
    const [isUploadingTemplate, setIsUploadingTemplate] = useState(false);

    // useEffect: mode edit -> ambil data produk dari API sekali per id
    useEffect(() => {
        if (isEdit && id) {
            fetchProduct();
        }
    }, [id, isEdit]);

    // Ambil produk dari API lalu petakan field API (nama, hargaDasar, dst.) ke formData; gagal -> kembali ke daftar
    const fetchProduct = async () => {
        try {
            // Panggilan API ambil produk berdasarkan id
            const response = await productService.getProductById(id!);
            if (response.success) {
                const product = response.data;
                setFormData({
                    name: product.nama,
                    slug: product.slug,
                    shortDescription: product.deskripsiSingkat,
                    description: product.deskripsi,
                    categoryId: product.kategoriId,
                    basePrice: product.hargaDasar,
                    minOrderQty: product.minPesan,
                    estimatedDays: product.estimasiHari,
                    weightPerPiece: product.beratPerPcs || 10,
                    images: product.gambar,
                    sizes: product.ukuran,
                    materials: product.bahan,
                    printSides: product.sisiCetak,
                    finishings: product.finishing,
                    quantityTiers: product.tierJumlah,
                    isBestSeller: product.terlaris,
                    isPromo: product.promo,
                    isRetailProduct: product.produkRetail,
                    isActive: product.aktif ?? true,
                    promoPercentage: product.persenPromo,
                    requiresDesignFile: product.butuhFileDesain !== false,
                    allowedFileTypes: product.tipeFileDiperbolehkan,
                    maxFileSize: product.ukuranFileMaks,
                });
                setTemplates(product.templateDesain || []);
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal memuat data produk',
            });
            navigate('/admin/products');
        } finally {
            setIsLoading(false);
        }
    };

    // Buat slug URL dari nama (huruf kecil, hapus simbol, spasi -> '-')
    const generateSlug = (name: string) => {
        return name.toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-');
    };

    /**
     * Handler umum untuk input bernama (name = nama field di formData).
     * checkbox -> boolean; number -> angka (kosong/NaN jadi 0); lainnya -> string.
     * Khusus mode tambah: mengetik nama otomatis mengisi slug.
     */
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;

        if (type === 'checkbox') {
            setFormData(prev => ({
                ...prev,
                [name]: (e.target as HTMLInputElement).checked,
            }));
        } else if (type === 'number') {
            setFormData(prev => ({
                ...prev,
                [name]: parseFloat(value) || 0,
            }));
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: value,
                ...(name === 'name' && !isEdit ? { slug: generateSlug(value) } : {}),
            }));
        }
    };

    // ---- Handler opsi Ukuran: tambah (id sementara dari Date.now), ubah satu field, hapus berdasarkan index ----
    const addSize = () => {
        setFormData(prev => ({
            ...prev,
            sizes: [...prev.sizes, { id: Date.now().toString(), name: '', dimensions: '', priceMultiplier: 1 }],
        }));
    };

    const updateSize = (index: number, field: keyof SizeOption, value: string | number) => {
        setFormData(prev => ({
            ...prev,
            sizes: prev.sizes.map((size, i) =>
                i === index ? { ...size, [field]: value } : size
            ),
        }));
    };

    const removeSize = (index: number) => {
        setFormData(prev => ({
            ...prev,
            sizes: prev.sizes.filter((_, i) => i !== index),
        }));
    };

    // ---- Handler opsi Material/Bahan (pola sama seperti ukuran) ----
    const addMaterial = () => {
        setFormData(prev => ({
            ...prev,
            materials: [...prev.materials, { id: Date.now().toString(), name: '', description: '', pricePerUnit: 0 }],
        }));
    };

    const updateMaterial = (index: number, field: keyof MaterialOption, value: string | number) => {
        setFormData(prev => ({
            ...prev,
            materials: prev.materials.map((mat, i) =>
                i === index ? { ...mat, [field]: value } : mat
            ),
        }));
    };

    const removeMaterial = (index: number) => {
        setFormData(prev => ({
            ...prev,
            materials: prev.materials.filter((_, i) => i !== index),
        }));
    };

    // ---- Handler opsi Sisi Cetak ----
    const addPrintSide = () => {
        setFormData(prev => ({
            ...prev,
            printSides: [...prev.printSides, { id: Date.now().toString(), name: '', priceMultiplier: 1 }],
        }));
    };

    const updatePrintSide = (index: number, field: keyof PrintSideOption, value: string | number) => {
        setFormData(prev => ({
            ...prev,
            printSides: prev.printSides.map((ps, i) =>
                i === index ? { ...ps, [field]: value } : ps
            ),
        }));
    };

    const removePrintSide = (index: number) => {
        setFormData(prev => ({
            ...prev,
            printSides: prev.printSides.filter((_, i) => i !== index),
        }));
    };

    // ---- Handler opsi Finishing ----
    const addFinishing = () => {
        setFormData(prev => ({
            ...prev,
            finishings: [...prev.finishings, { id: Date.now().toString(), name: '', price: 0 }],
        }));
    };

    const updateFinishing = (index: number, field: keyof FinishingOption, value: string | number) => {
        setFormData(prev => ({
            ...prev,
            finishings: prev.finishings.map((fin, i) =>
                i === index ? { ...fin, [field]: value } : fin
            ),
        }));
    };

    const removeFinishing = (index: number) => {
        setFormData(prev => ({
            ...prev,
            finishings: prev.finishings.filter((_, i) => i !== index),
        }));
    };

    // ---- Handler tier harga per jumlah. Tier baru otomatis melanjutkan rentang tier terakhir (min = max lama + 1) ----
    const addTier = () => {
        const lastTier = formData.quantityTiers[formData.quantityTiers.length - 1];
        setFormData(prev => ({
            ...prev,
            quantityTiers: [...prev.quantityTiers, {
                minQty: (lastTier?.maxQty || 0) + 1,
                maxQty: (lastTier?.maxQty || 0) + 500,
                pricePerUnit: lastTier?.pricePerUnit || 0
            }],
        }));
    };

    const updateTier = (index: number, field: keyof QuantityTier, value: number) => {
        setFormData(prev => ({
            ...prev,
            quantityTiers: prev.quantityTiers.map((tier, i) =>
                i === index ? { ...tier, [field]: value } : tier
            ),
        }));
    };

    // Hapus tier; minimal harus tersisa 1 tier
    const removeTier = (index: number) => {
        if (formData.quantityTiers.length > 1) {
            setFormData(prev => ({
                ...prev,
                quantityTiers: prev.quantityTiers.filter((_, i) => i !== index),
            }));
        }
    };

    // ---- Handler gambar (komponen ImageUploader) ----
    const handleImagesChange = (newImages: string | string[]) => {
        setFormData(prev => ({
            ...prev,
            images: Array.isArray(newImages) ? newImages : [newImages]
        }));
    };

    // Callback upload: kirim file ke API dan kembalikan URL hasilnya (error dilempar ke uploader)
    const handleImageUpload = async (file: File): Promise<string> => {
        try {
            // Panggilan API upload gambar ke folder 'products'
            const response = await fileService.uploadImage(file, 'products');
            return response.data.url;
        } catch (error) {
            console.error('Upload failed:', error);
            throw error;
        }
    };

    /**
     * Tambah template desain (hanya mode edit). Parameter: file gambar.
     * Validasi nama wajib -> upload gambar -> simpan template ke produk via API -> tambahkan ke state templates.
     */
    const handleAddTemplate = async (file: File) => {
        if (!id) return;
        // Validasi: nama template wajib diisi
        if (!newTemplateName.trim()) {
            addToast({ type: 'error', title: 'Validasi Error', message: 'Nama template wajib diisi' });
            return;
        }

        setIsUploadingTemplate(true);
        try {
            // Panggilan API 1: upload gambar template
            const uploadResponse = await fileService.uploadImage(file, 'design-templates');
            // Panggilan API 2: daftarkan template (nama + URL gambar) ke produk
            const response = await productService.addDesignTemplate(id, {
                nama: newTemplateName.trim(),
                gambar: uploadResponse.data.url,
            });
            if (response.success) {
                setTemplates(prev => [...prev, response.data]);
                setNewTemplateName('');
                addToast({ type: 'success', title: 'Berhasil', message: 'Template desain ditambahkan' });
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: error instanceof Error ? error.message : 'Gagal menambahkan template desain',
            });
        } finally {
            setIsUploadingTemplate(false);
        }
    };

    // Dijalankan saat konfirmasi hapus template: panggil API, lalu buang template dari state
    const confirmDeleteTemplate = async () => {
        if (!id || !templateToDelete) return;

        setDeletingTemplateId(templateToDelete.id);
        try {
            // Panggilan API hapus template desain
            await productService.deleteDesignTemplate(id, templateToDelete.id);
            setTemplates(prev => prev.filter(t => t.id !== templateToDelete.id));
            setTemplateToDelete(null);
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: error instanceof Error ? error.message : 'Gagal menghapus template desain',
            });
        } finally {
            setDeletingTemplateId(null);
        }
    };

    /**
     * Handler submit: validasi (nama & kategori wajib) -> bentuk payload (field form -> field API)
     * -> updateProduct / createProduct sesuai mode -> toast -> kembali ke daftar produk.
     */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validasi form: nama dan kategori wajib diisi
        if (!formData.name || !formData.categoryId) {
            addToast({
                type: 'error',
                title: 'Validasi Error',
                message: 'Nama dan kategori wajib diisi',
            });
            return;
        }

        setIsSaving(true);
        try {
            // Payload: petakan nama field form (Inggris) ke nama field API (Indonesia)
            const payload: Omit<Product, 'id'> = {
                nama: formData.name,
                slug: formData.slug,
                kategoriId: formData.categoryId,
                deskripsi: formData.description,
                deskripsiSingkat: formData.shortDescription,
                gambar: formData.images,
                hargaDasar: formData.basePrice,
                ukuran: formData.sizes,
                bahan: formData.materials,
                sisiCetak: formData.printSides,
                finishing: formData.finishings,
                tierJumlah: formData.quantityTiers,
                terlaris: formData.isBestSeller,
                promo: formData.isPromo,
                persenPromo: formData.promoPercentage,
                minPesan: formData.minOrderQty,
                estimasiHari: formData.estimatedDays,
                beratPerPcs: formData.weightPerPiece,
                produkRetail: formData.isRetailProduct,
                butuhFileDesain: formData.requiresDesignFile,
                tipeFileDiperbolehkan: formData.allowedFileTypes,
                ukuranFileMaks: formData.maxFileSize,
                aktif: formData.isActive,
            };
            if (isEdit) {
                // Panggilan API ubah produk
                await productService.updateProduct(id!, payload);
                addToast({
                    type: 'success',
                    title: 'Berhasil',
                    message: 'Produk berhasil diperbarui',
                });
            } else {
                // Panggilan API buat produk baru
                await productService.createProduct(payload);
                addToast({
                    type: 'success',
                    title: 'Berhasil',
                    message: 'Produk berhasil ditambahkan',
                });
            }
            navigate('/admin/products');
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: error instanceof Error ? error.message : 'Gagal menyimpan produk',
            });
        } finally {
            setIsSaving(false);
        }
    };

    // Tampilan loading saat data edit dimuat
    if (isLoading) {
        return (
            <div className="admin-product-form">
                <div className="loading-state">
                    <Loader2 size={48} className="animate-spin" />
                    <p>Memuat data produk...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-product-form">
            {/* Header */}
            <div className="page-header">
                <div className="page-header-left">
                    <Link to="/admin/products" className="back-btn">
                        <ChevronLeft size={20} />
                        Kembali
                    </Link>
                    <h2>{isEdit ? 'Edit Produk' : 'Tambah Produk Baru'}</h2>
                </div>
                <button
                    className="btn btn-primary"
                    onClick={handleSubmit}
                    disabled={isSaving}
                >
                    {isSaving ? (
                        <>
                            <Loader2 size={18} className="animate-spin" />
                            Menyimpan...
                        </>
                    ) : (
                        <>
                            <Save size={18} />
                            Simpan Produk
                        </>
                    )}
                </button>
            </div>

            {/* Tombol tab: mengubah activeTab; hanya konten tab aktif yang dirender di bawah */}
            <div className="form-tabs">
                <button
                    className={`tab ${activeTab === 'basic' ? 'active' : ''} `}
                    onClick={() => setActiveTab('basic')}
                >
                    Informasi Dasar
                </button>
                <button
                    className={`tab ${activeTab === 'options' ? 'active' : ''} `}
                    onClick={() => setActiveTab('options')}
                >
                    Opsi Produk
                </button>
                <button
                    className={`tab ${activeTab === 'pricing' ? 'active' : ''} `}
                    onClick={() => setActiveTab('pricing')}
                >
                    Harga & Tier
                </button>
                <button
                    className={`tab ${activeTab === 'templates' ? 'active' : ''} `}
                    onClick={() => setActiveTab('templates')}
                >
                    Template Desain
                </button>
                <button
                    className={`tab ${activeTab === 'settings' ? 'active' : ''} `}
                    onClick={() => setActiveTab('settings')}
                >
                    Pengaturan
                </button>
            </div>

            <form onSubmit={handleSubmit} className="product-form">
                {/* Tab Informasi Dasar: nama, slug, kategori, deskripsi, min. order, estimasi, gambar */}
                {activeTab === 'basic' && (
                    <div className="form-section">
                        <div className="form-grid">
                            <div className="form-group full-width">
                                <label>Nama Produk *</label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="Brosur A5 Premium"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Slug URL</label>
                                <input
                                    type="text"
                                    name="slug"
                                    value={formData.slug}
                                    onChange={handleChange}
                                    placeholder="brosur-a5-premium"
                                />
                            </div>

                            <div className="form-group">
                                <label>Kategori *</label>
                                <select
                                    name="categoryId"
                                    value={formData.categoryId}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="">Pilih Kategori</option>
                                    {categories?.map(cat => (
                                        <option key={cat.id} value={cat.id}>{cat.nama}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group full-width">
                                <label>Deskripsi Singkat</label>
                                <input
                                    type="text"
                                    name="shortDescription"
                                    value={formData.shortDescription}
                                    onChange={handleChange}
                                    placeholder="Brosur berkualitas dengan berbagai pilihan bahan"
                                />
                            </div>

                            <div className="form-group full-width">
                                <label>Deskripsi Lengkap</label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows={5}
                                    placeholder="Deskripsi lengkap produk..."
                                />
                            </div>

                            <div className="form-group">
                                <label>Minimum Order</label>
                                <input
                                    type="number"
                                    name="minOrderQty"
                                    value={formData.minOrderQty}
                                    onChange={handleChange}
                                    min={1}
                                />
                            </div>

                            <div className="form-group">
                                <label>Estimasi Hari Kerja</label>
                                <input
                                    type="number"
                                    name="estimatedDays"
                                    value={formData.estimatedDays}
                                    onChange={handleChange}
                                    min={1}
                                />
                            </div>
                        </div>

                        {/* Images */}
                        <div className="images-section">
                            <h3>Gambar Produk</h3>
                            <ImageUploader
                                value={formData.images}
                                onChange={handleImagesChange}
                                onUpload={handleImageUpload}
                                multiple={true}
                                maxImages={5}
                                placeholder="Upload gambar produk"
                            />
                        </div>
                    </div>
                )}

                {/* Tab Opsi Produk: 4 kartu daftar dinamis (ukuran, material, sisi cetak, finishing) */}
                {activeTab === 'options' && (
                    <div className="form-section">
                        {/* Sizes */}
                        <div className="options-card">
                            <div className="options-header">
                                <h3>Ukuran</h3>
                                <button type="button" className="btn btn-sm btn-outline" onClick={addSize}>
                                    <Plus size={16} /> Tambah Ukuran
                                </button>
                            </div>
                            {formData.sizes.length === 0 ? (
                                <p className="no-options">Belum ada ukuran. Klik tombol di atas untuk menambahkan.</p>
                            ) : (
                                <div className="options-list">
                                    {formData.sizes.map((size, index) => (
                                        <div key={size.id} className="option-row">
                                            <input
                                                type="text"
                                                value={size.name}
                                                onChange={(e) => updateSize(index, 'name', e.target.value)}
                                                placeholder="Nama (misal: A5)"
                                            />
                                            <input
                                                type="text"
                                                value={size.dimensions || ''}
                                                onChange={(e) => updateSize(index, 'dimensions', e.target.value)}
                                                placeholder="Dimensi (misal: 148 x 210 mm)"
                                            />
                                            <input
                                                type="number"
                                                value={size.priceMultiplier}
                                                onChange={(e) => updateSize(index, 'priceMultiplier', parseFloat(e.target.value))}
                                                placeholder="Multiplier"
                                                step="0.1"
                                            />
                                            <button type="button" className="remove-btn" onClick={() => removeSize(index)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Materials */}
                        <div className="options-card">
                            <div className="options-header">
                                <h3>Material/Bahan</h3>
                                <button type="button" className="btn btn-sm btn-outline" onClick={addMaterial}>
                                    <Plus size={16} /> Tambah Material
                                </button>
                            </div>
                            {formData.materials.length === 0 ? (
                                <p className="no-options">Belum ada material.</p>
                            ) : (
                                <div className="options-list">
                                    {formData.materials.map((mat, index) => (
                                        <div key={mat.id} className="option-row">
                                            <input
                                                type="text"
                                                value={mat.name}
                                                onChange={(e) => updateMaterial(index, 'name', e.target.value)}
                                                placeholder="Nama material"
                                            />
                                            <input
                                                type="text"
                                                value={mat.description || ''}
                                                onChange={(e) => updateMaterial(index, 'description', e.target.value)}
                                                placeholder="Deskripsi"
                                            />
                                            <input
                                                type="number"
                                                value={mat.pricePerUnit}
                                                onChange={(e) => updateMaterial(index, 'pricePerUnit', parseFloat(e.target.value))}
                                                placeholder="Harga tambahan"
                                            />
                                            <button type="button" className="remove-btn" onClick={() => removeMaterial(index)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Print Sides */}
                        <div className="options-card">
                            <div className="options-header">
                                <h3>Sisi Cetak</h3>
                                <button type="button" className="btn btn-sm btn-outline" onClick={addPrintSide}>
                                    <Plus size={16} /> Tambah
                                </button>
                            </div>
                            {formData.printSides.length === 0 ? (
                                <p className="no-options">Belum ada opsi sisi cetak.</p>
                            ) : (
                                <div className="options-list">
                                    {formData.printSides.map((ps, index) => (
                                        <div key={ps.id} className="option-row">
                                            <input
                                                type="text"
                                                value={ps.name}
                                                onChange={(e) => updatePrintSide(index, 'name', e.target.value)}
                                                placeholder="Nama (misal: 1 Sisi)"
                                            />
                                            <input
                                                type="number"
                                                value={ps.priceMultiplier}
                                                onChange={(e) => updatePrintSide(index, 'priceMultiplier', parseFloat(e.target.value))}
                                                placeholder="Multiplier"
                                                step="0.1"
                                            />
                                            <button type="button" className="remove-btn" onClick={() => removePrintSide(index)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Finishings */}
                        <div className="options-card">
                            <div className="options-header">
                                <h3>Finishing</h3>
                                <button type="button" className="btn btn-sm btn-outline" onClick={addFinishing}>
                                    <Plus size={16} /> Tambah
                                </button>
                            </div>
                            {formData.finishings.length === 0 ? (
                                <p className="no-options">Belum ada opsi finishing.</p>
                            ) : (
                                <div className="options-list">
                                    {formData.finishings.map((fin, index) => (
                                        <div key={fin.id} className="option-row">
                                            <input
                                                type="text"
                                                value={fin.name}
                                                onChange={(e) => updateFinishing(index, 'name', e.target.value)}
                                                placeholder="Nama finishing"
                                            />
                                            <input
                                                type="number"
                                                value={fin.price}
                                                onChange={(e) => updateFinishing(index, 'price', parseFloat(e.target.value))}
                                                placeholder="Harga"
                                            />
                                            <button type="button" className="remove-btn" onClick={() => removeFinishing(index)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tab Harga & Tier: harga dasar dan tabel tier jumlah (min, max, harga per unit) */}
                {activeTab === 'pricing' && (
                    <div className="form-section">
                        <div className="form-group" style={{ maxWidth: '300px' }}>
                            <label>Harga Dasar per Unit</label>
                            <input
                                type="number"
                                name="basePrice"
                                value={formData.basePrice}
                                onChange={handleChange}
                                min={0}
                            />
                        </div>

                        <div className="options-card">
                            <div className="options-header">
                                <h3>Tingkatan Harga (Quantity Tiers)</h3>
                                <button type="button" className="btn btn-sm btn-outline" onClick={addTier}>
                                    <Plus size={16} /> Tambah Tier
                                </button>
                            </div>
                            <div className="tier-header">
                                <span>Min. Qty</span>
                                <span>Max. Qty</span>
                                <span>Harga per Unit</span>
                                <span></span>
                            </div>
                            <div className="options-list">
                                {formData.quantityTiers.map((tier, index) => (
                                    <div key={index} className="option-row tier-row">
                                        <input
                                            type="number"
                                            value={tier.minQty}
                                            onChange={(e) => updateTier(index, 'minQty', parseInt(e.target.value))}
                                        />
                                        <input
                                            type="number"
                                            value={tier.maxQty}
                                            onChange={(e) => updateTier(index, 'maxQty', parseInt(e.target.value))}
                                        />
                                        <input
                                            type="number"
                                            value={tier.pricePerUnit}
                                            onChange={(e) => updateTier(index, 'pricePerUnit', parseFloat(e.target.value))}
                                        />
                                        <button
                                            type="button"
                                            className="remove-btn"
                                            onClick={() => removeTier(index)}
                                            disabled={formData.quantityTiers.length <= 1}
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab Template Desain: hanya bisa dipakai setelah produk tersimpan (butuh id) */}
                {activeTab === 'templates' && (
                    <div className="form-section">
                        <p className="setting-desc" style={{ marginBottom: 'var(--spacing-4)' }}>
                            Opsi desain siap pakai yang ditawarkan ke pelanggan sebagai alternatif upload
                            desain sendiri (misal: beberapa pilihan desain spanduk untuk tema tertentu).
                        </p>

                        {!isEdit ? (
                            <p className="no-options">Simpan produk terlebih dahulu untuk menambahkan template desain.</p>
                        ) : (
                            <>
                                <div className="options-card">
                                    <div className="options-header">
                                        <h3>Tambah Template Desain</h3>
                                    </div>
                                    <div className="template-add-row">
                                        <input
                                            type="text"
                                            value={newTemplateName}
                                            onChange={(e) => setNewTemplateName(e.target.value)}
                                            placeholder="Nama template (misal: Dirgahayu RI Merah)"
                                            disabled={isUploadingTemplate}
                                        />
                                        <label className="btn btn-sm btn-outline">
                                            {isUploadingTemplate ? (
                                                <>
                                                    <Loader2 size={16} className="animate-spin" /> Mengunggah...
                                                </>
                                            ) : (
                                                <>
                                                    <Plus size={16} /> Pilih Gambar
                                                </>
                                            )}
                                            <input
                                                type="file"
                                                className="sr-only"
                                                accept="image/jpeg,image/png,image/gif,image/webp"
                                                disabled={isUploadingTemplate}
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    e.target.value = '';
                                                    if (file) handleAddTemplate(file);
                                                }}
                                            />
                                        </label>
                                    </div>
                                </div>

                                {templates.length === 0 ? (
                                    <p className="no-options">Belum ada template desain untuk produk ini.</p>
                                ) : (
                                    <div className="templates-grid">
                                        {templates.map(template => (
                                            <div key={template.id} className="template-card">
                                                <img src={template.gambar} alt={template.nama} />
                                                <div className="template-card-name">{template.nama}</div>
                                                <button
                                                    type="button"
                                                    className="remove-btn"
                                                    disabled={deletingTemplateId === template.id}
                                                    onClick={() => setTemplateToDelete(template)}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* Tab Pengaturan: status aktif, best seller, promo, retail, syarat file desain */}
                {activeTab === 'settings' && (
                    <div className="form-section">
                        <div className="settings-grid">
                            <div className="setting-item">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="isActive"
                                        checked={formData.isActive}
                                        onChange={handleChange}
                                    />
                                    <span className="checkmark"></span>
                                    Produk Aktif
                                </label>
                                <p className="setting-desc">Produk akan ditampilkan di website</p>
                            </div>

                            <div className="setting-item">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="isBestSeller"
                                        checked={formData.isBestSeller}
                                        onChange={handleChange}
                                    />
                                    <span className="checkmark"></span>
                                    Best Seller
                                </label>
                                <p className="setting-desc">Tandai sebagai produk terlaris</p>
                            </div>

                            <div className="setting-item">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="isPromo"
                                        checked={formData.isPromo}
                                        onChange={handleChange}
                                    />
                                    <span className="checkmark"></span>
                                    Produk Promo
                                </label>
                                <p className="setting-desc">Tampilkan badge promo</p>
                                {formData.isPromo && (
                                    <div className="promo-field-container">
                                        <label>Persentase Diskon</label>
                                        <div className="promo-input-group">
                                            <input
                                                type="number"
                                                name="promoPercentage"
                                                value={formData.promoPercentage || ''}
                                                onChange={handleChange}
                                                min={0}
                                                max={100}
                                                placeholder="10"
                                            />
                                            <span>%</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="setting-item">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="isRetailProduct"
                                        checked={formData.isRetailProduct}
                                        onChange={handleChange}
                                    />
                                    <span className="checkmark"></span>
                                    Produk Retail
                                </label>
                                <p className="setting-desc">Produk jadi tanpa perlu desain</p>
                            </div>

                            <div className="setting-item">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="requiresDesignFile"
                                        checked={formData.requiresDesignFile}
                                        onChange={handleChange}
                                    />
                                    <span className="checkmark"></span>
                                    Wajib Upload File Desain
                                </label>
                                <p className="setting-desc">Pelanggan harus upload file desain</p>
                            </div>
                        </div>

                        {formData.requiresDesignFile && (
                            <div className="file-settings">
                                <h3>Pengaturan File</h3>
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Ukuran Maksimal (MB)</label>
                                        <input
                                            type="number"
                                            name="maxFileSize"
                                            value={formData.maxFileSize}
                                            onChange={handleChange}
                                            min={1}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Format yang Diizinkan</label>
                                        <input
                                            type="text"
                                            value={formData.allowedFileTypes.join(', ')}
                                            onChange={(e) => setFormData(prev => ({
                                                ...prev,
                                                allowedFileTypes: e.target.value.split(',').map(t => t.trim().toLowerCase()),
                                            }))}
                                            placeholder="pdf, ai, psd, jpg, png"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </form>

            <ConfirmDialog
                open={!!templateToDelete}
                title="Hapus Template Desain"
                message={`Hapus template desain "${templateToDelete?.nama}"? Tindakan ini tidak bisa dibatalkan.`}
                isLoading={deletingTemplateId === templateToDelete?.id}
                onConfirm={confirmDeleteTemplate}
                onCancel={() => setTemplateToDelete(null)}
            />
        </div>
    );
}
