/**
 * Products.tsx
 * Halaman admin "Manajemen Produk": daftar produk (tampilan tabel atau grid) dengan pencarian,
 * filter kategori, modal detail produk, tombol edit, dan hapus (dengan dialog konfirmasi).
 */
import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
    Plus,
    Search,
    Edit2,
    Trash2,
    Eye,
    MoreVertical,
    Package,
    Filter,
    X,
    Tag,
    Layers,
    Clock,
    FileText,
    CheckCircle,
    ExternalLink,
    Loader2,
    Grid,
    List
} from 'lucide-react';
import { useProducts, useCategories } from '../../../hooks';
import { formatPrice } from '../../../lib/utils';
import { productService } from '../../../lib/productService';
import { useUIStore } from '../../../store';
import ConfirmDialog from '../../components/ConfirmDialog';
import type { Product } from '../../../types';
import './Products.css';

/**
 * Komponen halaman daftar produk.
 * Props: tidak ada.
 * State: searchQuery, selectedCategory ('all' / id kategori), activeDropdown (id baris dengan menu terbuka),
 *        selectedProduct (produk di modal detail), viewMode ('table'|'grid'),
 *        deletingId, productToDelete (alur hapus).
 * Alur: fetch produk & kategori -> filter di klien -> render tabel/grid -> aksi lihat/edit/hapus.
 */
export default function Products() {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

    // Fetch produk & kategori dari API lewat hook custom
    const { data: products, isLoading: productsLoading, refetch: refetchProducts } = useProducts();
    const { data: categories, isLoading: categoriesLoading } = useCategories();
    // Store global untuk toast notifikasi
    const { addToast } = useUIStore();
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [productToDelete, setProductToDelete] = useState<Product | null>(null);

    // Loading jika produk atau kategori belum siap
    const isLoading = productsLoading || categoriesLoading;

    // Filter produk: cocok nama/deskripsi singkat DAN cocok kategori terpilih; useMemo agar tidak dihitung ulang tiap render
    const filteredProducts = useMemo(() => {
        return (products || []).filter(product => {
            const matchesSearch = product.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                product.deskripsiSingkat.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = selectedCategory === 'all' || product.kategoriId === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [products, searchQuery, selectedCategory]);

    // Cari nama kategori dari id (untuk ditampilkan di tabel & modal)
    const getCategoryName = (categoryId: string) => {
        return (categories || []).find(c => c.id === categoryId)?.nama || 'Unknown';
    };

    // Buka modal detail untuk produk yang dipilih dan tutup dropdown
    const handleViewProduct = (product: Product) => {
        setSelectedProduct(product);
        setActiveDropdown(null);
    };

    // Tutup modal detail
    const closeModal = () => {
        setSelectedProduct(null);
    };

    // Tombol Hapus: belum menghapus, hanya membuka dialog konfirmasi
    const handleDeleteProduct = (product: Product) => {
        setActiveDropdown(null);
        setProductToDelete(product);
    };

    /**
     * Dijalankan saat konfirmasi hapus: panggil API hapus, toast sukses/gagal,
     * muat ulang daftar, tutup dialog. deletingId menandai proses berjalan.
     */
    const confirmDeleteProduct = async () => {
        if (!productToDelete) return;

        setDeletingId(productToDelete.id);
        try {
            // Panggilan API hapus produk
            await productService.deleteProduct(productToDelete.id);
            addToast({ type: 'success', title: 'Produk dihapus', message: productToDelete.nama });
            refetchProducts();
            setProductToDelete(null);
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Gagal menghapus produk',
                message: error instanceof Error ? error.message : 'Terjadi kesalahan, silakan coba lagi',
            });
        } finally {
            setDeletingId(null);
        }
    };

    // Tampilan loading
    if (isLoading) {
        return (
            <div className="admin-products">
                <div className="loading-state">
                    <Loader2 size={48} className="animate-spin" />
                    <p>Memuat produk...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-products">
            {/* Header */}
            <div className="page-header">
                <div className="page-header-left">
                    <h2>Manajemen Produk</h2>
                    <p>{(products || []).length} produk terdaftar</p>
                </div>
                <Link to="/admin/products/new" className="btn btn-primary">
                    <Plus size={20} />
                    Tambah Produk
                </Link>
            </div>

            {/* Bar filter: pencarian, kategori, dan pengalih tampilan tabel/grid */}
            <div className="filters-bar">
                <div className="search-box">
                    <Search size={18} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Cari produk..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="search-input"
                    />
                </div>
                <div className="filter-group">
                    <Filter size={18} />
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="filter-select"
                    >
                        <option value="all">Semua Kategori</option>
                        {(categories || []).map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.nama}</option>
                        ))}
                    </select>
                </div>
                <div className="view-toggle">
                    <button
                        className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
                        onClick={() => setViewMode('table')}
                        title="Tampilan Tabel"
                    >
                        <List size={18} />
                    </button>
                    <button
                        className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
                        onClick={() => setViewMode('grid')}
                        title="Tampilan Grid"
                    >
                        <Grid size={18} />
                    </button>
                </div>
            </div>

            {/* Daftar produk: tabel bila viewMode 'table', kartu bila 'grid'. Harga awal = tier jumlah pertama */}
            {viewMode === 'table' ? (
                <div className="products-table-card">
                    <div className="table-wrapper">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Produk</th>
                                    <th>Kategori</th>
                                    <th>Harga</th>
                                    <th>Min. Order</th>
                                    <th>Status</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProducts.map((product) => (
                                    <tr key={product.id}>
                                        <td>
                                            <div className="product-cell">
                                                <img
                                                    src={product.gambar[0]}
                                                    alt={product.nama}
                                                    className="product-image"
                                                />
                                                <div className="product-info">
                                                    <p className="product-name">{product.nama}</p>
                                                    <p className="product-desc">{product.deskripsiSingkat}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="category-badge">
                                                {getCategoryName(product.kategoriId)}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="price-cell">
                                                <span className="base-price">
                                                    {formatPrice(product.tierJumlah[0].pricePerUnit)}
                                                </span>
                                                <span className="price-unit">/pcs</span>
                                            </div>
                                        </td>
                                        <td>{product.minPesan} pcs</td>
                                        <td>
                                            {/* Badge status: Best Seller / Promo / Retail, atau 'Aktif' bila tidak ada */}
                                            <div className="status-badges">
                                                {product.terlaris && (
                                                    <span className="status-badge bestseller">Best Seller</span>
                                                )}
                                                {product.promo && (
                                                    <span className="status-badge promo">Promo</span>
                                                )}
                                                {product.produkRetail && (
                                                    <span className="status-badge retail">Retail</span>
                                                )}
                                                {!product.terlaris && !product.promo && !product.produkRetail && (
                                                    <span className="status-badge normal">Aktif</span>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <div className="actions-cell">
                                                <button
                                                    className="action-btn"
                                                    title="Lihat"
                                                    onClick={() => handleViewProduct(product)}
                                                >
                                                    <Eye size={18} />
                                                </button>
                                                <Link
                                                    to={`/admin/products/${product.id}/edit`}
                                                    className="action-btn"
                                                    title="Edit"
                                                >
                                                    <Edit2 size={18} />
                                                </Link>
                                                <div className="dropdown-container">
                                                    <button
                                                        className="action-btn"
                                                        onClick={() => setActiveDropdown(
                                                            activeDropdown === product.id ? null : product.id
                                                        )}
                                                    >
                                                        <MoreVertical size={18} />
                                                    </button>
                                                    {activeDropdown === product.id && (
                                                        <div className="dropdown-menu">
                                                            <button
                                                                className="dropdown-item"
                                                                onClick={() => handleViewProduct(product)}
                                                            >
                                                                <Eye size={14} /> Lihat Detail
                                                            </button>
                                                            <Link
                                                                to={`/admin/products/${product.id}/edit`}
                                                                className="dropdown-item"
                                                            >
                                                                <Edit2 size={14} /> Edit Produk
                                                            </Link>
                                                            <button
                                                                className="dropdown-item delete"
                                                                disabled={deletingId === product.id}
                                                                onClick={() => handleDeleteProduct(product)}
                                                            >
                                                                <Trash2 size={14} /> {deletingId === product.id ? 'Menghapus...' : 'Hapus'}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {filteredProducts.length === 0 && (
                        <div className="empty-state">
                            <Package size={48} />
                            <h3>Tidak ada produk ditemukan</h3>
                            <p>Coba ubah filter atau kata kunci pencarian</p>
                        </div>
                    )}
                </div>
            ) : (
                <div className="products-grid">
                    {/* Tampilan grid: klik kartu membuka modal detail; stopPropagation mencegah klik tombol ikut membuka modal */}
                    {filteredProducts.map((product) => (
                        <div key={product.id} className="product-card" onClick={() => handleViewProduct(product)}>
                            <img
                                src={product.gambar[0]}
                                alt={product.nama}
                                className="product-card-image"
                            />
                            <div className="product-card-content">
                                <div>
                                    <h3 className="product-card-title">{product.nama}</h3>
                                    <p className="product-card-desc">{product.deskripsiSingkat}</p>
                                </div>

                                <div className="product-card-price">
                                    <span className="price">
                                        {formatPrice(product.tierJumlah[0].pricePerUnit)}
                                    </span>
                                    <span className="unit">/pcs</span>
                                </div>

                                <div className="product-card-meta">
                                    <span className="product-card-quantity">{product.minPesan} pcs</span>
                                    <div className="product-card-badges">
                                        {product.terlaris && (
                                            <span className="status-badge bestseller">Best Seller</span>
                                        )}
                                        {product.promo && (
                                            <span className="status-badge promo">Promo</span>
                                        )}
                                    </div>
                                </div>

                                <div className="product-card-actions">
                                    <button
                                        className="action-btn"
                                        title="Lihat"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleViewProduct(product);
                                        }}
                                    >
                                        <Eye size={18} />
                                    </button>
                                    <Link
                                        to={`/admin/products/${product.id}/edit`}
                                        className="action-btn"
                                        title="Edit"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Edit2 size={18} />
                                    </Link>
                                    <button
                                        className="action-btn"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDropdown(activeDropdown === product.id ? null : product.id);
                                        }}
                                    >
                                        <MoreVertical size={18} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {filteredProducts.length === 0 && (
                        <div className="empty-state">
                            <Package size={48} />
                            <h3>Tidak ada produk ditemukan</h3>
                            <p>Coba ubah filter atau kata kunci pencarian</p>
                        </div>
                    )}
                </div>
            )}

            {/* Modal detail produk: tampil bila selectedProduct terisi */}
            {selectedProduct && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="product-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <h2>Detail Produk</h2>
                                <p className="modal-product-id">ID: {selectedProduct.id}</p>
                            </div>
                            <button className="modal-close-btn" onClick={closeModal}>
                                <X size={24} />
                            </button>
                        </div>

                        <div className="modal-content">
                            {/* Gambar, badge, nama, meta (kategori, min. order, estimasi), harga mulai */}
                            <div className="product-detail-header">
                                <div className="product-images">
                                    <img
                                        src={selectedProduct.gambar[0]}
                                        alt={selectedProduct.nama}
                                        className="main-image"
                                    />
                                    {selectedProduct.gambar.length > 1 && (
                                        <div className="thumbnail-list">
                                            {selectedProduct.gambar.slice(0, 4).map((img, idx) => (
                                                <img
                                                    key={idx}
                                                    src={img}
                                                    alt={`${selectedProduct.nama} ${idx + 1}`}
                                                    className="thumbnail"
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="product-header-info">
                                    <div className="product-badges">
                                        {selectedProduct.terlaris && (
                                            <span className="status-badge bestseller">Best Seller</span>
                                        )}
                                        {selectedProduct.promo && (
                                            <span className="status-badge promo">Promo</span>
                                        )}
                                        {selectedProduct.produkRetail && (
                                            <span className="status-badge retail">Retail</span>
                                        )}
                                    </div>
                                    <h3 className="product-title">{selectedProduct.nama}</h3>
                                    <p className="product-short-desc">{selectedProduct.deskripsiSingkat}</p>

                                    <div className="product-meta">
                                        <div className="meta-item">
                                            <Tag size={16} />
                                            <span>{getCategoryName(selectedProduct.kategoriId)}</span>
                                        </div>
                                        <div className="meta-item">
                                            <Package size={16} />
                                            <span>Min. Order: {selectedProduct.minPesan} pcs</span>
                                        </div>
                                        <div className="meta-item">
                                            <Clock size={16} />
                                            <span>Estimasi: {selectedProduct.estimasiHari} hari kerja</span>
                                        </div>
                                    </div>

                                    <div className="product-price-display">
                                        <span className="price-label">Harga Mulai</span>
                                        <span className="price-value">
                                            {formatPrice(selectedProduct.tierJumlah[0].pricePerUnit)}
                                            <span className="price-suffix">/pcs</span>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Description */}
                            <div className="modal-section">
                                <h4><FileText size={16} /> Deskripsi</h4>
                                <p className="description-text">{selectedProduct.deskripsi}</p>
                            </div>

                            {/* Opsi produk: ukuran, material, finishing (hanya tampil jika ada datanya) */}
                            <div className="options-grid">
                                {/* Sizes */}
                                {selectedProduct.ukuran.length > 0 && (
                                    <div className="modal-section">
                                        <h4><Layers size={16} /> Ukuran Tersedia</h4>
                                        <div className="option-tags">
                                            {selectedProduct.ukuran.map(size => (
                                                <span key={size.id} className="option-tag">
                                                    {size.name}
                                                    {size.priceMultiplier > 1 && (
                                                        <span className="option-price">x{size.priceMultiplier}</span>
                                                    )}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Materials */}
                                {selectedProduct.bahan.length > 0 && (
                                    <div className="modal-section">
                                        <h4><Layers size={16} /> Material Tersedia</h4>
                                        <div className="option-tags">
                                            {selectedProduct.bahan.map(material => (
                                                <span key={material.id} className="option-tag">
                                                    {material.name}
                                                    {material.pricePerUnit > 0 && (
                                                        <span className="option-price">+{formatPrice(material.pricePerUnit)}</span>
                                                    )}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Finishings */}
                                {selectedProduct.finishing.length > 0 && (
                                    <div className="modal-section">
                                        <h4><CheckCircle size={16} /> Finishing Tersedia</h4>
                                        <div className="option-tags">
                                            {selectedProduct.finishing.map(finishing => (
                                                <span key={finishing.id} className="option-tag">
                                                    {finishing.name}
                                                    <span className="option-price">+{formatPrice(finishing.price)}</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Tingkat harga per jumlah; maxQty 99999 dianggap tanpa batas (∞) */}
                            <div className="modal-section">
                                <h4><Tag size={16} /> Tingkatan Harga</h4>
                                <div className="price-tiers-table">
                                    <div className="tier-row header">
                                        <span>Jumlah</span>
                                        <span>Harga per Pcs</span>
                                    </div>
                                    {selectedProduct.tierJumlah.map((tier, idx) => (
                                        <div key={idx} className="tier-row">
                                            <span>
                                                {tier.minQty} - {tier.maxQty === 99999 ? '∞' : tier.maxQty} pcs
                                            </span>
                                            <span className="tier-price">{formatPrice(tier.pricePerUnit)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Persyaratan file desain: hanya untuk produk non-retail yang butuh file */}
                            {!selectedProduct.produkRetail && selectedProduct.butuhFileDesain !== false && (
                                <div className="modal-section">
                                    <h4><FileText size={16} /> Persyaratan File</h4>
                                    <div className="file-requirements">
                                        <div className="requirement-item">
                                            <span className="req-label">Format yang diterima:</span>
                                            <span className="req-value">
                                                {selectedProduct.tipeFileDiperbolehkan.map(t => t.toUpperCase()).join(', ')}
                                            </span>
                                        </div>
                                        <div className="requirement-item">
                                            <span className="req-label">Ukuran maksimal:</span>
                                            <span className="req-value">{selectedProduct.ukuranFileMaks} MB</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={closeModal}>
                                Tutup
                            </button>
                            <Link
                                to={`/produk/${selectedProduct.slug}`}
                                target="_blank"
                                className="btn btn-outline"
                            >
                                <ExternalLink size={18} />
                                Lihat di Website
                            </Link>
                            <Link
                                to={`/admin/products/${selectedProduct.id}/edit`}
                                className="btn btn-primary"
                            >
                                <Edit2 size={18} />
                                Edit Produk
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            {/* Dialog konfirmasi hapus produk */}
            <ConfirmDialog
                open={!!productToDelete}
                title="Hapus Produk"
                message={`Hapus produk "${productToDelete?.nama}"? Tindakan ini tidak bisa dibatalkan.`}
                isLoading={deletingId === productToDelete?.id}
                onConfirm={confirmDeleteProduct}
                onCancel={() => setProductToDelete(null)}
            />
        </div>
    );
}
