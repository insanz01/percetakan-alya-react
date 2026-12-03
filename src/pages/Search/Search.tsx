// Peran file: halaman pencarian produk dengan query tersimpan di URL.
import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, X, Loader2, Package, ChevronRight } from 'lucide-react';
import { useProductSearch } from '../../hooks';
import { formatPrice } from '../../lib/utils';
import './Search.css';

/**
 * Halaman pencarian produk (/cari?q=...).
 * Props: tidak ada.
 * State: query (teks input, nilai awal dari parameter URL ?q=). Data: useProductSearch(query)
 *   -> results, isLoading, error.
 * Alur: query disinkronkan ke URL lewat useEffect; hasil dicari di API. Tampilan bergantung
 *   status: loading -> error -> query < 2 karakter (petunjuk) -> kosong -> daftar hasil.
 * Dirender: kotak cari besar + hasil dalam grid kartu produk.
 */
export default function Search() {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialQuery = searchParams.get('q') || '';
    const [query, setQuery] = useState(initialQuery);
    const { results, isLoading, error } = useProductSearch(query);

    // useEffect: simpan kata kunci di URL (?q=) agar bisa di-bookmark/dibagikan
    useEffect(() => {
        if (query) {
            setSearchParams({ q: query });
        } else {
            setSearchParams({});
        }
    }, [query, setSearchParams]);

    /** Handler tombol X: kosongkan kata kunci. */
    const handleClear = () => {
        setQuery('');
    };

    return (
        <div className="search-page">
            <div className="container">
                {/* Search Header */}
                <div className="search-header">
                    <h1>Pencarian Produk</h1>
                    <div className="search-box-large">
                        <SearchIcon size={24} />
                        <input
                            type="text"
                            placeholder="Cari produk yang Anda inginkan..."
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            autoFocus
                        />
                        {query && (
                            <button className="clear-btn" onClick={handleClear}>
                                <X size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Hasil: dirender berdasarkan status (loading/error/hint/kosong/hasil) */}
                <div className="search-results">
                    {isLoading ? (
                        <div className="loading-state">
                            <Loader2 className="spinner" size={48} />
                            <p>Mencari produk...</p>
                        </div>
                    ) : error ? (
                        <div className="error-state">
                            <p>{error}</p>
                        </div>
                    ) : query.length < 2 ? ( // validasi: minimal 2 karakter
                        <div className="hint-state">
                            <SearchIcon size={64} />
                            <h3>Mulai Mencari</h3>
                            <p>Ketik minimal 2 karakter untuk mencari produk</p>
                        </div>
                    ) : results.length === 0 ? (
                        <div className="empty-state">
                            <Package size={64} />
                            <h3>Tidak Ada Hasil</h3>
                            <p>Tidak ditemukan produk untuk "{query}"</p>
                            <div className="suggestions">
                                <h4>Saran:</h4>
                                <ul>
                                    <li>Coba kata kunci yang berbeda</li>
                                    <li>Coba kata kunci yang lebih umum</li>
                                    <li>Periksa ejaan kata kunci</li>
                                </ul>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="results-header">
                                <p>Ditemukan <strong>{results.length}</strong> produk untuk "{query}"</p>
                            </div>

                            <div className="products-grid">
                                {results.map(product => (
                                    <Link
                                        key={product.id}
                                        to={`/produk/${product.slug}`}
                                        className="product-card"
                                    >
                                        <div className="product-image">
                                            <img
                                                src={product.gambar?.[0] || 'https://via.placeholder.com/300'}
                                                alt={product.nama}
                                            />
                                            {product.promo && product.persenPromo && (
                                                <div className="promo-badge">
                                                    -{product.persenPromo}%
                                                </div>
                                            )}
                                        </div>
                                        <div className="product-content">
                                            <h3 className="product-name">{product.nama}</h3>
                                            <p className="product-category">{product.deskripsiSingkat}</p>
                                            <div className="product-price">
                                                <span className="price">
                                                    {formatPrice(product.hargaDasar)}
                                                </span>
                                                <span className="unit">/lembar</span>
                                            </div>
                                            <div className="product-footer">
                                                <span className="view-detail">
                                                    Lihat Detail
                                                    <ChevronRight size={16} />
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
