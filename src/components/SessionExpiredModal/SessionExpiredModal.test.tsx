import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import SessionExpiredModal from './SessionExpiredModal';
import { useUIStore } from '../../store';

function Lokasi() {
    return <div data-testid="lokasi">{useLocation().pathname}</div>;
}
function tampil(awal: string) {
    return render(
        <MemoryRouter initialEntries={[awal]}>
            <SessionExpiredModal />
            <Routes><Route path="*" element={<Lokasi />} /></Routes>
        </MemoryRouter>
    );
}

beforeEach(() => useUIStore.setState({ isLoginModalOpen: false }));

describe('SessionExpiredModal', () => {
    it('tersembunyi saat isLoginModalOpen=false', () => {
        tampil('/');
        expect(screen.queryByText('Sesi Anda Telah Berakhir')).not.toBeInTheDocument();
    });

    it('tampil saat dibuka dari store', () => {
        useUIStore.setState({ isLoginModalOpen: true });
        tampil('/');
        expect(screen.getByRole('heading', { name: 'Sesi Anda Telah Berakhir' })).toBeInTheDocument();
    });

    it('"Login Sekarang" menutup modal dan menuju /login di area pelanggan', async () => {
        useUIStore.setState({ isLoginModalOpen: true });
        tampil('/akun');
        await userEvent.click(screen.getByRole('button', { name: 'Login Sekarang' }));
        expect(useUIStore.getState().isLoginModalOpen).toBe(false);
        expect(screen.getByTestId('lokasi')).toHaveTextContent('/login');
    });

    it('di area /admin menuju /admin/login', async () => {
        useUIStore.setState({ isLoginModalOpen: true });
        tampil('/admin/produk');
        await userEvent.click(screen.getByRole('button', { name: 'Login Sekarang' }));
        expect(screen.getByTestId('lokasi')).toHaveTextContent('/admin/login');
    });

    it('klik overlay menutup, klik isi kotak tidak menutup', async () => {
        useUIStore.setState({ isLoginModalOpen: true });
        const { container } = tampil('/');
        await userEvent.click(screen.getByText('Silakan login kembali untuk melanjutkan.'));
        expect(useUIStore.getState().isLoginModalOpen).toBe(true);
        await userEvent.click(container.querySelector('.session-modal-overlay') as HTMLElement);
        expect(useUIStore.getState().isLoginModalOpen).toBe(false);
    });
});
