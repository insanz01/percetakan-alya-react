import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { contactService } from './contactService';

describe('contactService.submit', () => {
    afterEach(() => vi.restoreAllMocks());

    it('mengirim dengan nama field backend (bahasa Indonesia)', async () => {
        const post = vi.spyOn(api, 'post').mockResolvedValue({ success: true });
        await contactService.submit({ name: 'A', email: 'a@b.id', phone: '08', subject: 'S', message: 'M' });
        expect(post).toHaveBeenCalledWith('/contact', { nama: 'A', email: 'a@b.id', telepon: '08', subjek: 'S', pesan: 'M' });
    });
});
