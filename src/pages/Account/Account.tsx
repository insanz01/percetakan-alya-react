/**
 * Halaman Akun (layout) - /akun dan sub-rute /akun/*.
 * Peran: membungkus semua halaman akun dengan sidebar (kartu user + menu),
 * lalu menampilkan isi lewat <Outlet> (sub-rute) atau profil (rute /akun).
 * Hanya bisa diakses jika sudah login (ada token), jika tidak dialihkan ke /login.
 */
import { useState, useEffect } from 'react';
import { Link, useNavigate, Outlet, useLocation } from 'react-router-dom';
import {
    User,
    ShoppingBag,
    MapPin,
    Settings,
    LogOut,
    ChevronRight,
    Edit2,
    Loader2
} from 'lucide-react';
import { authService } from '../../lib/authService';
import { getToken } from '../../lib/api';
import { useAuthStore, useUIStore } from '../../store';
import './Account.css';

// Bentuk data user dari API profil (field opsional bisa kosong).
interface UserData {
    id: string;
    nama: string;
    email: string;
    telepon?: string;
    foto_profil?: string;
    peran?: string;
    created_at?: string;
}

/**
 * Komponen Account.
 * Props: tidak ada (data diambil sendiri dari API).
 * State: user (data profil), isLoading (status loading awal).
 * Alur: cek token -> fetch profil -> simpan ke state -> render sidebar + konten.
 * Dirender: spinner saat loading; sidebar + <Outlet> bila di sub-rute; sidebar + profil bila di /akun.
 */
export default function Account() {
    const navigate = useNavigate();
    const location = useLocation();
    const { addToast } = useUIStore();
    const [user, setUser] = useState<UserData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Dijalankan sekali saat mount: tanpa token -> ke login, jika ada -> ambil profil.
    useEffect(() => {
        const token = getToken();
        if (!token) {
            navigate('/login');
            return;
        }

        fetchUserData();
    }, []);

    /**
     * Mengambil profil user dari API (authService.getProfile) dan menyimpannya ke state.
     * Jika gagal: tampilkan toast error lalu arahkan ke /login. Loading selalu dimatikan di finally.
     * Juga dikirim ke sub-halaman lewat Outlet context sebagai refetchUser.
     */
    const fetchUserData = async () => {
        try {
            const response = await authService.getProfile();
            if (response.success) {
                setUser(response.data);
            }
        } catch (error) {
            addToast({
                type: 'error',
                title: 'Error',
                message: 'Gagal memuat data user',
            });
            navigate('/login');
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Handler tombol Keluar: panggil API logout, tampilkan toast, kembali ke beranda.
     * Jika API gagal tetap diarahkan ke beranda.
     */
    const handleLogout = async () => {
        try {
            await useAuthStore.getState().logout(); // membersihkan token SEKALIGUS status login di store
            addToast({
                type: 'success',
                title: 'Logged Out',
                message: 'Anda telah keluar dari akun',
            });
            navigate('/');
        } catch (error) {
            // Still logout locally
            navigate('/');
        }
    };

    // Daftar menu sidebar (path tujuan, label, ikon). exact=true: aktif hanya jika path persis sama.
    const menuItems = [
        { path: '/akun', label: 'Profil Saya', icon: User, exact: true },
        { path: '/akun/pesanan', label: 'Riwayat Pesanan', icon: ShoppingBag },
        { path: '/akun/alamat', label: 'Alamat Pengiriman', icon: MapPin },
        { path: '/akun/pengaturan', label: 'Pengaturan', icon: Settings },
    ];

    // Menentukan menu aktif: exact -> path harus sama persis, selain itu cukup diawali path menu.
    const isActive = (path: string, exact = false) => {
        if (exact) {
            return location.pathname === path;
        }
        return location.pathname.startsWith(path);
    };

    // Tampilan saat data user masih dimuat.
    if (isLoading) {
        return (
            <div className="account-page">
                <div className="container">
                    <div className="loading-container">
                        <Loader2 className="spinner" size={48} />
                        <p>Memuat data...</p>
                    </div>
                </div>
            </div>
        );
    }

    // Sub-rute (mis. /akun/pesanan): sidebar + konten anak lewat <Outlet>.
    // Catatan: blok sidebar ini sama dengan blok di bawah (duplikasi JSX).
    // If we're on a sub-route, render the Outlet
    if (location.pathname !== '/akun') {
        return (
            <div className="account-page">
                <div className="container">
                    <div className="account-layout">
                        {/* Sidebar: kartu user (avatar/inisial nama) dan navigasi menu */}
                        {/* Sidebar */}
                        <aside className="account-sidebar">
                            <div className="user-card">
                                <div className="user-avatar">
                                    {user?.foto_profil ? (
                                        <img src={user.foto_profil} alt={user.nama} />
                                    ) : (
                                        <span>{user?.nama?.charAt(0).toUpperCase()}</span>
                                    )}
                                </div>
                                <div className="user-info">
                                    <div className="user-name">{user?.nama}</div>
                                    <div className="user-email">{user?.email}</div>
                                </div>
                            </div>

                            <nav className="account-nav">
                                {/* Render menu dari array menuItems; kelas 'active' untuk menu yang sedang dibuka. */}
                                {menuItems.map(item => (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        className={`nav-item ${isActive(item.path, item.exact) ? 'active' : ''}`}
                                    >
                                        <item.icon size={20} />
                                        <span>{item.label}</span>
                                        <ChevronRight size={18} className="chevron" />
                                    </Link>
                                ))}
                                <button className="nav-item logout" onClick={handleLogout}>
                                    <LogOut size={20} />
                                    <span>Keluar</span>
                                </button>
                            </nav>
                        </aside>

                        {/* Main Content */}
                        <main className="account-main">
                            {/* Oper data user & fungsi refetch ke halaman anak (dibaca dengan useOutletContext). */}
                            <Outlet context={{ user, refetchUser: fetchUserData }} />
                        </main>
                    </div>
                </div>
            </div>
        );
    }

    // Rute /akun persis: tampilkan sidebar + kartu profil.
    // Profile page (default /akun)
    return (
        <div className="account-page">
            <div className="container">
                <div className="account-layout">
                    {/* Sidebar */}
                    <aside className="account-sidebar">
                        <div className="user-card">
                            <div className="user-avatar">
                                    {user?.foto_profil ? (
                                    <img src={user.foto_profil} alt={user.nama} />
                                ) : (
                                    <span>{user?.nama?.charAt(0).toUpperCase()}</span>
                                )}
                            </div>
                            <div className="user-info">
                                <div className="user-name">{user?.nama}</div>
                                <div className="user-email">{user?.email}</div>
                            </div>
                        </div>

                        <nav className="account-nav">
                            {menuItems.map(item => (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className={`nav-item ${isActive(item.path, item.exact) ? 'active' : ''}`}
                                >
                                    <item.icon size={20} />
                                    <span>{item.label}</span>
                                    <ChevronRight size={18} className="chevron" />
                                </Link>
                            ))}
                            <button className="nav-item logout" onClick={handleLogout}>
                                <LogOut size={20} />
                                <span>Keluar</span>
                            </button>
                        </nav>
                    </aside>

                    {/* Konten profil: nama, email, telepon, tanggal bergabung */}
                    {/* Main Content - Profile */}
                    <main className="account-main">
                        <div className="profile-section">
                            <div className="section-header">
                                <h1>Profil Saya</h1>
                                <Link to="/akun/edit" className="btn btn-outline btn-sm">
                                    <Edit2 size={16} />
                                    Edit Profil
                                </Link>
                            </div>

                            <div className="profile-card">
                                <div className="profile-avatar-large">
                                    {user?.foto_profil ? (
                                        <img src={user.foto_profil} alt={user.nama} />
                                    ) : (
                                        <span>{user?.nama?.charAt(0).toUpperCase()}</span>
                                    )}
                                </div>

                                <div className="profile-details">
                                    <div className="detail-group">
                                        <label>Nama Lengkap</label>
                                        <p>{user?.nama}</p>
                                    </div>
                                    <div className="detail-group">
                                        <label>Email</label>
                                        <p>{user?.email}</p>
                                    </div>
                                    <div className="detail-group">
                                        <label>Nomor Telepon</label>
                                        <p>{user?.telepon || '-'}</p>
                                    </div>
                                    <div className="detail-group">
                                        <label>Bergabung Sejak</label>
                                        <p>{user?.created_at ? new Date(user.created_at).toLocaleDateString('id-ID', {
                                            day: 'numeric',
                                            month: 'long',
                                            year: 'numeric'
                                        }) : '-'}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Akses cepat: tautan pintas ke pesanan, alamat, dan katalog */}
                        {/* Quick Actions */}
                        <div className="quick-actions">
                            <h2>Akses Cepat</h2>
                            <div className="actions-grid">
                                <Link to="/akun/pesanan" className="action-card">
                                    <ShoppingBag size={32} />
                                    <span>Lihat Pesanan</span>
                                </Link>
                                <Link to="/akun/alamat" className="action-card">
                                    <MapPin size={32} />
                                    <span>Kelola Alamat</span>
                                </Link>
                                <Link to="/kategori" className="action-card">
                                    <ShoppingBag size={32} />
                                    <span>Belanja</span>
                                </Link>
                            </div>
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
