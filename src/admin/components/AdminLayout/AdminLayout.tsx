/**
 * AdminLayout.tsx
 * Kerangka (layout) seluruh halaman admin: sidebar menu, header (notifikasi & profil),
 * dan area konten. Halaman anak (Dashboard, Produk, dll) ditampilkan lewat <Outlet />.
 * Juga berfungsi sebagai "route guard": admin yang belum login dialihkan ke /admin/login.
 */
import { useState, useMemo, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import {
    LayoutDashboard,
    Package,
    Grid3X3,
    ShoppingCart,
    Users,
    Tag,
    Settings,
    LogOut,
    Menu,
    X,
    ChevronDown,
    Bell,
    CreditCard,
    BarChart3,
    Printer,
    UserCircle,
    FileText
} from 'lucide-react';
import { authService } from '../../../lib/authService';
import './AdminLayout.css';
import '../../styles/admin-shared.css';




// Data admin cadangan bila localStorage kosong / rusak
const defaultAdminUser = {
    nama: 'Admin Semanggi Print',
    email: 'rudygrafika@gmail.com',
    role: 'Super Admin',
};

// Daftar menu sidebar. `exact` = aktif hanya jika path persis sama;
// `superAdmin` = menu hanya tampil untuk peran Super Admin.
const menuItems = [
    { path: '/admin', icon: <LayoutDashboard size={20} />, label: 'Dashboard', exact: true },
    { path: '/admin/products', icon: <Package size={20} />, label: 'Produk' },
    { path: '/admin/categories', icon: <Grid3X3 size={20} />, label: 'Kategori' },
    { path: '/admin/orders', icon: <ShoppingCart size={20} />, label: 'Pesanan' },
    { path: '/admin/customers', icon: <Users size={20} />, label: 'Pelanggan' },
    { path: '/admin/promos', icon: <Tag size={20} />, label: 'Promo' },
    { path: '/admin/content', icon: <FileText size={20} />, label: 'Konten', superAdmin: true },
    { path: '/admin/settings', icon: <Settings size={20} />, label: 'Pengaturan' },
];

/**
 * Komponen layout admin.
 * Props: tidak ada (anak halaman dirender via <Outlet />).
 * State: isSidebarOpen (sidebar mobile), isProfileOpen & isNotificationOpen (dropdown),
 *        notifications (data contoh/dummy, belum dari API).
 * Alur: ambil data admin dari localStorage -> filter menu sesuai peran -> cek login
 *       -> render sidebar + header + <Outlet />.
 */
export default function AdminLayout() {
    const location = useLocation();
    const navigate = useNavigate();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);

    // Data notifikasi contoh (statis, belum terhubung ke backend)
    const [notifications, setNotifications] = useState([
        {
            id: '1',
            title: 'Pesanan Baru',
            message: 'Pesanan #ORD-001 telah diterima',
            time: '5 menit yang lalu',
            read: false,
            type: 'order'
        },
        {
            id: '2',
            title: 'Pembayaran Dikonfirmasi',
            message: 'Pembayaran untuk pesanan #ORD-002 telah dikonfirmasi',
            time: '1 jam yang lalu',
            read: false,
            type: 'payment'
        },
        {
            id: '3',
            title: 'Produk Stok Rendah',
            message: 'Brosur A5 Premium memiliki stok rendah',
            time: '3 jam yang lalu',
            read: false,
            type: 'stock'
        }
    ]);

    // Jumlah notifikasi belum dibaca -> tampil di badge lonceng
    const unreadCount = notifications.filter(n => !n.read).length;

    // Tandai satu notifikasi sebagai dibaca (berdasarkan id)
    const markAsRead = (id: string) => {
        setNotifications(prev =>
            prev.map(notif =>
                notif.id === id ? { ...notif, read: true } : notif
            )
        );
    };

    // Tandai semua notifikasi sebagai dibaca
    const markAllAsRead = () => {
        setNotifications(prev =>
            prev.map(notif => ({ ...notif, read: true }))
        );
    };

    // Ambil data admin dari localStorage (disimpan saat login); useMemo agar hanya dibaca sekali.
    // Jika gagal/tidak ada, pakai data default.
    const adminUser = useMemo(() => {
        try {
            const stored = localStorage.getItem('adminUser');
            if (stored) {
                const user = JSON.parse(stored);
                return {
                    nama: user.nama || defaultAdminUser.nama,
                    email: user.email || defaultAdminUser.email,
                    role: user.role || (user.peran === 'super_admin' ? 'Super Admin' : 'Admin'),
                };
            }
        } catch {
            // ignore parse error
        }
        return defaultAdminUser;
    }, []);

    // Filter menu: item bertanda superAdmin hanya untuk Super Admin
    const isSuperAdmin = authService.isSuperAdmin();
    const visibleMenu = menuItems.filter(item => !item.superAdmin || isSuperAdmin);

    // Penentu menu aktif: exact -> path harus sama; selain itu cukup diawali path menu
    const isActive = (path: string, exact?: boolean) => {
        if (exact) {
            return location.pathname === path;
        }
        return location.pathname.startsWith(path);
    };

    // Logout: hapus sesi admin lalu kembali ke halaman login
    const handleLogout = () => {
        authService.adminLogout();
        navigate('/admin/login');
    };

    // useEffect: pasang listener klik global untuk menutup dropdown notifikasi/profil
    // saat klik di luarnya; listener dilepas saat cleanup agar tidak bocor.
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;

            // Close notification dropdown if clicked outside
            if (isNotificationOpen && !target.closest('.notification-dropdown')) {
                setIsNotificationOpen(false);
            }

            // Close profile dropdown if clicked outside
            if (isProfileOpen && !target.closest('.profile-dropdown')) {
                setIsProfileOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isNotificationOpen, isProfileOpen]);


    // Route guard: hanya admin yang sudah login boleh melihat panel (hook di atas tetap dipanggil dulu)
    if (!authService.isAdminLoggedIn()) {
        return <Navigate to="/admin/login" replace />;
    }

    return (
        <div className="admin-layout admin-scope">
            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="sidebar-overlay"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar: logo, daftar menu (sesuai peran), tombol lihat website & keluar */}
            <aside className={`admin-sidebar ${isSidebarOpen ? 'open' : ''}`}>
                <div className="sidebar-header">
                    <Link to="/admin" className="admin-logo">
                        <Printer className="logo-icon" size={22} />
                        <span className="logo-text">
                            Semanggi<span className="logo-accent">Print</span>
                        </span>
                    </Link>
                    <button
                        className="sidebar-close-btn"
                        onClick={() => setIsSidebarOpen(false)}
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="sidebar-badge">Admin Panel</div>

                <nav className="sidebar-nav">
                    {visibleMenu.map((item) => (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`sidebar-link ${isActive(item.path, item.exact) ? 'active' : ''}`}
                            onClick={() => setIsSidebarOpen(false)}
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </Link>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <Link to="/" className="sidebar-link" target="_blank">
                        <span>🌐</span>
                        <span>Lihat Website</span>
                    </Link>
                    <button className="sidebar-link logout-btn" onClick={handleLogout}>
                        <LogOut size={20} />
                        <span>Keluar</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <div className="admin-main">
                {/* Header atas: judul halaman, lonceng notifikasi, dropdown profil */}
                <header className="admin-header">
                    <div className="header-left">
                        <button
                            className="mobile-menu-btn"
                            onClick={() => setIsSidebarOpen(true)}
                        >
                            <Menu size={24} />
                        </button>
                        <h1 className="page-title">
                            {visibleMenu.find(m => isActive(m.path, m.exact))?.label || 'Admin'}
                        </h1>
                    </div>

                    <div className="header-right">
                        <div className="notification-dropdown">
                            <button
                                className="header-action-btn notification-btn"
                                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                            >
                                <Bell size={20} />
                                {unreadCount > 0 && (
                                    <span className="notification-badge">{unreadCount}</span>
                                )}
                            </button>

                            {isNotificationOpen && (
                                <div className="notification-menu">
                                    <div className="notification-menu-header">
                                        <h3>Notifikasi</h3>
                                        {unreadCount > 0 && (
                                            <button
                                                className="mark-all-read-btn"
                                                onClick={markAllAsRead}
                                            >
                                                Tandai Semua Dibaca
                                            </button>
                                        )}
                                    </div>

                                    <div className="notification-list">
                                        {notifications.length === 0 ? (
                                            <div className="notification-empty">
                                                <Bell size={32} />
                                                <p>Tidak ada notifikasi</p>
                                            </div>
                                        ) : (
                                            notifications.map((notif) => (
                                                <div
                                                    key={notif.id}
                                                    className={`notification-item ${notif.read ? 'read' : 'unread'}`}
                                                    onClick={() => markAsRead(notif.id)}
                                                >
                                                    <div className={`notification-icon-wrapper ${notif.type}`}>
                                                        {notif.type === 'order' && <Package size={20} />}
                                                        {notif.type === 'payment' && <CreditCard size={20} />}
                                                        {notif.type === 'stock' && <BarChart3 size={20} />}
                                                    </div>
                                                    <div className="notification-content">
                                                        <div className="notification-header-row">
                                                            <h4>{notif.title}</h4>
                                                            <span className="notification-time">{notif.time}</span>
                                                        </div>
                                                        <p>{notif.message}</p>
                                                    </div>
                                                    {!notif.read && <div className="notification-dot"></div>}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="profile-dropdown">
                            <button
                                className="profile-btn"
                                onClick={() => setIsProfileOpen(!isProfileOpen)}
                            >
                                <span className="profile-avatar"><UserCircle size={28} /></span>
                                <div className="profile-info">
                                    <span className="profile-name">{adminUser.nama}</span>
                                    <span className="profile-role">{adminUser.role}</span>
                                </div>
                                <ChevronDown size={16} className={isProfileOpen ? 'rotate' : ''} />
                            </button>

                            {isProfileOpen && (
                                <div className="profile-menu">
                                    <div className="profile-menu-header">
                                        <span className="profile-avatar-lg"><UserCircle size={40} /></span>
                                        <div>
                                            <p className="profile-name">{adminUser.nama}</p>
                                            <p className="profile-email">{adminUser.email}</p>
                                        </div>
                                    </div>
                                    <div className="profile-menu-divider" />
                                    <Link to="/admin/settings" className="profile-menu-item">
                                        <Settings size={16} />
                                        Pengaturan
                                    </Link>
                                    <button className="profile-menu-item logout" onClick={handleLogout}>
                                        <LogOut size={16} />
                                        Keluar
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* Tempat halaman anak dirender sesuai route */}
                <main className="admin-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
