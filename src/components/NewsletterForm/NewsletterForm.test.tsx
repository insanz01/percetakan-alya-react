import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newsletterService } from '../../lib/newsletterService';
import { useUIStore } from '../../store';
import NewsletterForm from './NewsletterForm';

const kirim = async (email: string) => {
    await userEvent.type(screen.getByLabelText('Email untuk newsletter'), email);
    await userEvent.click(screen.getByRole('button', { name: 'Berlangganan' }));
};

describe('NewsletterForm', () => {
    beforeEach(() => { vi.restoreAllMocks(); useUIStore.setState({ toasts: [] }); });

    it('mengirim email, menampilkan pesan server, dan mengosongkan kolom', async () => {
        const spy = vi.spyOn(newsletterService, 'subscribe').mockResolvedValue({ success: true, message: 'Terima kasih! Berhasil.', data: null });
        render(<NewsletterForm />);
        await kirim('a@b.id');
        await waitFor(() => expect(spy).toHaveBeenCalledWith('a@b.id'));
        expect(useUIStore.getState().toasts[0]).toMatchObject({ type: 'success', message: 'Terima kasih! Berhasil.' });
        expect(screen.getByLabelText('Email untuk newsletter')).toHaveValue('');
    });

    it('gagal: toast error berisi pesan dan email tidak dihapus', async () => {
        vi.spyOn(newsletterService, 'subscribe').mockRejectedValue(new Error('Server sibuk'));
        render(<NewsletterForm />);
        await kirim('a@b.id');
        await waitFor(() => expect(useUIStore.getState().toasts[0]).toMatchObject({ type: 'error', message: 'Server sibuk' }));
        expect(screen.getByLabelText('Email untuk newsletter')).toHaveValue('a@b.id');
    });
});
