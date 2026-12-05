import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import RequireAuth from './RequireAuth';

const renderAt = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/login" element={<p>Halaman login</p>} />
                <Route path="/akun/pesanan" element={<RequireAuth><p>Riwayat</p></RequireAuth>} />
            </Routes>
        </MemoryRouter>
    );

describe('RequireAuth', () => {
    afterEach(() => localStorage.clear());

    it('tanpa token dialihkan ke /login', () => {
        renderAt('/akun/pesanan');
        expect(screen.getByText('Halaman login')).toBeInTheDocument();
        expect(screen.queryByText('Riwayat')).toBeNull();
    });

    it('dengan token menampilkan halaman', () => {
        localStorage.setItem('auth_token', 'abc');
        renderAt('/akun/pesanan');
        expect(screen.getByText('Riwayat')).toBeInTheDocument();
    });
});
