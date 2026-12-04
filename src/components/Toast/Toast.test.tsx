import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import Toast from './Toast';
import { useUIStore } from '../../store';

beforeEach(() => useUIStore.setState({ toasts: [] }));

describe('Toast', () => {
    it('tidak merender apa pun saat tidak ada toast', () => {
        const { container } = render(<Toast />);
        expect(container).toBeEmptyDOMElement();
    });

    it('menampilkan judul dan pesan opsional', () => {
        useUIStore.setState({ toasts: [
            { id: '1', type: 'success', title: 'Berhasil', message: 'Tersimpan' },
            { id: '2', type: 'error', title: 'Gagal' },
        ] });
        render(<Toast />);
        expect(screen.getByText('Berhasil')).toBeInTheDocument();
        expect(screen.getByText('Tersimpan')).toBeInTheDocument();
        expect(screen.getByText('Gagal')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: 'Tutup' })).toHaveLength(2);
    });

    it('klik tombol tutup menghapus toast yang bersangkutan saja', async () => {
        useUIStore.setState({ toasts: [
            { id: '1', type: 'info', title: 'Satu' },
            { id: '2', type: 'info', title: 'Dua' },
        ] });
        render(<Toast />);
        await userEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]);
        expect(screen.queryByText('Satu')).not.toBeInTheDocument();
        expect(screen.getByText('Dua')).toBeInTheDocument();
        expect(useUIStore.getState().toasts.map((t) => t.id)).toEqual(['2']);
    });

    it('bereaksi saat toast ditambah dari store', () => {
        render(<Toast />);
        act(() => useUIStore.setState({ toasts: [{ id: '9', type: 'warning', title: 'Awas' }] }));
        expect(screen.getByText('Awas')).toBeInTheDocument();
    });
});
