// Peran file: halaman promo; kode promo aktif, hitung mundur, dan produk diskon semuanya dari API.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ChevronRight,
    Star,
    Clock,
    Percent,
    Gift,
    Timer,
    Sparkles
} from 'lucide-react';
import { useProducts } from '../../hooks';
import { formatPrice } from '../../lib/utils';
import NewsletterForm from '../../components/NewsletterForm/NewsletterForm';
import { promoService, type ActivePromo } from '../../lib/promoService';
import type { Product } from '../../types';
import './Promo.css';

const GRADIENTS = [
    'linear-gradient(135deg, #667eea, #764ba2)',
    'linear-gradient(135deg, #f093fb, #f5576c)',
    'linear-gradient(135deg, #4facfe, #00f2fe)',
];

/** Label diskon singkat untuk kartu: "30%" atau "Rp 50.000". */
const discountLabel = (p: ActivePromo) => (p.tipe === 'percentage' ? `${Number(p.diskon)}%` : formatPrice(Number(p.diskon)));

/** Sisa waktu sampai `end` dipecah ke hari/jam/menit/detik (0 bila sudah lewat). */
function remaining(end: number, now: number) {
    const s = Math.max(0, Math.floor((end - now) / 1000));
    return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/**
 * Halaman promo (/promo).
 * Data: promo aktif dari GET /promos/active (kedaluwarsa tidak pernah dikirim server) dan produk berlabel promo.
 * Hitung mundur berjalan sampai promo aktif yang paling cepat berakhir; disembunyikan bila tidak ada batas waktu.
 */
export default function Promo() {
    // Panggilan API: semua produk aktif
    const { data: allProducts } = useProducts({ active: true });
    const [promos, setPromos] = useState<ActivePromo[]>([]);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        promoService.getActive().then((res) => setPromos(res.data ?? [])).catch(() => setPromos([]));
    }, []);

    // Detak 1 detik untuk hitung mundur
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);

    // Hanya produk yang sedang promo
    const promoProducts = (allProducts || []).filter(p => p.promo);

    const endTimes = promos.filter(p => p.tanggal_berakhir).map(p => new Date(p.tanggal_berakhir as string).getTime()).filter(t => t > now);
    const nearestEnd = endTimes.length ? Math.min(...endTimes) : null;
    const left = nearestEnd ? remaining(nearestEnd, now) : null;

    return (
        <div className="promo-page">
            {/* Breadcrumb */}
            <div className="breadcrumb-section">
                <div className="container">
                    <nav className="breadcrumb">
                        <Link to="/">Beranda</Link>
                        <ChevronRight size={14} />
                        <span>Promo</span>
                    </nav>
                </div>
            </div>

            {/* Hero Section */}
            <section className="promo-hero">
                <div className="promo-hero-bg" />
                <div className="container">
                    <div className="promo-hero-content">
                        <div className="promo-hero-badge">
                            <Sparkles size={16} />
                            <span>Penawaran Spesial</span>
                        </div>
                        <h1>Promo Minggu Ini!</h1>
                        <p>Nikmati diskon spesial dan penawaran terbatas untuk berbagai produk percetakan berkualitas</p>

                        {/* Countdown Timer: dari tanggal berakhir promo aktif terdekat */}
                        {left && (
                            <div className="countdown-container">
                                <p className="countdown-label">
                                    <Timer size={16} />
                                    Promo terdekat berakhir dalam:
                                </p>
                                <div className="countdown-timer">
                                    <div className="countdown-item">
                                        <span className="countdown-value">{left.d}</span>
                                        <span className="countdown-unit">Hari</span>
                                    </div>
                                    <span className="countdown-separator">:</span>
                                    <div className="countdown-item">
                                        <span className="countdown-value">{String(left.h).padStart(2, '0')}</span>
                                        <span className="countdown-unit">Jam</span>
                                    </div>
                                    <span className="countdown-separator">:</span>
                                    <div className="countdown-item">
                                        <span className="countdown-value">{String(left.m).padStart(2, '0')}</span>
                                        <span className="countdown-unit">Menit</span>
                                    </div>
                                    <span className="countdown-separator">:</span>
                                    <div className="countdown-item">
                                        <span className="countdown-value">{String(left.s).padStart(2, '0')}</span>
                                        <span className="countdown-unit">Detik</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* Kartu kode promo (dari array promoBanners) */}
            <section className="promo-banners-section py-12">
                <div className="container">
                    <div className="section-header">
                        <div className="section-header-left">
                            <Gift size={24} className="section-icon" />
                            <div>
                                <h2>Kode Promo Aktif</h2>
                                <p>Gunakan kode berikut saat checkout</p>
                            </div>
                        </div>
                    </div>

                    {promos.length > 0 ? (
                        <div className="promo-banners-grid">
                            {promos.map((promo, index) => (
                                <div key={promo.id} className="promo-banner-card" style={{ background: GRADIENTS[index % GRADIENTS.length] }}>
                                    <div className="promo-banner-content">
                                        <span className="promo-banner-discount">{discountLabel(promo)}</span>
                                        <h3>{promo.deskripsi || `Diskon ${discountLabel(promo)}`}</h3>
                                        <p>
                                            {Number(promo.min_beli) > 0 ? `Minimal belanja ${formatPrice(Number(promo.min_beli))}` : 'Tanpa minimal belanja'}
                                            {promo.maks_diskon ? `, maksimal potongan ${formatPrice(Number(promo.maks_diskon))}` : ''}
                                        </p>
                                        <div className="promo-banner-code">
                                            <span>Kode:</span>
                                            <strong>{promo.kode}</strong>
                                        </div>
                                        <span className="promo-banner-valid">
                                            {promo.tanggal_berakhir
                                                ? `Berlaku s/d ${new Date(promo.tanggal_berakhir).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
                                                : 'Tanpa batas waktu'}
                                        </span>
                                    </div>
                                    <div className="promo-banner-pattern" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-promo">
                            <Gift size={48} />
                            <h3>Belum ada kode promo aktif</h3>
                            <p>Pantau terus halaman ini untuk mendapatkan penawaran menarik!</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Produk diskon: grid jika ada, kalau tidak tampil pesan kosong */}
            <section className="promo-products-section py-12">
                <div className="container">
                    <div className="section-header">
                        <div className="section-header-left">
                            <Percent size={24} className="section-icon" />
                            <div>
                                <h2>Produk Diskon</h2>
                                <p>Produk dengan potongan harga spesial</p>
                            </div>
                        </div>
                    </div>

                    {promoProducts.length > 0 ? (
                        <div className="promo-products-grid">
                            {promoProducts.map((product) => (
                                <PromoProductCard key={product.id} product={product} />
                            ))}
                        </div>
                    ) : (
                        <div className="empty-promo">
                            <Percent size={48} />
                            <h3>Tidak ada promo saat ini</h3>
                            <p>Pantau terus halaman ini untuk mendapatkan penawaran menarik!</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Info Section */}
            <section className="promo-info-section py-12">
                <div className="container">
                    <div className="promo-info-grid">
                        <div className="promo-info-card">
                            <div className="promo-info-icon">
                                <Percent size={28} />
                            </div>
                            <h4>Diskon Langsung</h4>
                            <p>Potongan harga langsung tanpa minimum pembelian untuk produk tertentu</p>
                        </div>
                        <div className="promo-info-card">
                            <div className="promo-info-icon">
                                <Gift size={28} />
                            </div>
                            <h4>Kode Promo</h4>
                            <p>Masukkan kode promo saat checkout untuk mendapatkan diskon tambahan</p>
                        </div>
                        <div className="promo-info-card">
                            <div className="promo-info-icon">
                                <Timer size={28} />
                            </div>
                            <h4>Waktu Terbatas</h4>
                            <p>Promo berlaku dalam waktu terbatas. Segera order sebelum kehabisan!</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* CTA berlangganan: terhubung ke POST /newsletter/subscribe */}
            <section className="promo-cta-section">
                <div className="container">
                    <div className="promo-cta">
                        <div className="promo-cta-content">
                            <h2>Tidak Ingin Ketinggalan Promo?</h2>
                            <p>Daftar sekarang dan dapatkan notifikasi promo langsung di email Anda!</p>
                            <NewsletterForm className="promo-cta-form" buttonClassName="btn btn-accent" />
                            <span className="promo-cta-note">* Kami tidak akan mengirim spam</span>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}

/**
 * Kartu produk diskon.
 * Props: product (Product). State: tidak ada.
 * Alur: harga sekarang = harga per unit tier terakhir; harga asli dihitung mundur dari
 *   persen promo: asli = sekarang / (1 - persen/100).
 * Catatan: mengasumsikan tierJumlah tidak kosong (jika kosong akan error).
 * Dirender: link ke detail produk dengan gambar, badge diskon, harga coret & harga akhir.
 */
function PromoProductCard({ product }: { product: Product }) {
    const lowestPrice = product.tierJumlah[product.tierJumlah.length - 1].pricePerUnit;
    const originalPrice = lowestPrice / (1 - (product.persenPromo || 0) / 100);

    return (
        <Link to={`/produk/${product.slug}`} className="promo-product-card">
            <div className="promo-product-image-wrapper">
                <img
                    src={product.gambar[0]}
                    alt={product.nama}
                    className="promo-product-image"
                    loading="lazy"
                />
                <div className="promo-product-badges">
                    {product.persenPromo && (
                        <span className="promo-badge-discount">
                            -{product.persenPromo}%
                        </span>
                    )}
                    {product.terlaris && (
                        <span className="promo-badge-bestseller">
                            <Star size={12} /> Best Seller
                        </span>
                    )}
                </div>
                <div className="promo-product-overlay">
                    <span>Lihat Detail</span>
                </div>
            </div>

            <div className="promo-product-content">
                <h3 className="promo-product-name">{product.nama}</h3>
                <p className="promo-product-description">{product.deskripsiSingkat}</p>

                <div className="promo-product-meta">
                    <div className="promo-product-delivery">
                        <Clock size={14} />
                        <span>{product.estimasiHari} hari</span>
                    </div>
                    <div className="promo-product-min-order">
                        Min. {product.minPesan} pcs
                    </div>
                </div>

                <div className="promo-product-pricing">
                    <div className="promo-price-row">
                        <span className="promo-original-price">{formatPrice(originalPrice)}</span>
                        <span className="promo-discount-badge">-{product.persenPromo}%</span>
                    </div>
                    <div className="promo-price-row">
                        <span className="promo-current-price">{formatPrice(lowestPrice)}</span>
                        <span className="promo-price-unit">/pcs</span>
                    </div>
                </div>
            </div>
        </Link>
    );
}
