import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from '../../lib/authService';
import { ApiError } from '../../lib/api';
import { useAuthStore, useUIStore } from '../../store';
import Register from './Register';

const user = { id: 'u1', nama: 'Siti', email: 'siti@test.id', peran: 'customer', aktif: true, addresses: [] };

function setup() {
    render(<MemoryRouter initialEntries={['/register']}><Routes>
        <Route path="/register" element={<Register />} /><Route path="/" element={<p>Beranda</p>} />
    </Routes></MemoryRouter>);
}
async function fill() {
    await userEvent.type(screen.getByPlaceholderText('Masukkan nama lengkap'), 'Siti');
    await userEvent.type(screen.getByPlaceholderText('nama@email.com'), 'siti@test.id');
    await userEvent.type(screen.getByPlaceholderText('Minimal 6 karakter'), 'rahasia123');
    await userEvent.type(screen.getByPlaceholderText('Ulangi password'), 'rahasia123');
    await userEvent.click(screen.getByRole('button', { name: /Daftar Sekarang/ }));
}

describe('Register', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        useAuthStore.setState({ user: null, isAuthenticated: false });
        useUIStore.setState({ toasts: [] });
    });

    it('sukses: status login di store terisi (header menampilkan akun) lalu ke beranda', async () => {
        vi.spyOn(authService, 'register').mockResolvedValue({ success: true, message: '', data: { user, token: 't' } } as never);
        setup();
        await fill();
        expect(await screen.findByText('Beranda')).toBeInTheDocument();
        expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, user: { email: 'siti@test.id' } });
    });

    it('email duplikat: pesan dari server tampil dan store tidak berubah', async () => {
        vi.spyOn(authService, 'register').mockRejectedValue(new ApiError('Email sudah terdaftar', 422));
        setup();
        await fill();
        await waitFor(() => expect(useUIStore.getState().toasts[0]).toMatchObject({ type: 'error', message: 'Email sudah terdaftar' }));
        expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });
});
