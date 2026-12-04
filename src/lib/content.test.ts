import { describe, it, expect } from 'vitest';
import { parseContent, contentDefaults, CONTENT_KEYS } from './content';

describe('parseContent', () => {
    it('null/undefined/kosong mengembalikan nilai bawaan', () => {
        expect(parseContent(null)).toEqual(contentDefaults);
        expect(parseContent(undefined)).toEqual(contentDefaults);
        expect(parseContent({})).toEqual(contentDefaults);
    });

    it('nilai dari backend menggantikan bawaan untuk kunci array', () => {
        const faq = [{ question: 'Q', answer: 'A', category: 'C' }];
        const hasil = parseContent({ [CONTENT_KEYS.faq]: faq });
        expect(hasil.faq).toEqual(faq);
        expect(hasil.features).toEqual(contentDefaults.features);
    });

    it('nilai null per kunci jatuh ke bawaan', () => {
        expect(parseContent({ [CONTENT_KEYS.features]: null }).features).toEqual(contentDefaults.features);
    });

    it('array kosong dari backend dihormati (bukan dianggap kosong -> bawaan)', () => {
        expect(parseContent({ [CONTENT_KEYS.hero_banners]: [] }).hero_banners).toEqual([]);
    });

    it('objek digabung dangkal: sub-field yang hilang tetap terisi bawaan', () => {
        const hasil = parseContent({ [CONTENT_KEYS.contact]: { phone: '0800', email: 'x@y.z' } });
        expect(hasil.contact.phone).toBe('0800');
        expect(hasil.contact.email).toBe('x@y.z');
        expect(hasil.contact.address).toBe(contentDefaults.contact.address);
        expect(hasil.contact.addressLines).toEqual(contentDefaults.contact.addressLines);
    });

    it('about & footer juga digabung dangkal', () => {
        const hasil = parseContent({
            [CONTENT_KEYS.about]: { title: 'Baru' },
            [CONTENT_KEYS.footer]: { instagram: 'ig' },
        });
        expect(hasil.about.title).toBe('Baru');
        expect(hasil.about.vision).toBe(contentDefaults.about.vision);
        expect(hasil.footer.instagram).toBe('ig');
        expect(hasil.footer.whatsapp).toBe(contentDefaults.footer.whatsapp);
    });

    it('tidak memutasi contentDefaults', () => {
        const salinan = structuredClone(contentDefaults);
        parseContent({ [CONTENT_KEYS.contact]: { phone: 'x' } });
        expect(contentDefaults).toEqual(salinan);
    });

    it('kunci pengaturan sesuai kontrak backend', () => {
        expect(CONTENT_KEYS.hero_banners).toBe('content_hero_banners');
        expect(CONTENT_KEYS.footer).toBe('content_footer');
    });
});
