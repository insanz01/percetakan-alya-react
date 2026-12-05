import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { contactService } from '../../lib/contactService';
import { useUIStore } from '../../store';
import Contact from './Contact';

describe('halaman Kontak', () => {
    beforeEach(() => { vi.restoreAllMocks(); useUIStore.setState({ toasts: [] }); });

    async function isiDanKirim() {
        render(<MemoryRouter><Contact /></MemoryRouter>);
        await userEvent.type(screen.getByLabelText(/Nama Lengkap/), 'Penguji UAT');
        await userEvent.type(screen.getByLabelText(/Nomor Telepon/), '081200001111');
        await userEvent.type(screen.getByLabelText(/Email/), 'penguji@test.id');
        await userEvent.selectOptions(screen.getByLabelText(/Subjek/), 'inquiry');
        await userEvent.type(screen.getByLabelText(/Pesan/), 'Pesan uji coba dari UAT otomatis.');
        await userEvent.click(screen.getByRole('button', { name: 'Kirim Pesan' }));
    }

    it('menyimpan pesan ke backend (bukan membuka WhatsApp), toast sukses, form dikosongkan', async () => {
        const submit = vi.spyOn(contactService, 'submit').mockResolvedValue({ success: true, message: '', data: { id: 'm1' } });
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        await isiDanKirim();
        await waitFor(() => expect(submit).toHaveBeenCalledWith({
            name: 'Penguji UAT', phone: '081200001111', email: 'penguji@test.id', subject: 'Pertanyaan Umum', message: 'Pesan uji coba dari UAT otomatis.',
        }));
        expect(open).not.toHaveBeenCalled();
        expect(useUIStore.getState().toasts[0]).toMatchObject({ type: 'success', title: 'Pesan terkirim' });
        expect(screen.getByLabelText(/Email/)).toHaveValue('');
    });

    it('gagal: toast error berisi pesan dan form tidak dikosongkan', async () => {
        vi.spyOn(contactService, 'submit').mockRejectedValue(new Error('Server sibuk'));
        await isiDanKirim();
        await waitFor(() => expect(useUIStore.getState().toasts[0]).toMatchObject({ type: 'error', message: 'Server sibuk' }));
        expect(screen.getByLabelText(/Email/)).toHaveValue('penguji@test.id');
    });
});
