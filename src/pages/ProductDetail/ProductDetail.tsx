/**
 * Halaman Detail Produk (/produk/:slug).
 * Peran: menampilkan produk, memungkinkan user mengkustomisasi pesanan (ukuran, bahan, sisi cetak,
 * finishing, jumlah, file desain), menghitung harga otomatis, lalu menambahkan ke keranjang.
 */
import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    ChevronLeft,
    ChevronRight,
    Minus,
    Plus,
    Upload,
    ShoppingCart,
    Check,
    Clock,
    Truck,
    Shield,
    Star,
    Info,
    X,
    FileText,
    Loader2,
    MessageCircle
} from 'lucide-react';
import { useProduct, useCategories } from '../../hooks';
import { formatPrice } from '../../lib/utils';
import { fileService } from '../../lib/fileService';
import { useCartStore, useUIStore } from '../../store';
import type { CartItemConfig, ProductDesignTemplate, UploadedFile } from '../../types';
import './ProductDetail.css';

// ID khusus untuk opsi 'Diskusi di Belakang' (desain dibahas nanti dengan admin; tidak ada file asli).
const DISCUSS_LATER_ID = 'diskusi-belakang';

/**
 * Komponen ProductDetail.
 * Props: tidak ada (slug dari URL lewat useParams).
 * Data: useProduct(slug) -> product, isLoading; useCategories (untuk breadcrumb); useCartStore.addItem; useUIStore.addToast.
 * State: currentImageIndex (galeri), selectedSizeId/MaterialId/PrintSideId, selectedFinishingIds,
 *   quantity, customWidth/customHeight (ukuran custom), uploadedFile (file/template desain terpilih),
 *   isDragging & isUploadingFile (status upload), designMode ('template' | 'upload').
 * Alur: fetch produk -> set pilihan default -> user memilih opsi -> harga dihitung (useMemo)
 *   -> pilih/unggah desain -> Tambah ke Keranjang.
 * Dirender: spinner / 'Produk tidak ditemukan' / galeri gambar + form kustomisasi + ringkasan harga + deskripsi.
 */
export default function ProductDetail() {
    const { slug } = useParams<{ slug: string }>();
    const { data: product, isLoading } = useProduct(slug || '', true);
    const { data: categories } = useCategories();

    const { addItem } = useCartStore();
    const { addToast } = useUIStore();

    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [selectedSizeId, setSelectedSizeId] = useState<string>('');
    const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
    const [selectedPrintSideId, setSelectedPrintSideId] = useState<string>('');
    const [selectedFinishingIds, setSelectedFinishingIds] = useState<string[]>([]);
    const [quantity, setQuantity] = useState<number>(100);
    const [customWidth, setCustomWidth] = useState<number>(0);
    const [customHeight, setCustomHeight] = useState<number>(0);
    const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isUploadingFile, setIsUploadingFile] = useState(false);
    const [designMode, setDesignMode] = useState<'upload' | 'template'>('template');

    // Saat data produk tiba (atau berubah): set pilihan default = opsi pertama tiap kategori, dan jumlah = minimum pesan.
    useEffect(() => {
        if (product) {
            setSelectedSizeId(product.ukuran[0]?.id || '');
            setSelectedMaterialId(product.bahan[0]?.id || '');
            setSelectedPrintSideId(product.sisiCetak[0]?.id || '');
            setQuantity(product.minPesan);
        }
    }, [product]);

    /**
     * Kalkulasi harga (useMemo: hanya dihitung ulang bila produk/pilihan berubah).
     * Return: { unitPrice, totalPrice, breakdown } - breakdown dipakai untuk daftar rincian di ringkasan harga.
     * Rumus:
     *   harga dasar   = harga per pcs dari tier jumlah yang cocok dengan quantity
     *   harga satuan  = (dasar x pengali ukuran x pengali sisi cetak) + harga bahan + total finishing
     *   diskon promo  = harga satuan x persenPromo/100 (jika produk promo)
     *   total         = harga satuan setelah diskon x quantity
     */
    const calculatedPrice = useMemo(() => {
        // Produk tidak ada: pesan tidak ditemukan.
        if (!product) return { unitPrice: 0, totalPrice: 0, breakdown: [] as { label: string; value: number }[] };

        const breakdown: { label: string; value: number }[] = [];

        // Tentukan tier harga bertingkat berdasarkan jumlah; jika tidak ada yang cocok pakai tier pertama.
        const tier = product.tierJumlah.find(t => quantity >= t.minQty && quantity <= t.maxQty);
        const baseUnitPrice = tier?.pricePerUnit || product.tierJumlah[0].pricePerUnit;
        breakdown.push({ label: 'Harga dasar per pcs', value: baseUnitPrice });

        // Pengali ukuran dari data produk.
        const size = product.ukuran.find(s => s.id === selectedSizeId);
        let sizeMultiplier = size?.priceMultiplier || 1;

        // Ukuran custom: pengali = luas custom / luas ukuran dasar (minimal 1, tidak boleh lebih murah dari ukuran dasar).
        if (size?.name.toLowerCase().includes('custom') && customWidth > 0 && customHeight > 0) {
            const baseSize = product.ukuran[0];
            const baseArea = (baseSize?.width || 148) * (baseSize?.height || 210);
            const customArea = customWidth * customHeight;
            sizeMultiplier = Math.max(1, customArea / baseArea);
        }

        if (sizeMultiplier !== 1) {
            breakdown.push({ label: `Ukuran ${size?.name} (x${sizeMultiplier.toFixed(1)})`, value: baseUnitPrice * (sizeMultiplier - 1) });
        }

        // Bahan: ditambahkan sebagai biaya tetap per pcs.
        const material = product.bahan.find(m => m.id === selectedMaterialId);
        const materialPrice = material?.pricePerUnit || 0;
        breakdown.push({ label: `Bahan: ${material?.name} ${material?.weight}`, value: materialPrice });

        // Sisi cetak (mis. 1 sisi/2 sisi): pengali terhadap harga dasar.
        const printSide = product.sisiCetak.find(p => p.id === selectedPrintSideId);
        const printSideMultiplier = printSide?.priceMultiplier || 1;
        if (printSideMultiplier !== 1) {
            breakdown.push({ label: `Cetak ${printSide?.name} (x${printSideMultiplier.toFixed(1)})`, value: baseUnitPrice * (printSideMultiplier - 1) });
        }

        // Finishing: jumlahkan harga semua finishing yang dipilih.
        let finishingTotal = 0;
        selectedFinishingIds.forEach(fId => {
            const finishing = product.finishing.find(f => f.id === fId);
            if (finishing) {
                finishingTotal += finishing.price;
                breakdown.push({ label: `Finishing: ${finishing.name}`, value: finishing.price });
            }
        });

        // Harga satuan sebelum diskon.
        const unitPrice = (baseUnitPrice * sizeMultiplier * printSideMultiplier) + materialPrice + finishingTotal;

        let discountedUnitPrice = unitPrice;
        // Diskon promo produk (persen) dikurangkan dari harga satuan; dicatat sebagai nilai negatif di breakdown.
        if (product.promo && product.persenPromo) {
            const discount = unitPrice * (product.persenPromo / 100);
            discountedUnitPrice = unitPrice - discount;
            breakdown.push({ label: `Diskon ${product.persenPromo}%`, value: -discount });
        }

        // Total = harga satuan akhir x jumlah.
        const totalPrice = discountedUnitPrice * quantity;

        return { unitPrice: discountedUnitPrice, totalPrice, breakdown };
    }, [product, quantity, selectedSizeId, selectedMaterialId, selectedPrintSideId, selectedFinishingIds, customWidth, customHeight]);

    // Pilih/batalkan finishing: jika sudah ada di daftar dihapus, jika belum ditambahkan.
    const toggleFinishing = (finishingId: string) => {
        setSelectedFinishingIds(prev =>
            prev.includes(finishingId)
                ? prev.filter(id => id !== finishingId)
                : [...prev, finishingId]
        );
    };

    // Ubah jumlah; nilai dibatasi minimal sama dengan minimum pesan produk.
    const handleQuantityChange = (value: number) => {
        if (product) {
            const newValue = Math.max(product.minPesan, value);
            setQuantity(newValue);
        }
    };

    /**
     * Handler unggah file desain (dari input file atau drag & drop).
     * Validasi: (1) ekstensi harus termasuk tipeFileDiperbolehkan produk, (2) ukuran <= ukuranFileMaks (MB).
     * Jika lolos -> fileService.upload -> simpan info file ke uploadedFile (preview hanya untuk gambar).
     */
    const handleFileUpload = async (files: FileList | null) => {
        if (!files || files.length === 0 || !product || isUploadingFile) return;

        const file = files[0];
        // Ambil ekstensi file dan daftar ekstensi yang diizinkan (dinormalkan huruf kecil tanpa titik).
        const extension = file.name.split('.').pop()?.toLowerCase().trim() || '';
        const allowedTypes = product.tipeFileDiperbolehkan.map(t => t.trim().toLowerCase().replace(/^\./, ''));

        // Validasi format file.
        if (!allowedTypes.includes(extension)) {
            addToast({
                type: 'error',
                title: 'Format file tidak didukung',
                message: `Format yang diizinkan: ${product.tipeFileDiperbolehkan.join(', ').toUpperCase()}`,
            });
            return;
        }

        // Validasi ukuran file (dalam MB).
        const fileSizeMB = file.size / (1024 * 1024);
        if (fileSizeMB > product.ukuranFileMaks) {
            addToast({
                type: 'error',
                title: 'Ukuran file terlalu besar',
                message: `Maksimal ${product.ukuranFileMaks}MB`,
            });
            return;
        }

        setIsUploadingFile(true);
        try {
            // Kirim file ke server (kategori 'design', terkait produk ini).
            const response = await fileService.upload(file, 'design', product.id, 'product');
            setUploadedFile({
                id: response.data.id,
                name: response.data.nama_asli,
                size: response.data.ukuran,
                type: file.type,
                url: response.data.url,
                status: 'success',
                previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
            });
            addToast({
                type: 'success',
                title: 'File berhasil diupload',
                message: file.name,
            });
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Upload gagal',
                message: error instanceof Error ? error.message : 'Gagal mengupload file desain',
            });
        } finally {
            setIsUploadingFile(false);
        }
    };

    /**
     * Menghapus file/desain terpilih.
     * Hanya file unggahan sungguhan yang dihapus di server dan preview-nya dibebaskan;
     * template dan 'diskusi' tidak punya file di server.
     */
    const handleRemoveFile = () => {
        if (uploadedFile && uploadedFile.source !== 'template' && uploadedFile.source !== 'discuss') {
            // ponytail: fire-and-forget cleanup; not blocking the UI on a delete
            // that already served its purpose. Upgrade path: surface failures if
            // orphaned uploads become a real storage-cost problem.
            fileService.deleteFile(uploadedFile.id).catch(() => {});
            if (uploadedFile.previewUrl) URL.revokeObjectURL(uploadedFile.previewUrl);
        }
        setUploadedFile(null);
    };

    // Memilih template desain bawaan toko: disimpan sebagai uploadedFile dengan source='template'.
    const handleSelectTemplate = (template: ProductDesignTemplate) => {
        setUploadedFile({
            id: template.id,
            name: template.nama,
            size: 0,
            type: 'image/*',
            url: template.gambar,
            status: 'success',
            previewUrl: template.gambar,
            source: 'template',
        });
    };

    // Memilih 'Diskusi di Belakang': placeholder agar syarat desain terpenuhi tanpa file.
    const handleSelectDiscussLater = () => {
        setUploadedFile({
            id: DISCUSS_LATER_ID,
            name: 'Diskusi di Belakang',
            size: 0,
            type: 'text/discuss',
            url: '',
            status: 'success',
            source: 'discuss',
        });
    };

    // Handler drop file ke area upload: cegah perilaku bawaan browser lalu proses file.
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        handleFileUpload(e.dataTransfer.files);
    };

    /**
     * Handler tombol Tambah ke Keranjang.
     * Validasi: produk non-retail yang butuh file desain wajib punya uploadedFile, jika tidak -> toast peringatan.
     * Lalu susun config pilihan dan simpan ke store via addItem (beserta harga satuan & total terhitung).
     */
    const handleAddToCart = () => {
        if (!product) return;

        // Butuh file desain kecuali produk ditandai tidak butuh atau produk retail.
        const needsDesignFile = product.butuhFileDesain !== false && !product.produkRetail;

        if (needsDesignFile && !uploadedFile) {
            addToast({
                type: 'warning',
                title: 'Upload file desain',
                message: 'Silakan upload file desain Anda sebelum menambahkan ke keranjang',
            });
            return;
        }

        // Konfigurasi pilihan user yang disimpan bersama item keranjang.
        const config: CartItemConfig = {
            ukuran_id: selectedSizeId,
            bahan_id: selectedMaterialId,
            sisi_cetak_id: selectedPrintSideId,
            finishingIds: selectedFinishingIds,
            jumlah: quantity,
            customWidth: customWidth || undefined,
            customHeight: customHeight || undefined,
        };

        addItem(product, config, calculatedPrice.unitPrice, calculatedPrice.totalPrice, uploadedFile || undefined);

        addToast({
            type: 'success',
            title: 'Berhasil ditambahkan ke keranjang',
            message: `${product.nama} x ${quantity} pcs`,
        });
    };

    // Loading: spinner.
    if (isLoading) {
        return (
            <div className="container py-16">
                <div className="loading-state">
                    <Loader2 size={48} className="animate-spin" />
                    <p>Memuat produk...</p>
                </div>
            </div>
        );
    }

    if (!product) {
        return (
            <div className="container py-16">
                <div className="not-found">
                    <h1>Produk tidak ditemukan</h1>
                    <p>Maaf, produk yang Anda cari tidak tersedia.</p>
                    <Link to="/" className="btn btn-primary">
                        Kembali ke Beranda
                    </Link>
                </div>
            </div>
        );
    }

    // Kategori produk (untuk breadcrumb) dan ukuran terpilih (untuk input ukuran custom).
    const category = (categories || []).find(c => c.id === product.kategoriId);
    const selectedSize = product.ukuran.find(s => s.id === selectedSizeId);

    return (
        <div className="product-detail-page">
            {/* Breadcrumb: Beranda > Kategori > Produk */}
            <div className="breadcrumb-section">
                <div className="container">
                    <nav className="breadcrumb">
                        <Link to="/">Beranda</Link>
                        <ChevronRight size={14} />
                        <Link to={`/kategori/${category?.slug}`}>{category?.nama}</Link>
                        <ChevronRight size={14} />
                        <span>{product.nama}</span>
                    </nav>
                </div>
            </div>

            <div className="container py-8">
                <div className="product-detail-grid">
                    {/* Galeri gambar: gambar utama + tombol prev/next (melingkar) + badge + thumbnail */}
                    <div className="product-images">
                        <div className="product-main-image">
                            <img
                                src={product.gambar[currentImageIndex]}
                                alt={product.nama}
                            />
                            {product.gambar.length > 1 && (
                                <>
                                    <button
                                        className="image-nav image-nav-prev"
                                        onClick={() => setCurrentImageIndex(prev => (prev - 1 + product.gambar.length) % product.gambar.length)}
                                    >
                                        <ChevronLeft size={20} />
                                    </button>
                                    <button
                                        className="image-nav image-nav-next"
                                        onClick={() => setCurrentImageIndex(prev => (prev + 1) % product.gambar.length)}
                                    >
                                        <ChevronRight size={20} />
                                    </button>
                                </>
                            )}
                            {product.terlaris && (
                                <span className="product-badge-large badge-bestseller">
                                    <Star size={14} /> Best Seller
                                </span>
                            )}
                            {product.promo && product.persenPromo && (
                                <span className="product-badge-large badge-promo">
                                    -{product.persenPromo}%
                                </span>
                            )}
                        </div>
                        {product.gambar.length > 1 && (
                            <div className="product-thumbnails">
                                {product.gambar.map((img, index) => (
                                    <button
                                        key={index}
                                        className={`thumbnail ${index === currentImageIndex ? 'active' : ''}`}
                                        onClick={() => setCurrentImageIndex(index)}
                                    >
                                        <img src={img} alt={`${product.nama} ${index + 1}`} />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Informasi produk & kalkulator harga */}
                    <div className="product-info">
                        <div className="product-header">
                            <h1 className="product-title">{product.nama}</h1>
                            <div className="product-meta-info">
                                <div className="meta-item">
                                    <Clock size={16} />
                                    <span>Estimasi {product.estimasiHari} hari kerja</span>
                                </div>
                                <div className="meta-item">
                                    <Truck size={16} />
                                    <span>Pengiriman seluruh Indonesia</span>
                                </div>
                            </div>
                        </div>

                        {/* Form kustomisasi: tiap perubahan pilihan memicu hitung ulang harga */}
                        <div className="price-calculator">
                            <h3 className="calculator-title">Kustomisasi Pesanan</h3>

                            <div className="config-section">
                                <label className="config-label">
                                    Ukuran
                                    <Info size={14} className="info-icon" />
                                </label>
                                <div className="config-options">
                                    {product.ukuran.map(size => (
                                        <button
                                            key={size.id}
                                            className={`config-option ${selectedSizeId === size.id ? 'selected' : ''}`}
                                            onClick={() => setSelectedSizeId(size.id)}
                                        >
                                            {selectedSizeId === size.id && <Check size={14} />}
                                            {size.name}
                                        </button>
                                    ))}
                                </div>

                                {/* Input lebar x tinggi hanya muncul bila ukuran 'custom' dipilih */}
                                {selectedSize?.name.toLowerCase().includes('custom') && (
                                    <div className="custom-size-inputs">
                                        <div className="input-group">
                                            <label>Lebar (mm)</label>
                                            <input
                                                type="number"
                                                className="input"
                                                value={customWidth || ''}
                                                onChange={(e) => setCustomWidth(Number(e.target.value))}
                                                placeholder="Lebar"
                                                min={1}
                                            />
                                        </div>
                                        <span className="size-separator">×</span>
                                        <div className="input-group">
                                            <label>Tinggi (mm)</label>
                                            <input
                                                type="number"
                                                className="input"
                                                value={customHeight || ''}
                                                onChange={(e) => setCustomHeight(Number(e.target.value))}
                                                placeholder="Tinggi"
                                                min={1}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="config-section">
                                {/* Pilihan bahan (satu pilihan) */}
                                <label className="config-label">Bahan</label>
                                <div className="config-options config-options-vertical">
                                    {product.bahan.map(material => (
                                        <button
                                            key={material.id}
                                            className={`config-option-card ${selectedMaterialId === material.id ? 'selected' : ''}`}
                                            onClick={() => setSelectedMaterialId(material.id)}
                                        >
                                            <div className="option-card-check">
                                                {selectedMaterialId === material.id && <Check size={16} />}
                                            </div>
                                            <div className="option-card-info">
                                                <span className="option-card-name">{material.name} {material.weight}</span>
                                                <span className="option-card-desc">{material.description}</span>
                                            </div>
                                            <span className="option-card-price">+{formatPrice(material.pricePerUnit)}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="config-section">
                                {/* Pilihan sisi cetak (satu pilihan) */}
                                <label className="config-label">Sisi Cetak</label>
                                <div className="config-options">
                                    {product.sisiCetak.map(side => (
                                        <button
                                            key={side.id}
                                            className={`config-option ${selectedPrintSideId === side.id ? 'selected' : ''}`}
                                            onClick={() => setSelectedPrintSideId(side.id)}
                                        >
                                            {selectedPrintSideId === side.id && <Check size={14} />}
                                            {side.name} ({side.code})
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="config-section">
                                <label className="config-label">Finishing (Opsional)</label>
                                <div className="config-options config-options-wrap">
                                    {/* Pilihan finishing (boleh banyak / kosong) */}
                                    {product.finishing.map(finishing => (
                                        <button
                                            key={finishing.id}
                                            className={`config-option ${selectedFinishingIds.includes(finishing.id) ? 'selected' : ''}`}
                                            onClick={() => toggleFinishing(finishing.id)}
                                        >
                                            {selectedFinishingIds.includes(finishing.id) && <Check size={14} />}
                                            {finishing.name}
                                            <span className="finishing-price">+{formatPrice(finishing.price)}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="config-section">
                                <label className="config-label">
                                    Jumlah (Minimum {product.minPesan} pcs)
                                </label>
                                {/* Jumlah pesanan: tombol -/+ berubah 50 pcs, atau ketik langsung; tier harga aktif disorot */}
                                <div className="quantity-input-group">
                                    <button
                                        className="quantity-btn"
                                        onClick={() => handleQuantityChange(quantity - 50)}
                                        disabled={quantity <= product.minPesan}
                                    >
                                        <Minus size={20} />
                                    </button>
                                    <input
                                        type="number"
                                        className="input quantity-input"
                                        value={quantity}
                                        onChange={(e) => handleQuantityChange(Number(e.target.value))}
                                        min={product.minPesan}
                                    />
                                    <button
                                        className="quantity-btn"
                                        onClick={() => handleQuantityChange(quantity + 50)}
                                    >
                                        <Plus size={20} />
                                    </button>
                                </div>

                                <div className="quantity-tiers">
                                    {product.tierJumlah.map((tier, index) => (
                                        <span
                                            key={index}
                                            className={`tier ${quantity >= tier.minQty && quantity <= tier.maxQty ? 'active' : ''}`}
                                        >
                                            {tier.minQty}-{tier.maxQty === 99999 ? '∞' : tier.maxQty}: {formatPrice(tier.pricePerUnit)}/pcs
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Bagian desain (wajib untuk produk non-retail): pilih template toko atau unggah file sendiri */}
                            {product.butuhFileDesain !== false && !product.produkRetail && (
                                <div className="config-section">
                                    <label className="config-label">
                                        Desain
                                        <span className="required">*Wajib</span>
                                    </label>

                                    <div className="design-mode-toggle">
                                        <button
                                            type="button"
                                            className={`design-mode-btn ${designMode === 'template' ? 'active' : ''}`}
                                            onClick={() => {
                                                if (designMode !== 'template') { handleRemoveFile(); setDesignMode('template'); }
                                            }}
                                        >
                                            Pilih dari Desain Kami
                                        </button>
                                        <button
                                            type="button"
                                            className={`design-mode-btn ${designMode === 'upload' ? 'active' : ''}`}
                                            onClick={() => {
                                                if (designMode !== 'upload') { handleRemoveFile(); setDesignMode('upload'); }
                                            }}
                                        >
                                            Upload Desain Sendiri
                                        </button>
                                    </div>

                                    {/* Mode template: grid template + opsi 'Diskusi di Belakang'; mode upload: area drag & drop */}
                                    {designMode === 'template' ? (
                                        <div className="design-templates-grid">
                                            {product.templateDesain?.map(template => (
                                                <button
                                                    type="button"
                                                    key={template.id}
                                                    className={`design-template-option ${uploadedFile?.id === template.id ? 'selected' : ''}`}
                                                    onClick={() => handleSelectTemplate(template)}
                                                >
                                                    <img src={template.gambar} alt={template.nama} />
                                                    <span>{template.nama}</span>
                                                    {uploadedFile?.id === template.id && (
                                                        <span className="design-template-check"><Check size={14} /></span>
                                                    )}
                                                </button>
                                            ))}
                                            <button
                                                type="button"
                                                className={`design-template-option discuss-later-option ${uploadedFile?.id === DISCUSS_LATER_ID ? 'selected' : ''}`}
                                                onClick={handleSelectDiscussLater}
                                            >
                                                <div className="design-template-placeholder">
                                                    <span className="design-template-placeholder-icon">
                                                        <MessageCircle size={18} />
                                                    </span>
                                                </div>
                                                <span>Diskusi di Belakang</span>
                                                {uploadedFile?.id === DISCUSS_LATER_ID && (
                                                    <span className="design-template-check"><Check size={14} /></span>
                                                )}
                                            </button>
                                        </div>
                                    ) : (
                                        <div
                                            className={`upload-zone ${isDragging ? 'dragging' : ''} ${uploadedFile ? 'has-file' : ''}`}
                                            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                            onDragLeave={() => setIsDragging(false)}
                                            onDrop={handleDrop}
                                        >
                                            {isUploadingFile ? (
                                                <>
                                                    <Loader2 size={40} className="animate-spin" />
                                                    <p>Mengupload file...</p>
                                                </>
                                            ) : uploadedFile ? (
                                                <div className="uploaded-file">
                                                    {uploadedFile.previewUrl ? (
                                                        <img
                                                            src={uploadedFile.previewUrl}
                                                            alt={uploadedFile.name}
                                                            className="uploaded-file-thumb"
                                                        />
                                                    ) : (
                                                        <FileText size={32} />
                                                    )}
                                                    <div className="uploaded-file-info">
                                                        <p className="uploaded-file-name">{uploadedFile.name}</p>
                                                        <p className="uploaded-file-size">
                                                            {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB
                                                        </p>
                                                    </div>
                                                    <button
                                                        className="remove-file-btn"
                                                        onClick={handleRemoveFile}
                                                    >
                                                        <X size={18} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <Upload size={40} />
                                                    <p>Drag & drop file atau</p>
                                                    <label className="btn btn-outline btn-sm">
                                                        Pilih File
                                                        <input
                                                            type="file"
                                                            className="sr-only"
                                                            accept={product.tipeFileDiperbolehkan.map(t => `.${t.trim().toLowerCase().replace(/^\./, '')}`).join(',')}
                                                            onChange={(e) => handleFileUpload(e.target.files)}
                                                        />
                                                    </label>
                                                    <p className="upload-info">
                                                        Format: {product.tipeFileDiperbolehkan.join(', ').toUpperCase()} | Max: {product.ukuranFileMaks}MB
                                                    </p>
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Ringkasan harga: rincian (breakdown), harga per pcs, dan total */}
                            <div className="price-summary">
                                <h4>Ringkasan Harga</h4>
                                <div className="price-breakdown">
                                    {calculatedPrice.breakdown.map((item, index) => (
                                        <div key={index} className={`breakdown-row ${item.value < 0 ? 'discount' : ''}`}>
                                            <span>{item.label}</span>
                                            <span>{item.value < 0 ? '' : '+'}{formatPrice(item.value)}</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="price-total-section">
                                    <div className="price-per-unit">
                                        <span>Harga per pcs:</span>
                                        <span>{formatPrice(calculatedPrice.unitPrice)}</span>
                                    </div>
                                    <div className="price-total">
                                        <span>Total ({quantity} pcs):</span>
                                        <span className="total-amount">{formatPrice(calculatedPrice.totalPrice)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Tombol tambah ke keranjang; nonaktif selama belum ada desain terpilih */}
                            <button
                                className={`btn btn-accent btn-lg add-to-cart-btn ${!uploadedFile ? 'disabled' : ''}`}
                                onClick={handleAddToCart}
                                disabled={!uploadedFile}
                            >
                                <ShoppingCart size={20} />
                                {uploadedFile ? 'Tambah ke Keranjang' : 'Upload File Terlebih Dahulu'}
                            </button>

                            <div className="guarantee-info">
                                <Shield size={16} />
                                <span>Garansi cetak ulang jika tidak sesuai pesanan</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Deskripsi produk */}
                <div className="product-description-section">
                    <h2>Deskripsi Produk</h2>
                    <div className="product-description-content">
                        <p>{product.deskripsi}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
