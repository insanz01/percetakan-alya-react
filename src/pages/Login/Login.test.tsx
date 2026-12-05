import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Login from './Login';
import { useAuthStore, useUIStore } from '../../store';
import type { User } from '../../types';

const loginMock = vi.fn();
const addToast = vi.fn();

function Lokasi() {
    return <div data-testid="lokasi">{useLocation().pathname}</div>;
}
function tampil(state?: object) {
    return render(
        <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="*" element={<Lokasi />} />
            </Routes>
        </MemoryRouter>
    );
}
const isi = async (email: string, password: string) => {
    if (email) await userEvent.type(screen.getByLabelText('Email'), email);
    if (password) await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.click(screen.getByRole('button', { name: /^Masuk/ }));
};

beforeEach(() => {
    loginMock.mockReset();
    addToast.mockReset();
    useAuthStore.setState({ login: loginMock, isLoading: false, user: null, isAuthenticated: false });
    useUIStore.setState({ addToast });
});

describe('halaman Login', () => {
    it('validasi: email & password kosong menampilkan pesan dan tidak memanggil login', async () => {
        tampil();
        await isi('', '');
        expect(screen.getByText('Email wajib diisi')).toBeInTheDocument();
        expect(screen.getByText('Password wajib diisi')).toBeInTheDocument();
        expect(loginMock).not.toHaveBeenCalled();
    });

    it('validasi: password kurang dari 6 karakter', async () => {
        tampil();
        await isi('a@b.co', '12345');
        expect(screen.getByText('Password minimal 6 karakter')).toBeInTheDocument();
        expect(loginMock).not.toHaveBeenCalled();
    });

    // input type=email: validasi bawaan browser/jsdom memblokir teks tanpa "@", jadi pakai "a@b"
    // (valid bagi HTML, tetapi ditolak regex aplikasi karena tanpa titik di domain).
    it('validasi: format email salah (domain tanpa titik)', async () => {
        tampil();
        await isi('a@b', 'rahasia1');
        expect(screen.getByText('Format email tidak valid')).toBeInTheDocument();
        expect(loginMock).not.toHaveBeenCalled();
    });

    it('pesan error hilang saat pengguna mengetik ulang', async () => {
        tampil();
        await isi('', '');
        await userEvent.type(screen.getByLabelText('Email'), 'a');
        expect(screen.queryByText('Email wajib diisi')).not.toBeInTheDocument();
        expect(screen.getByText('Password wajib diisi')).toBeInTheDocument();
    });

    it('tombol mata mengganti tipe input password', async () => {
        tampil();
        const input = screen.getByLabelText('Password');
        expect(input).toHaveAttribute('type', 'password');
        await userEvent.click(screen.getByRole('button', { name: 'Tampilkan password' }));
        expect(input).toHaveAttribute('type', 'text');
        await userEvent.click(screen.getByRole('button', { name: 'Sembunyikan password' }));
        expect(input).toHaveAttribute('type', 'password');
    });

    it('pelanggan: login sukses -> toast sukses dan ke beranda', async () => {
        loginMock.mockImplementation(async () => {
            useAuthStore.setState({ user: { id: 'u', peran: 'pelanggan' } as unknown as User });
            return true;
        });
        tampil();
        await isi('budi@x.com', 'rahasia1');
        expect(loginMock).toHaveBeenCalledWith('budi@x.com', 'rahasia1');
        await waitFor(() => expect(screen.getByTestId('lokasi')).toHaveTextContent('/'));
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'success', title: 'Login berhasil' }));
        expect(localStorage.getItem('adminLoggedIn')).toBeNull();
    });

    it.each(['admin', 'super_admin'])('peran %s: ditolak di login toko (sesi dibatalkan, tidak ke /admin)', async (peran) => {
        const logout = vi.fn().mockResolvedValue(undefined);
        loginMock.mockImplementation(async () => { useAuthStore.setState({ user: { id: 'a', peran } as unknown as User, logout }); return true; });
        tampil();
        await isi('adm@x.com', 'rahasia1');
        await waitFor(() => expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', message: 'Akun staf masuk melalui aplikasi admin.' })));
        expect(logout).toHaveBeenCalled();
        expect(screen.queryByTestId('lokasi')).toBeNull(); // tetap di halaman login (tidak dialihkan ke mana pun)
        expect(localStorage.getItem('adminLoggedIn')).toBeNull();
    });

    it('login ditolak backend: pesan dari server ditampilkan', async () => {
        loginMock.mockImplementation(async () => { useAuthStore.setState({ error: 'Akun staf tidak dapat masuk dari toko. Gunakan aplikasi admin.' }); return false; });
        tampil();
        await isi('adm@x.com', 'rahasia1');
        await waitFor(() => expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', message: 'Akun staf tidak dapat masuk dari toko. Gunakan aplikasi admin.' })));
    });

    it('login gagal -> toast error dan tetap di halaman login', async () => {
        loginMock.mockResolvedValue(false);
        tampil();
        await isi('budi@x.com', 'salahpw');
        await waitFor(() => expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', title: 'Login gagal' })));
        expect(screen.getByRole('heading', { name: 'Masuk ke Akun' })).toBeInTheDocument();
    });

    it('dialihkan dari halaman terlindungi: setelah login kembali ke halaman asal (/checkout)', async () => {
        loginMock.mockResolvedValue(true);
        tampil({ from: '/checkout' });
        await isi('a@b.co', 'rahasia1');
        expect(await screen.findByTestId('lokasi')).toHaveTextContent('/checkout');
    });

    it('state.from yang bukan path internal diabaikan (ke beranda)', async () => {
        loginMock.mockResolvedValue(true);
        tampil({ from: '//evil.example' });
        await isi('a@b.co', 'rahasia1');
        expect(await screen.findByTestId('lokasi')).toHaveTextContent('/');
        expect(screen.getByTestId('lokasi').textContent).toBe('/');
    });
});
