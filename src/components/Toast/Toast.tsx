// Peran file: komponen notifikasi pop-up global (dipasang sekali di App.tsx).
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { useUIStore } from '../../store';
import './Toast.css';

/**
 * Menampilkan daftar notifikasi (toast) global.
 * Props: tidak ada. State: toasts (array) dan removeToast dari useUIStore (Zustand).
 * Alur: jika tidak ada toast, tidak render apa pun; jika ada, tiap toast ditampilkan
 * dengan ikon sesuai type dan tombol tutup. Toast ditambah dari halaman lain lewat store.
 * Dirender: div.toast-container berisi kartu toast (judul, pesan opsional, tombol tutup).
 */
export default function Toast() {
    const { toasts, removeToast } = useUIStore();

    if (toasts.length === 0) return null;

    // Pilih ikon berdasarkan jenis toast (success/error/warning, selain itu info)
    const getIcon = (type: string) => {
        switch (type) {
            case 'success':
                return <CheckCircle size={20} />;
            case 'error':
                return <AlertCircle size={20} />;
            case 'warning':
                return <AlertTriangle size={20} />;
            default:
                return <Info size={20} />;
        }
    };

    return (
        <div className="toast-container">
            {toasts.map((toast) => (
                <div key={toast.id} className={`toast toast-${toast.type}`}>
                    <div className="toast-icon">
                        {getIcon(toast.type)}
                    </div>
                    <div className="toast-content">
                        <p className="toast-title">{toast.title}</p>
                        {toast.message && <p className="toast-message">{toast.message}</p>}
                    </div>
                    {/* Tombol tutup manual */}
                    <button
                        className="toast-close"
                        onClick={() => removeToast(toast.id)}
                        aria-label="Tutup"
                    >
                        <X size={16} />
                    </button>
                </div>
            ))}
        </div>
    );
}
