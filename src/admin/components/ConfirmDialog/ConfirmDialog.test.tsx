import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmDialog from './ConfirmDialog';

const props = () => ({ open: true, title: 'Hapus produk?', message: 'Tidak bisa dibatalkan', onConfirm: vi.fn(), onCancel: vi.fn() });

describe('ConfirmDialog', () => {
    it('tidak merender saat open=false', () => {
        const { container } = render(<ConfirmDialog {...props()} open={false} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('menampilkan judul, pesan, dan label bawaan Hapus/Batal', () => {
        render(<ConfirmDialog {...props()} />);
        expect(screen.getByRole('heading', { name: 'Hapus produk?' })).toBeInTheDocument();
        expect(screen.getByText('Tidak bisa dibatalkan')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Hapus' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Batal' })).toBeInTheDocument();
    });

    it('label kustom dipakai', () => {
        render(<ConfirmDialog {...props()} confirmLabel="Ya, keluar" cancelLabel="Tidak" />);
        expect(screen.getByRole('button', { name: 'Ya, keluar' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Tidak' })).toBeInTheDocument();
    });

    it('tombol konfirmasi & batal memanggil callback masing-masing', async () => {
        const p = props();
        render(<ConfirmDialog {...p} />);
        await userEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        expect(p.onConfirm).toHaveBeenCalledTimes(1);
        expect(p.onCancel).not.toHaveBeenCalled();
        await userEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(p.onCancel).toHaveBeenCalledTimes(1);
    });

    it('klik overlay = batal, klik isi dialog tidak membatalkan', async () => {
        const p = props();
        const { container } = render(<ConfirmDialog {...p} />);
        await userEvent.click(screen.getByText('Tidak bisa dibatalkan'));
        expect(p.onCancel).not.toHaveBeenCalled();
        await userEvent.click(container.querySelector('.confirm-dialog-overlay') as HTMLElement);
        expect(p.onCancel).toHaveBeenCalledTimes(1);
    });

    it('isLoading menonaktifkan kedua tombol dan menampilkan "Memproses..."', async () => {
        const p = props();
        render(<ConfirmDialog {...p} isLoading />);
        expect(screen.getByRole('button', { name: 'Memproses...' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Batal' })).toBeDisabled();
        await userEvent.click(screen.getByRole('button', { name: 'Memproses...' }));
        expect(p.onConfirm).not.toHaveBeenCalled();
    });
});
