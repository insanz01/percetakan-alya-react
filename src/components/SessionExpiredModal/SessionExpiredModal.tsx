// Peran file: modal pengingat sesi habis, mengarahkan pengguna login ulang.
import { LogIn, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useUIStore } from '../../store';
import './SessionExpiredModal.css';

/**
 * Modal "Sesi Anda Telah Berakhir". Muncul saat API membalas 401 (lihat App.tsx).
 * Props: tidak ada. State: isLoginModalOpen & setLoginModalOpen dari useUIStore.
 * Alur: jika tertutup -> null. Tombol "Login Sekarang" menutup modal lalu
 * navigasi ke /admin/login (jika sedang di area admin) atau /login.
 * Dirender: overlay + kotak modal (klik overlay = tutup, klik isi tidak menutup).
 */
export default function SessionExpiredModal() {
    const isOpen = useUIStore((state) => state.isLoginModalOpen);
    const close = useUIStore((state) => state.setLoginModalOpen);
    const navigate = useNavigate();
    const location = useLocation();

    if (!isOpen) return null;

    // Tentukan halaman login sesuai area: admin atau pelanggan
    const loginPath = location.pathname.startsWith('/admin') ? '/admin/login' : '/login';

    const handleLogin = () => {
        close(false);
        navigate(loginPath);
    };

    return (
        <div className="session-modal-overlay" onClick={() => close(false)}>
            {/* stopPropagation: klik di dalam kotak tidak ikut menutup overlay */}
            <div className="session-modal-content" onClick={(e) => e.stopPropagation()}>
                <button className="session-modal-close" onClick={() => close(false)}>
                    <X size={20} />
                </button>
                <div className="session-modal-icon">
                    <LogIn size={28} />
                </div>
                <h2>Sesi Anda Telah Berakhir</h2>
                <p>Silakan login kembali untuk melanjutkan.</p>
                <button className="btn btn-primary session-modal-btn" onClick={handleLogin}>
                    Login Sekarang
                </button>
            </div>
        </div>
    );
}
