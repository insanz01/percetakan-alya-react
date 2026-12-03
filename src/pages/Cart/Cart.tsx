/**
 * Halaman Keranjang Belanja (/keranjang).
 * Peran: menampilkan item di keranjang (data dari useCartStore), mengubah jumlah, menghapus item,
 * dan menampilkan ringkasan harga sebelum lanjut ke /checkout.
 */
import { Link } from 'react-router-dom';
import {
    Trash2,
    Plus,
    Minus,
    ShoppingCart,
    ArrowRight,
    ChevronRight,
    FileText,
    Package,
    Gift
} from 'lucide-react';
import { useCartStore, useUIStore } from '../../store';
import { useCategories } from '../../hooks';
import { formatPrice } from '../../lib/utils';
import './Cart.css';

/**
 * Komponen Cart.
 * Props: tidak ada.
 * Data: useCartStore (items, removeItem, updateItemQuantity, getTotalPrice, getTotalWeight, clearCart),
 *   useUIStore (addToast), useCategories (untuk nama/slug kategori tiap item).
 * Tidak ada state lokal; semua state ada di store (keranjang).
 * Dirender: tampilan kosong jika tidak ada item; jika ada -> daftar item + ringkasan pesanan.
 */
export default function Cart() {
    const { items, removeItem, updateItemQuantity, getTotalPrice, getTotalWeight, clearCart } = useCartStore();
    const { addToast } = useUIStore();
    const { data: categories } = useCategories();

    /**
     * Mengubah jumlah item. Validasi: jumlah baru tidak boleh di bawah minimum pesan produk (minQty),
     * jika kurang perubahan diabaikan. Selain itu update ke store (harga dihitung ulang oleh store).
     */
    const handleQuantityChange = (itemId: string, newQuantity: number, minQty: number) => {
        if (newQuantity < minQty) return;
        updateItemQuantity(itemId, newQuantity);
    };

    // Hapus satu item dari keranjang lalu tampilkan toast info.
    const handleRemoveItem = (itemId: string) => {
        removeItem(itemId);
        addToast({
            type: 'info',
            title: 'Item dihapus dari keranjang',
        });
    };

    // Format berat: >= 1000 gram ditampilkan dalam kg (1 desimal), selain itu dalam gram.
    const formatWeight = (grams: number): string => {
        if (grams >= 1000) {
            return `${(grams / 1000).toFixed(1)} kg`;
        }
        return `${grams} gr`;
    };

    // Keranjang kosong: tampilkan ajakan belanja.
    if (items.length === 0) {
        return (
            <div className="cart-page">
                <div className="container py-16">
                    <div className="empty-cart">
                        <ShoppingCart size={64} />
                        <h1>Keranjang Belanja Kosong</h1>
                        <p>Anda belum memiliki item di keranjang. Mulai berbelanja sekarang!</p>
                        <Link to="/" className="btn btn-primary btn-lg">
                            Mulai Belanja
                            <ArrowRight size={20} />
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="cart-page">
            {/* Breadcrumb navigasi: Beranda > Keranjang */}
            {/* Breadcrumb */}
            <div className="breadcrumb-section">
                <div className="container">
                    <nav className="breadcrumb">
                        <Link to="/">Beranda</Link>
                        <ChevronRight size={14} />
                        <span>Keranjang Belanja</span>
                    </nav>
                </div>
            </div>

            <div className="container py-8">
                <div className="cart-header">
                    <h1>Keranjang Belanja</h1>
                    <p>{items.length} item</p>
                </div>

                <div className="cart-grid">
                    {/* Daftar item keranjang (kolom kiri) */}
                    {/* Cart Items */}
                    <div className="cart-items-section">
                        {items.map((item) => {
                            // Cari nama opsi terpilih (ukuran, bahan, sisi cetak, finishing, kategori) berdasarkan id yang disimpan di config item.
                            const selectedSize = item.product.ukuran.find(s => s.id === item.config.ukuran_id);
                            const selectedMaterial = item.product.bahan.find(m => m.id === item.config.bahan_id);
                            const selectedPrintSide = item.product.sisiCetak.find(p => p.id === item.config.sisi_cetak_id);
                            const selectedFinishings = item.product.finishing.filter(f => item.config.finishingIds.includes(f.id));
                            const category = (categories || []).find(c => c.id === item.product.kategoriId);

                            return (
                                <div key={item.id} className="cart-item-card">
                                    <div className="cart-item-image">
                                        <img src={item.product.gambar[0]} alt={item.product.nama} />
                                    </div>

                                    <div className="cart-item-details">
                                        <div className="cart-item-header">
                                            <div>
                                                <Link to={`/kategori/${category?.slug}`} className="cart-item-category">
                                                    {category?.nama}
                                                </Link>
                                                <h3 className="cart-item-name">{item.product.nama}</h3>
                                            </div>
                                            <button
                                                className="cart-item-remove"
                                                onClick={() => handleRemoveItem(item.id)}
                                                title="Hapus item"
                                            >
                                                <Trash2 size={20} />
                                            </button>
                                        </div>

                                        {/* Spesifikasi pilihan user; ukuran custom tampil jika lebar & tinggi diisi */}
                                        {/* Specifications */}
                                        <div className="cart-item-specs">
                                            <div className="spec-tag">
                                                <span className="spec-label">Ukuran:</span>
                                                <span>{selectedSize?.name}</span>
                                                {item.config.customWidth && item.config.customHeight && (
                                                    <span> ({item.config.customWidth} x {item.config.customHeight} mm)</span>
                                                )}
                                            </div>
                                            <div className="spec-tag">
                                                <span className="spec-label">Bahan:</span>
                                                <span>{selectedMaterial?.name} {selectedMaterial?.weight}</span>
                                            </div>
                                            <div className="spec-tag">
                                                <span className="spec-label">Cetak:</span>
                                                <span>{selectedPrintSide?.name} ({selectedPrintSide?.code})</span>
                                            </div>
                                            {selectedFinishings.length > 0 && (
                                                <div className="spec-tag">
                                                    <span className="spec-label">Finishing:</span>
                                                    <span>{selectedFinishings.map(f => f.name).join(', ')}</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Nama file desain yang diunggah (jika ada) */}
                                        {/* Uploaded File */}
                                        {item.uploadedFile && (
                                            <div className="cart-item-file">
                                                <FileText size={16} />
                                                <span>{item.uploadedFile.name}</span>
                                            </div>
                                        )}

                                        {/* Kontrol jumlah: tombol -/+ berubah 50 pcs per klik, atau ketik langsung; lalu harga satuan & total item */}
                                        {/* Price and Quantity */}
                                        <div className="cart-item-footer">
                                            <div className="cart-item-quantity">
                                                <button
                                                    className="quantity-btn"
                                                    onClick={() => handleQuantityChange(item.id, item.config.jumlah - 50, item.product.minPesan)}
                                                    disabled={item.config.jumlah <= item.product.minPesan}
                                                >
                                                    <Minus size={16} />
                                                </button>
                                                <input
                                                    type="number"
                                                    value={item.config.jumlah}
                                                    onChange={(e) => handleQuantityChange(item.id, Number(e.target.value), item.product.minPesan)}
                                                    min={item.product.minPesan}
                                                    className="quantity-display"
                                                />
                                                <button
                                                    className="quantity-btn"
                                                    onClick={() => handleQuantityChange(item.id, item.config.jumlah + 50, item.product.minPesan)}
                                                >
                                                    <Plus size={16} />
                                                </button>
                                                <span className="quantity-unit">pcs</span>
                                            </div>

                                            <div className="cart-item-pricing">
                                                <span className="unit-price">{formatPrice(item.harga_satuan)}/pcs</span>
                                                <span className="total-price">{formatPrice(item.harga_total)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* Tombol kosongkan seluruh keranjang */}
                        {/* Clear Cart Button */}
                        <div className="cart-actions-bottom">
                            <button
                                className="btn btn-ghost"
                                onClick={() => {
                                    clearCart();
                                    addToast({
                                        type: 'info',
                                        title: 'Keranjang dikosongkan',
                                    });
                                }}
                            >
                                <Trash2 size={18} />
                                Kosongkan Keranjang
                            </button>
                        </div>
                    </div>

                    {/* Ringkasan pesanan (kolom kanan): subtotal, berat, ongkir dihitung saat checkout */}
                    {/* Cart Summary */}
                    <div className="cart-summary-section">
                        <div className="cart-summary-card">
                            <h3>Ringkasan Pesanan</h3>

                            <div className="summary-rows">
                                <div className="summary-row">
                                    <span>Subtotal ({items.length} item)</span>
                                    {/* Subtotal = jumlah harga_total semua item (dihitung oleh getTotalPrice di store) */}
                                    <span>{formatPrice(getTotalPrice())}</span>
                                </div>
                                <div className="summary-row">
                                    <span>Total Berat</span>
                                    <span>{formatWeight(getTotalWeight())}</span>
                                </div>
                                <div className="summary-row">
                                    <span>Ongkos Kirim</span>
                                    <span className="text-muted">Dihitung saat checkout</span>
                                </div>
                            </div>

                            <div className="summary-divider" />

                            <div className="summary-total">
                                <span>Total</span>
                                <span className="total-amount">{formatPrice(getTotalPrice())}</span>
                            </div>

                            <Link to="/checkout" className="btn btn-accent btn-lg checkout-btn">
                                Lanjut ke Checkout
                                <ArrowRight size={20} />
                            </Link>

                            <Link to="/" className="btn btn-ghost w-full">
                                Lanjut Belanja
                            </Link>
                        </div>

                        {/* Kotak informasi pengiriman dan promo */}
                        {/* Info Box */}
                        <div className="cart-info-box">
                            <h4><Package size={16} /> Informasi Pengiriman</h4>
                            <p>Pengiriman tersedia ke seluruh Indonesia. Estimasi ongkir akan dihitung berdasarkan berat dan tujuan saat checkout.</p>
                        </div>

                        <div className="cart-info-box">
                            <h4><Gift size={16} /> Promo Tersedia</h4>
                            <p>Masukkan kode promo saat checkout untuk mendapatkan diskon tambahan!</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
