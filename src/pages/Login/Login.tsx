// Peran file: halaman login. Form tervalidasi, login via useAuthStore, redirect berdasar peran.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, Printer, Sparkles, Banknote, Truck, Shield } from 'lucide-react';
import { useAuthStore, useUIStore } from '../../store';
import './Login.css';

/**
 * Halaman login pelanggan (/login), tanpa Layout. Staf masuk lewat aplikasi admin terpisah.
 * Props: tidak ada.
 * State lokal: email, password, showPassword (lihat/sembunyikan), errors (pesan validasi).
 * State global: login() & isLoading dari useAuthStore, addToast dari useUIStore.
 * Alur: validateForm -> login(email, password) -> toast -> beranda. Akun staf ditolak.
 * Dirender: kartu form (email, password, lupa password, tombol Masuk), tautan daftar, dan panel dekoratif.
 */
export default function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login, isLoading } = useAuthStore();
    const { addToast } = useUIStore();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

    /** Validasi form di sisi klien: email wajib & format valid, password wajib & min. 6 karakter. */
    const validateForm = (): boolean => {
        const newErrors: { email?: string; password?: string } = {};

        if (!email) {
            newErrors.email = 'Email wajib diisi';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            newErrors.email = 'Format email tidak valid';
        }

        if (!password) {
            newErrors.password = 'Password wajib diisi';
        } else if (password.length < 6) {
            newErrors.password = 'Password minimal 6 karakter';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    /** Handler submit: cegah reload, validasi, panggil login, lalu toast + redirect sesuai peran. */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        // Panggilan API login lewat store (menyimpan token & data user)
        const success = await login(email, password);

        // Toko hanya untuk pelanggan: akun staf (admin/super admin) ditolak backend (403). Jika backend lama
        // masih meloloskannya, sesi dibatalkan di sini agar staf tidak masuk lewat toko.
        const loggedInUser = useAuthStore.getState().user;
        if (success && loggedInUser && (loggedInUser.peran === 'admin' || loggedInUser.peran === 'super_admin')) {
            await useAuthStore.getState().logout();
            addToast({ type: 'error', title: 'Login gagal', message: 'Akun staf masuk melalui aplikasi admin.' });
            return;
        }

        if (success) {
            addToast({
                type: 'success',
                title: 'Login berhasil',
                message: 'Selamat datang kembali!',
            });
            // Kembali ke halaman yang tadi dituju (mis. /checkout) bila dialihkan dari RequireAuth; hanya path internal
            const from = (location.state as { from?: string } | null)?.from;
            navigate(from && from.startsWith('/') && !from.startsWith('//') ? from : '/');
        } else {
            addToast({
                type: 'error',
                title: 'Login gagal',
                message: useAuthStore.getState().error || 'Email atau password salah',
            });
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-card">
                    {/* Logo */}
                    <Link to="/" className="auth-logo">
                        <Printer className="logo-icon" size={24} />
                        <span className="logo-text">
                            Semanggi<span className="logo-accent">Print</span>
                        </span>
                    </Link>

                    <h1>Masuk ke Akun</h1>
                    <p className="auth-subtitle">Selamat datang kembali! Silakan masuk ke akun Anda.</p>

                    <form onSubmit={handleSubmit} className="auth-form">
                        {/* Field email; pesan error dihapus saat user mengetik ulang */}
                        <div className="form-group">
                            <label className="label" htmlFor="email">Email</label>
                            <div className="input-wrapper">
                                <Mail size={18} className="input-icon" />
                                <input
                                    type="email"
                                    id="email"
                                    className={`input input-with-icon ${errors.email ? 'input-error' : ''}`}
                                    placeholder="nama@email.com"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        if (errors.email) setErrors({ ...errors, email: undefined });
                                    }}
                                />
                            </div>
                            {errors.email && <span className="error-message">{errors.email}</span>}
                        </div>

                        {/* Password */}
                        <div className="form-group">
                            <label className="label" htmlFor="password">Password</label>
                            <div className="input-wrapper">
                                <Lock size={18} className="input-icon" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    className={`input input-with-icon ${errors.password ? 'input-error' : ''}`}
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        if (errors.password) setErrors({ ...errors, password: undefined });
                                    }}
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                            {errors.password && <span className="error-message">{errors.password}</span>}
                        </div>

                        {/* Forgot Password */}
                        <div className="form-options">
                            <Link to="/lupa-password" className="forgot-password">
                                Lupa password?
                            </Link>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            className="btn btn-primary btn-lg w-full"
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 size={20} className="animate-spin" />
                                    Memproses...
                                </>
                            ) : (
                                <>
                                    Masuk
                                    <ArrowRight size={20} />
                                </>
                            )}
                        </button>
                    </form>

                    {/* Register Link */}
                    <p className="auth-footer">
                        Belum punya akun? <Link to="/register">Daftar sekarang</Link>
                    </p>
                </div>

                {/* Panel dekoratif (promosi keunggulan), tidak interaktif */}
                <div className="auth-decoration">
                    <div className="decoration-content">
                        <h2>Platform Percetakan Online Terpercaya</h2>
                        <p>Cetak berbagai kebutuhan bisnis dan personal dengan kualitas premium dan harga transparan.</p>

                        <div className="decoration-features">
                            <div className="feature-item">
                                <span className="feature-icon"><Sparkles size={20} /></span>
                                <span>Kualitas Cetak Premium</span>
                            </div>
                            <div className="feature-item">
                                <span className="feature-icon"><Banknote size={20} /></span>
                                <span>Harga Transparan</span>
                            </div>
                            <div className="feature-item">
                                <span className="feature-icon"><Truck size={20} /></span>
                                <span>Pengiriman Cepat</span>
                            </div>
                            <div className="feature-item">
                                <span className="feature-icon"><Shield size={20} /></span>
                                <span>Garansi Kepuasan</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
