/**
 * AdminLogin.tsx
 * Halaman login admin. Mengirim email & password ke API (authService.adminLogin),
 * menyimpan data sesi ke localStorage, lalu mengarahkan ke dashboard /admin.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { authService, ApiError } from '../../../lib';
import './AdminLogin.css';

/**
 * Komponen form login admin.
 * Props: tidak ada.
 * State: email, password, showPassword (tampil/sembunyi), isLoading, error (pesan galat).
 * Alur: submit -> panggil API login -> sukses: simpan localStorage + navigate; gagal: tampilkan error.
 */
export default function AdminLogin() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    // Handler submit form: cegah reload, panggil API, tangani sukses/gagal
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            // Panggilan API login admin
            const response = await authService.adminLogin({ email, password });

            if (response.success) {
                // Simpan penanda login & data admin (dibaca AdminLayout untuk route guard dan profil)
                localStorage.setItem('adminLoggedIn', 'true');
                localStorage.setItem('adminUser', JSON.stringify(response.data.user));
                navigate('/admin');
            } else {
                setError(response.message || 'Login gagal');
            }
        } catch (err) {
            if (err instanceof ApiError) {
                setError(err.message);
            } else {
                // Bukan error API (mis. backend mati): fallback login dummy untuk development saja.
                // Catatan: kredensial ditulis langsung di kode; tidak aman untuk produksi.
                if (email === 'rudygrafika@gmail.com' && password === 'admin123') {
                    localStorage.setItem('adminLoggedIn', 'true');
                    navigate('/admin');
                } else {
                    setError('Email atau password salah');
                }
            }
        } finally {
            // Selalu matikan status loading, berhasil maupun gagal
            setIsLoading(false);
        }
    };

    return (
        <div className="admin-login-page admin-scope">
            <div className="admin-login-container">
                <div className="admin-login-card">
                    {/* Header */}
                    <div className="admin-login-header">
                        <div className="admin-login-icon">
                            <Shield size={32} />
                        </div>
                        <h1>Admin Panel</h1>
                        <p>Masuk untuk mengelola Semanggi Print</p>
                    </div>

                    {/* Info kredensial demo (untuk pengembangan/demo skripsi) */}
                    <div className="demo-credentials">
                        <p><strong>Demo Login:</strong></p>
                        <p>Email: rudygrafika@gmail.com</p>
                        <p>Password: admin123</p>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="login-error">
                            {error}
                        </div>
                    )}

                    {/* Form login: input email, password (bisa ditampilkan), tombol kirim */}
                    <form onSubmit={handleSubmit} className="admin-login-form">
                        <div className="form-group">
                            <label className="label" htmlFor="email">Email</label>
                            <div className="input-wrapper">
                                <Mail size={18} className="input-icon" />
                                <input
                                    type="email"
                                    id="email"
                                    className="input input-with-icon"
                                    placeholder="rudygrafika@gmail.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="label" htmlFor="password">Password</label>
                            <div className="input-wrapper">
                                <Lock size={18} className="input-icon" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    className="input input-with-icon"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword(!showPassword)}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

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
                                'Masuk ke Admin'
                            )}
                        </button>
                    </form>

                    {/* Footer */}
                    <div className="admin-login-footer">
                        <a href="/">← Kembali ke Website</a>
                    </div>
                </div>
            </div>
        </div>
    );
}
