/**
 * Halaman Checkout (/checkout).
 * Peran: proses pemesanan 4 langkah (Alamat -> Pengiriman -> Pembayaran -> Review),
 * lalu mengirim pesanan ke API (orderService.createOrder) dan mengosongkan keranjang.
 * Data keranjang dari useCartStore; user dari useAuthStore.
 */
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ChevronLeft,
    MapPin,
    Truck,
    CreditCard,
    ShoppingBag,
    Tag,
    Check,
    AlertCircle,
    Loader2,
    Plus,
    ChevronRight,
    Landmark,
    Wallet,
    Copy,
    Upload,
    FileText,
    X
} from 'lucide-react';
import { useUIStore, useCartStore, useAuthStore } from '../../store';
import { shippingService, ShippingOption } from '../../lib/shippingService';
import { orderService } from '../../lib/orderService';
import { promoService } from '../../lib/promoService';
import { addressService } from '../../lib/authService';
import { fileService } from '../../lib/fileService';
import { formatPrice } from '../../lib/utils';
import type { CartItem, ShippingAddress } from '../../types';
import './Checkout.css';

/**
 * Helper: mengubah id pilihan di config item keranjang menjadi nama yang bisa dibaca
 * (ukuran, bahan, sisi cetak, daftar finishing). Dipakai untuk tampilan review dan payload pesanan.
 * Parameter: item (CartItem). Return: objek { sizeName, materialName, printSideName, finishingNames }.
 */
function getItemDisplay(item: CartItem) {
    const size = item.product.ukuran.find(s => s.id === item.config.ukuran_id);
    const material = item.product.bahan.find(m => m.id === item.config.bahan_id);
    const printSide = item.product.sisiCetak.find(p => p.id === item.config.sisi_cetak_id);
    const finishings = item.product.finishing.filter(f => item.config.finishingIds.includes(f.id));
    return {
        sizeName: size?.name,
        materialName: material?.name,
        printSideName: printSide?.name,
        finishingNames: finishings.map(f => f.name),
    };
}

// Data rekening tujuan transfer manual (ditampilkan di langkah pembayaran).
const BANK_ACCOUNT = { bank: 'BCA', accountNumber: '8600908473', accountName: 'Rudyanto SH' };

// Urutan langkah checkout dan pilihan metode pembayaran.
type CheckoutStep = 'address' | 'shipping' | 'payment' | 'review';
type PaymentMethod = 'transfer' | 'cod';

// Label metode pembayaran yang dikirim ke API dan ditampilkan di review.
const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
    transfer: 'Transfer Bank Manual',
    cod: 'Bayar di Tempat',
};

/**
 * Komponen Checkout.
 * Props: tidak ada.
 * State utama: currentStep (langkah aktif), addresses & selectedAddress, shippingOptions & selectedShipping,
 *   paymentMethod, paymentProofId/Preview (bukti transfer), promoCode/promoDiscount/promoApplied, notes,
 *   serta flag loading (isLoadingAddresses, isLoadingShipping, isUploadingProof, isApplyingPromo, isSubmitting).
 * Alur: muat alamat -> pilih alamat -> hitung ongkir (berdasar kota/provinsi + berat) -> pilih metode bayar
 *   (+ unggah bukti jika transfer) -> review -> submit pesanan.
 * Dirender: pesan keranjang kosong, atau stepper + panel langkah aktif + sidebar ringkasan pesanan.
 */
export default function Checkout() {
    const navigate = useNavigate();
    const { addToast } = useUIStore();
    const cartItems = useCartStore(state => state.items);
    const totalWeight = useCartStore(state => state.getTotalWeight());
    const clearCart = useCartStore(state => state.clearCart);
    const user = useAuthStore(state => state.user);

    const [currentStep, setCurrentStep] = useState<CheckoutStep>('address');
    const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
    const [isLoadingAddresses, setIsLoadingAddresses] = useState(true);
    const [selectedAddress, setSelectedAddress] = useState<ShippingAddress | null>(null);
    const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
    const [selectedShipping, setSelectedShipping] = useState<ShippingOption | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
    const [paymentProofId, setPaymentProofId] = useState<string | null>(null);
    const [paymentProofPreview, setPaymentProofPreview] = useState<string | null>(null);
    const [isUploadingProof, setIsUploadingProof] = useState(false);
    const [promoCode, setPromoCode] = useState('');
    const [promoDiscount, setPromoDiscount] = useState(0);
    const [promoApplied, setPromoApplied] = useState(false);
    const [isLoadingShipping, setIsLoadingShipping] = useState(false);
    const [isApplyingPromo, setIsApplyingPromo] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [notes, setNotes] = useState('');

    // Kalkulasi harga:
        // subtotal = jumlah harga_total semua item; ongkir dari opsi pengiriman terpilih (0 bila belum dipilih);
        // total = subtotal + ongkir - diskon promo. (Total final tetap dihitung/divalidasi backend.)
    const subtotal = cartItems.reduce((sum, item) => sum + item.harga_total, 0);
    const shippingCost = selectedShipping?.cost || 0;
    // Diskon yang ditampilkan dibatasi sebesar subtotal + ongkir, sehingga total tidak pernah minus
    // (mis. promo nominal Rp200.000 pada pesanan Rp110.000).
    const discount = Math.min(promoDiscount, subtotal + shippingCost);
    const total = subtotal + shippingCost - discount;

    // Saat halaman dibuka: ambil daftar alamat user; alamat utama (utama=true) dipilih otomatis, jika tidak ada pakai alamat pertama.
    useEffect(() => {
        const fetchAddresses = async () => {
            try {
                const response = await addressService.getAddresses();
                if (response.success) {
                    setAddresses(response.data);
                    setSelectedAddress(response.data.find(a => a.utama) || response.data[0] || null);
                }
            } catch (error) {
                addToast({
                    type: 'error',
                    title: 'Error',
                    message: 'Gagal memuat alamat pengiriman',
                });
            } finally {
                setIsLoadingAddresses(false);
            }
        };
        fetchAddresses();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Ongkir bergantung pada alamat tujuan: begitu alamat diganti, pilihan & opsi lama (alamat sebelumnya) dibuang
    // agar biaya dan id metode pengiriman lama tidak ikut terhitung/terkirim. Harus dideklarasikan SEBELUM efek pemuat ongkir.
    useEffect(() => {
        setSelectedShipping(null);
        setShippingOptions([]);
    }, [selectedAddress]);

    useEffect(() => {
        // Muat ulang opsi ongkir setiap alamat atau langkah berubah, tapi hanya saat berada di langkah pengiriman.
        if (selectedAddress && currentStep === 'shipping') {
            fetchShippingOptions();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedAddress, currentStep]);

    // Hitung opsi pengiriman. Efek di atas memanggil ini saat user masuk ke langkah 'shipping'.
    const fetchShippingOptions = async () => {
        if (!selectedAddress) return;

        setIsLoadingShipping(true);
        try {
            // Panggil API ongkir dengan kota & provinsi tujuan serta total berat keranjang.
            const response = await shippingService.calculate({
                destination_city: selectedAddress.kota,
                destination_province: selectedAddress.provinsi,
                weight: totalWeight,
            });
            if (response.success) {
                setShippingOptions(response.data.shipping_options);
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal memuat opsi pengiriman',
            });
        } finally {
            setIsLoadingShipping(false);
        }
    };

    /**
     * Handler unggah bukti transfer.
     * Validasi: tipe harus JPG/PNG/PDF dan ukuran maksimal 5 MB.
     * Jika lolos -> fileService.upload(kategori 'payment_proof') -> simpan id file (dikirim saat submit)
     * dan preview gambar (PDF tidak punya preview).
     */
    const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        // Reset input agar file yang sama bisa dipilih ulang.
        e.target.value = '';
        if (!file) return;

        // Validasi tipe file.
        if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
            addToast({ type: 'error', title: 'File Tidak Didukung', message: 'Gunakan JPG, PNG, atau PDF' });
            return;
        }
        // Validasi ukuran maks 5 MB.
        if (file.size > 5 * 1024 * 1024) {
            addToast({ type: 'error', title: 'File Terlalu Besar', message: 'Ukuran maksimal 5 MB' });
            return;
        }

        setIsUploadingProof(true);
        try {
            const response = await fileService.upload(file, 'payment_proof');
            if (response.success) {
                setPaymentProofId(response.data.id);
                setPaymentProofPreview(file.type === 'application/pdf' ? null : URL.createObjectURL(file));
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Upload Gagal',
                message: error instanceof Error ? error.message : 'Gagal mengunggah bukti transfer',
            });
        } finally {
            setIsUploadingProof(false);
        }
    };

    // Hapus bukti transfer yang sudah diunggah dari state (agar bisa unggah ulang).
    const removePaymentProof = () => {
        setPaymentProofId(null);
        setPaymentProofPreview(null);
    };

    /**
     * Handler tombol Apply promo.
     * Validasi: kode tidak boleh kosong. Kirim kode + subtotal ke promoService.validateCode;
     * jika valid, simpan nilai diskon dan tandai promoApplied (input dikunci). Gagal -> toast error.
     */
    const handleApplyPromo = async () => {
        if (!promoCode.trim()) return;

        setIsApplyingPromo(true);
        try {
            const response = await promoService.validateCode(promoCode, subtotal);
            if (response.success && response.data.promo) {
                setPromoDiscount(response.data.diskon);
                setPromoApplied(true);
                addToast({
                    type: 'success',
                    title: 'Promo Applied!',
                    message: `Diskon ${formatPrice(response.data.diskon)} berhasil diterapkan`,
                });
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Promo Tidak Valid',
                message: error instanceof Error ? error.message : 'Kode promo tidak dapat digunakan',
            });
        } finally {
            setIsApplyingPromo(false);
        }
    };

    /**
     * Handler tombol Buat Pesanan (langkah review).
     * Validasi: (1) user harus login, (2) alamat & pengiriman wajib dipilih, dan bila transfer, bukti transfer wajib ada.
     * Alur: susun payload orderData (data pengiriman, pembayaran, promo, catatan, daftar item) -> createOrder
     *   -> sukses: kosongkan keranjang, toast nomor pesanan, pindah ke /akun/pesanan. Gagal: toast error.
     */
    const handleSubmitOrder = async () => {
        if (!user) {
            addToast({
                type: 'error',
                title: 'Belum Login',
                message: 'Silakan login terlebih dahulu untuk membuat pesanan',
            });
            return;
        }

        if (!selectedAddress || !selectedShipping || (paymentMethod === 'transfer' && !paymentProofId)) {
            addToast({
                type: 'error',
                title: 'Data Tidak Lengkap',
                message: 'Mohon lengkapi semua informasi checkout',
            });
            return;
        }

        setIsSubmitting(true);
        try {
            // Payload pesanan sesuai format API (nama field berbahasa Indonesia); bukti transfer & kode promo hanya jika berlaku.
            const orderData = {
                alamat_pengiriman_id: selectedAddress.id,
                metode_pengiriman_id: selectedShipping.id,
                metode_pembayaran: PAYMENT_METHOD_LABELS[paymentMethod],
                bukti_transfer_file_id: paymentMethod === 'transfer' ? (paymentProofId ?? undefined) : undefined,
                kode_promo: promoApplied ? promoCode : undefined,
                catatan: notes,
                // Setiap item keranjang dipetakan ke format item pesanan, termasuk nama pilihan dan file desain yang diunggah.
                items: cartItems.map(item => {
                    const details = getItemDisplay(item);
                    return {
                        produk_id: item.produk_id,
                        ukuran_id: item.config.ukuran_id,
                        nama_ukuran: details.sizeName,
                        bahan_id: item.config.bahan_id,
                        nama_bahan: details.materialName,
                        sisi_cetak_id: item.config.sisi_cetak_id,
                        nama_sisi_cetak: details.printSideName,
                        finishing_ids: item.config.finishingIds,
                        nama_finishing: details.finishingNames,
                        lebar_kustom: item.config.customWidth,
                        tinggi_kustom: item.config.customHeight,
                        jumlah: item.config.jumlah,
                        harga_satuan: item.harga_satuan,
                        harga_total: item.harga_total,
                        nama_file_diunggah: item.uploadedFile?.name,
                        tautan_file_diunggah: item.uploadedFile?.url,
                    };
                }),
            };

            const response = await orderService.createOrder(orderData);
            if (response.success) {
                clearCart();
                addToast({
                    type: 'success',
                    title: 'Pesanan Berhasil!',
                    message: `Nomor pesanan: ${response.data.nomor_pesanan}`,
                });
                navigate(`/akun/pesanan`);
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Gagal Membuat Pesanan',
                message: error instanceof Error ? error.message : 'Terjadi kesalahan',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    // Definisi langkah untuk stepper di bagian atas.
    const steps = [
        { key: 'address', label: 'Alamat', icon: MapPin },
        { key: 'shipping', label: 'Pengiriman', icon: Truck },
        { key: 'payment', label: 'Pembayaran', icon: CreditCard },
        { key: 'review', label: 'Review', icon: Check },
    ];

    // Syarat lanjut per langkah: alamat dipilih / ongkir dipilih / (COD atau bukti transfer ada) / review selalu boleh.
    const canProceed = () => {
        switch (currentStep) {
            case 'address': return !!selectedAddress;
            case 'shipping': return !!selectedShipping;
            case 'payment': return paymentMethod === 'cod' || !!paymentProofId;
            case 'review': return true;
            default: return false;
        }
    };

    // Pindah ke langkah berikutnya (jika belum di langkah terakhir).
    const goNext = () => {
        const stepOrder: CheckoutStep[] = ['address', 'shipping', 'payment', 'review'];
        const currentIndex = stepOrder.indexOf(currentStep);
        if (currentIndex < stepOrder.length - 1) {
            setCurrentStep(stepOrder[currentIndex + 1]);
        }
    };

    // Kembali ke langkah sebelumnya (jika bukan langkah pertama).
    const goBack = () => {
        const stepOrder: CheckoutStep[] = ['address', 'shipping', 'payment', 'review'];
        const currentIndex = stepOrder.indexOf(currentStep);
        if (currentIndex > 0) {
            setCurrentStep(stepOrder[currentIndex - 1]);
        }
    };

    // Keranjang kosong: checkout tidak bisa dilakukan, tampilkan ajakan belanja.
    if (cartItems.length === 0) {
        return (
            <div className="checkout-page">
                <div className="container py-16">
                    <div className="empty-state">
                        <AlertCircle size={48} />
                        <p>Keranjang belanja Anda kosong</p>
                        <Link to="/" className="btn btn-primary">Mulai Belanja</Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="checkout-page">
            <div className="container">
                {/* Header */}
                <div className="checkout-header">
                    <Link to="/keranjang" className="back-btn">
                        <ChevronLeft size={20} />
                        Kembali ke Keranjang
                    </Link>
                    <h1>Checkout</h1>
                </div>

                {/* Stepper: klik langkah hanya bisa untuk langkah saat ini atau sebelumnya (tidak boleh melompat maju) */}
                {/* Progress Steps */}
                <div className="checkout-steps">
                    {steps.map((step, index) => (
                        <div
                            key={step.key}
                            className={`step ${currentStep === step.key ? 'active' : ''} ${steps.findIndex(s => s.key === currentStep) > index ? 'completed' : ''}`}
                            onClick={() => {
                                if (steps.findIndex(s => s.key === currentStep) >= index) {
                                    setCurrentStep(step.key as CheckoutStep);
                                }
                            }}
                        >
                            <div className="step-icon">
                                {steps.findIndex(s => s.key === currentStep) > index ? (
                                    <Check size={20} />
                                ) : (
                                    <step.icon size={20} />
                                )}
                            </div>
                            <span className="step-label">{step.label}</span>
                        </div>
                    ))}
                </div>

                <div className="checkout-content">
                    {/* Main Content */}
                    <div className="checkout-main">
                        {/* Langkah 1 - Alamat: pilih dari alamat tersimpan; tambah alamat baru lewat halaman akun */}
                        {/* Address Step */}
                        {currentStep === 'address' && (
                            <div className="checkout-section">
                                <h2><MapPin size={24} /> Alamat Pengiriman</h2>

                                {isLoadingAddresses ? (
                                    <div className="loading-state">
                                        <Loader2 className="spinner" size={32} />
                                        <p>Memuat alamat...</p>
                                    </div>
                                ) : addresses.length > 0 ? (
                                    <div className="address-list">
                                        {addresses.map(addr => (
                                            <div
                                                key={addr.id}
                                                className={`address-card ${selectedAddress?.id === addr.id ? 'selected' : ''}`}
                                                onClick={() => setSelectedAddress(addr)}
                                            >
                                                <div className="address-radio">
                                                    <div className="radio-dot"></div>
                                                </div>
                                                <div className="address-content">
                                                    <div className="address-name">{addr.nama_penerima}</div>
                                                    <div className="address-phone">{addr.telepon}</div>
                                                    <div className="address-text">
                                                        {addr.alamat}, {addr.kota}, {addr.provinsi} {addr.kode_pos}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="empty-state">
                                        <AlertCircle size={48} />
                                        <p>Belum ada alamat tersimpan</p>
                                    </div>
                                )}

                                <button
                                    type="button"
                                    className="btn btn-outline add-address-btn"
                                    onClick={() => navigate('/akun/alamat')}
                                >
                                    <Plus size={20} />
                                    Tambah Alamat Baru
                                </button>
                            </div>
                        )}

                        {/* Langkah 2 - Pengiriman: pilih salah satu opsi ongkir hasil API */}
                        {/* Shipping Step */}
                        {currentStep === 'shipping' && (
                            <div className="checkout-section">
                                <h2><Truck size={24} /> Metode Pengiriman</h2>

                                {isLoadingShipping ? (
                                    <div className="loading-state">
                                        <Loader2 className="spinner" size={32} />
                                        <p>Memuat opsi pengiriman...</p>
                                    </div>
                                ) : shippingOptions.length > 0 ? (
                                    <div className="shipping-list">
                                        {shippingOptions.map(option => (
                                            <div
                                                key={option.id}
                                                className={`shipping-card ${selectedShipping?.id === option.id ? 'selected' : ''}`}
                                                onClick={() => setSelectedShipping(option)}
                                            >
                                                <div className="shipping-radio">
                                                    <div className="radio-dot"></div>
                                                </div>
                                                <div className="shipping-content">
                                                    <div className="shipping-provider">{option.provider}</div>
                                                    <div className="shipping-service">{option.service}</div>
                                                    <div className="shipping-eta">{option.estimated_days}</div>
                                                </div>
                                                <div className="shipping-price">
                                                    {formatPrice(option.cost)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="empty-state">
                                        <AlertCircle size={48} />
                                        <p>Tidak ada opsi pengiriman tersedia</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Langkah 3 - Pembayaran: COD atau transfer manual (tampil rekening + unggah bukti transfer) */}
                        {/* Payment Step */}
                        {currentStep === 'payment' && (
                            <div className="checkout-section">
                                <h2><CreditCard size={24} /> Metode Pembayaran</h2>

                                <div
                                    className={`payment-card ${paymentMethod === 'cod' ? 'selected' : ''}`}
                                    onClick={() => setPaymentMethod('cod')}
                                >
                                    <div className="payment-radio"><div className="radio-dot"></div></div>
                                    <div className="payment-icon"><Wallet size={24} /></div>
                                    <div className="payment-content">
                                        <div className="payment-name">Bayar di Tempat</div>
                                        <div className="payment-desc">Bayar tunai saat pesanan diambil atau diantar</div>
                                    </div>
                                </div>

                                <div
                                    className={`payment-card ${paymentMethod === 'transfer' ? 'selected' : ''}`}
                                    onClick={() => setPaymentMethod('transfer')}
                                >
                                    <div className="payment-radio"><div className="radio-dot"></div></div>
                                    <div className="payment-icon"><Landmark size={24} /></div>
                                    <div className="payment-content">
                                        <div className="payment-name">Transfer Bank Manual</div>
                                        <div className="payment-desc">Transfer ke rekening di bawah, lalu unggah bukti transfer</div>
                                    </div>
                                </div>

                                {paymentMethod === 'cod' ? (
                                    <div className="bank-account-card">
                                        Admin kami akan menghubungi Anda untuk konfirmasi jadwal pengambilan/pengiriman dan pembayaran tunai.
                                    </div>
                                ) : (
                                    <>
                                        <div className="bank-account-card">
                                            <div className="bank-account-bank">{BANK_ACCOUNT.bank}</div>
                                            <div className="bank-account-number">
                                                {BANK_ACCOUNT.accountNumber}
                                                <button
                                                    type="button"
                                                    className="copy-btn"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(BANK_ACCOUNT.accountNumber);
                                                        addToast({ type: 'success', title: 'Disalin!', message: 'Nomor rekening disalin' });
                                                    }}
                                                >
                                                    <Copy size={16} />
                                                </button>
                                            </div>
                                            <div className="bank-account-name">a.n. {BANK_ACCOUNT.accountName}</div>
                                        </div>

                                        <div className="proof-upload-section">
                                            <h3>Unggah Bukti Transfer</h3>
                                            {paymentProofId ? (
                                                <div className="proof-preview">
                                                    {paymentProofPreview ? (
                                                        <img src={paymentProofPreview} alt="Bukti transfer" />
                                                    ) : (
                                                        <div className="proof-file-placeholder">
                                                            <FileText size={32} />
                                                            <span>Bukti terunggah</span>
                                                        </div>
                                                    )}
                                                    <button type="button" className="btn btn-outline proof-remove-btn" onClick={removePaymentProof}>
                                                        <X size={16} /> Hapus
                                                    </button>
                                                </div>
                                            ) : (
                                                <label className="proof-upload-dropzone">
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,application/pdf"
                                                        onChange={handleProofFileChange}
                                                        disabled={isUploadingProof}
                                                    />
                                                    {isUploadingProof ? (
                                                        <>
                                                            <Loader2 className="spinner" size={28} />
                                                            <span>Mengunggah...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Upload size={28} />
                                                            <span>Klik untuk pilih screenshot/foto bukti transfer</span>
                                                            <span className="proof-upload-hint">JPG, PNG, atau PDF, maks 5 MB</span>
                                                        </>
                                                    )}
                                                </label>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* Langkah 4 - Review: cek item, pengiriman, pembayaran, dan isi catatan sebelum membuat pesanan */}
                        {/* Review Step */}
                        {currentStep === 'review' && (
                            <div className="checkout-section">
                                <h2><ShoppingBag size={24} /> Review Pesanan</h2>

                                {/* Order Items */}
                                <div className="review-items">
                                    {cartItems.map(item => {
                                        const details = getItemDisplay(item);
                                        return (
                                            <div key={item.id} className="review-item">
                                                <img src={item.product.gambar[0]} alt={item.product.nama} />
                                                <div className="item-details">
                                                    <div className="item-name">{item.product.nama}</div>
                                                    <div className="item-specs">
                                                        {details.sizeName} • {details.materialName} • {details.printSideName}
                                                    </div>
                                                    <div className="item-qty">Qty: {item.config.jumlah}</div>
                                                </div>
                                                <div className="item-price">{formatPrice(item.harga_total)}</div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Shipping Info */}
                                <div className="review-section">
                                    <h3>Pengiriman</h3>
                                    <div className="review-info">
                                        <div>
                                            <strong>{selectedAddress?.nama_penerima}</strong>
                                            <p>{selectedAddress?.alamat}, {selectedAddress?.kota}</p>
                                        </div>
                                        <div>
                                            <strong>{selectedShipping?.provider} - {selectedShipping?.service}</strong>
                                            <p>{selectedShipping?.estimated_days}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Payment Info */}
                                <div className="review-section">
                                    <h3>Pembayaran</h3>
                                    <div className="review-info">
                                        <div>
                                            <strong>{PAYMENT_METHOD_LABELS[paymentMethod]}</strong>
                                        </div>
                                    </div>
                                </div>

                                {/* Notes */}
                                <div className="review-section">
                                    <h3>Catatan (Opsional)</h3>
                                    <textarea
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="Tambahkan catatan untuk pesanan..."
                                        rows={3}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Tombol Kembali / Lanjutkan; di langkah review menjadi tombol Buat Pesanan */}
                        {/* Navigation Buttons */}
                        <div className="checkout-navigation">
                            {currentStep !== 'address' && (
                                <button className="btn btn-outline" onClick={goBack}>
                                    <ChevronLeft size={20} />
                                    Kembali
                                </button>
                            )}

                            {currentStep !== 'review' ? (
                                <button
                                    className="btn btn-primary"
                                    onClick={goNext}
                                    disabled={!canProceed()}
                                >
                                    Lanjutkan
                                    <ChevronRight size={20} />
                                </button>
                            ) : (
                                <button
                                    className="btn btn-primary"
                                    onClick={handleSubmitOrder}
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="spinner" size={20} />
                                            Memproses...
                                        </>
                                    ) : (
                                        <>
                                            Buat Pesanan
                                            <Check size={20} />
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Sidebar ringkasan: daftar item, kode promo, subtotal, ongkir, diskon, total */}
                    {/* Order Summary Sidebar */}
                    <div className="checkout-sidebar">
                        <div className="order-summary">
                            <h3>Ringkasan Pesanan</h3>

                            <div className="summary-items">
                                {cartItems.map(item => (
                                    <div key={item.id} className="summary-item">
                                        <span>{item.product.nama} x{item.config.jumlah}</span>
                                        <span>{formatPrice(item.harga_total)}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="summary-divider"></div>

                            {/* Input kode promo (otomatis huruf besar); dikunci setelah berhasil diterapkan */}
                            {/* Promo Code */}
                            <div className="promo-section">
                                <div className="promo-input">
                                    <Tag size={18} />
                                    <input
                                        type="text"
                                        value={promoCode}
                                        onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                                        placeholder="Kode promo"
                                        disabled={promoApplied || isApplyingPromo}
                                    />
                                    <button
                                        onClick={handleApplyPromo}
                                        disabled={!promoCode.trim() || promoApplied || isApplyingPromo}
                                    >
                                        {isApplyingPromo ? <Loader2 className="spinner" size={16} /> : 'Apply'}
                                    </button>
                                </div>
                                {promoApplied && (
                                    <div className="promo-applied">
                                        <Check size={16} />
                                        Promo {promoCode} diterapkan
                                    </div>
                                )}
                            </div>

                            <div className="summary-divider"></div>

                            <div className="summary-row">
                                <span>Subtotal</span>
                                <span>{formatPrice(subtotal)}</span>
                            </div>
                            <div className="summary-row">
                                <span>Ongkos Kirim</span>
                                <span>{shippingCost > 0 ? formatPrice(shippingCost) : '-'}</span>
                            </div>
                            {discount > 0 && (
                                <div className="summary-row discount">
                                    <span>Diskon</span>
                                    <span>-{formatPrice(discount)}</span>
                                </div>
                            )}

                            <div className="summary-divider"></div>

                            <div className="summary-total">
                                <span>Total</span>
                                <span>{formatPrice(total)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
