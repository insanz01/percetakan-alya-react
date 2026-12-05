// Peran file: root aplikasi. Berisi daftar semua route (publik dan akun pelanggan) dan komponen global. Admin ada di aplikasi terpisah (percetakan-alya-admin).
import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth/RequireAuth';
import Toast from './components/Toast';
import SessionExpiredModal from './components/SessionExpiredModal/SessionExpiredModal';
import { setUnauthorizedHandler } from './lib/api';
import { useAuthStore, useUIStore } from './store';
import Home from './pages/Home';
import Category from './pages/Category';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Login from './pages/Login';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import About from './pages/About';
import Contact from './pages/Contact';
import Promo from './pages/Promo';
import Checkout from './pages/Checkout';
import Search from './pages/Search';
import FAQ from './pages/FAQ';
import BestSeller from './pages/BestSeller';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import Account from './pages/Account';
import OrderHistory from './pages/Account/OrderHistory';
import AddressList from './pages/Account/AddressList';
import UserOrderDetail from './pages/Account/UserOrderDetail';
import AccountSettings from './pages/Account/AccountSettings';


/**
 * Komponen root aplikasi: mendefinisikan seluruh routing (react-router-dom v6).
 *
 * Props: tidak ada.
 * State: tidak ada lokal; memakai useAuthStore (status login) dan useUIStore (modal/toast).
 * Alur:
 *  1. useEffect mendaftarkan handler "401 Unauthorized" ke lib/api.
 *  2. Router memilih route berdasarkan URL. Urutan: route auth (tanpa Layout),
 *     lalu route toko publik/akun (dibungkus Layout).
 *  3. Toast dan SessionExpiredModal dirender global di luar Routes.
 * Catatan route yang dilindungi:
 *  - Tidak ada komponen ProtectedRoute di file ini. Rute /akun/* dibungkus RequireAuth
 *    (tanpa token -> /login); Checkout (cek user
 *    saat membuat pesanan). Server juga tetap
 *    memvalidasi token (respons 401 memicu handler di bawah).
 * Dirender: <Router> berisi semua <Routes>, Toast, dan SessionExpiredModal.
 */
function App() {
    // Saat API membalas 401 (token kadaluarsa): reset status login & tampilkan modal "Sesi Berakhir"
    useEffect(() => {
        setUnauthorizedHandler(() => {
            useAuthStore.setState({ user: null, isAuthenticated: false });
            useUIStore.getState().setLoginModalOpen(true);
        });
    }, []);

    return (
        <Router>
            <Routes>
                {/* Route autentikasi (tanpa Layout/navbar): login, daftar, lupa password */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/lupa-password" element={<ResetPassword />} />

                {/* Route toko: path="*" menangkap semua URL sisanya, lalu Routes bersarang dirender di dalam Layout (header+footer) */}
                <Route path="*" element={
                    <Layout>
                        <Routes>
                            {/* Home */}
                            <Route path="/" element={<Home />} />

                            {/* Categories */}
                            <Route path="/kategori" element={<Category />} />
                            <Route path="/kategori/:slug" element={<Category />} />

                            {/* Product */}
                            <Route path="/produk/:slug" element={<ProductDetail />} />

                            {/* Cart & Checkout */}
                            <Route path="/keranjang" element={<Cart />} />
                            <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />

                            {/* Search */}
                            <Route path="/cari" element={<Search />} />

                            {/* Static Pages */}
                            <Route path="/promo" element={<Promo />} />
                            <Route path="/best-seller" element={<BestSeller />} />
                            <Route path="/tentang" element={<About />} />
                            <Route path="/kontak" element={<Contact />} />
                            <Route path="/faq" element={<FAQ />} />

                            {/* Akun pengguna (butuh login; dicek di dalam halamannya) */}
                            <Route path="/akun" element={<RequireAuth><Account /></RequireAuth>} />
                            <Route path="/akun/pesanan" element={<RequireAuth><OrderHistory /></RequireAuth>} />
                            <Route path="/akun/pesanan/:id" element={<RequireAuth><UserOrderDetail /></RequireAuth>} />
                            <Route path="/akun/alamat" element={<RequireAuth><AddressList /></RequireAuth>} />
                            <Route path="/akun/pengaturan" element={<RequireAuth><AccountSettings /></RequireAuth>} />

                            {/* Legal */}
                            <Route path="/privacy" element={<Privacy />} />
                            <Route path="/terms" element={<Terms />} />

                            {/* 404: path="*" jika tidak ada route yang cocok */}
                            <Route path="*" element={
                                <div className="container py-16">
                                    <div style={{
                                        textAlign: 'center',
                                        padding: 'var(--spacing-16)',
                                        background: 'var(--bg-primary)',
                                        borderRadius: 'var(--radius-xl)'
                                    }}>
                                        <h1 style={{ fontSize: 'var(--font-size-5xl)', marginBottom: 'var(--spacing-4)' }}>404</h1>
                                        <h2 style={{ marginBottom: 'var(--spacing-4)' }}>Halaman Tidak Ditemukan</h2>
                                        <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--spacing-8)' }}>
                                            Halaman yang Anda cari tidak tersedia.
                                        </p>
                                        <a href="/" className="btn btn-primary">
                                            Kembali ke Beranda
                                        </a>
                                    </div>
                                </div>
                            } />
                        </Routes>
                    </Layout>
                } />
            </Routes>

            {/* Toast global (notifikasi sukses/error di semua halaman) */}
            <Toast />

            {/* Session expired -> prompt re-login */}
            <SessionExpiredModal />
        </Router>
    );
}

export default App;
