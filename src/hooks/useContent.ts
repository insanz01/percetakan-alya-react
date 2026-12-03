import { useState, useEffect } from 'react';
import { settingService } from '../lib/settingService';
import { parseContent, contentDefaults, type SiteContent } from '../lib/content';

// Simple in-module cache so the public settings are fetched once per session,
// not on every page that reads content.
// cache: hasil konten yang sudah dimuat; inflight: request yang sedang berjalan
// (agar beberapa komponen yang memanggil bersamaan hanya memicu satu request).
let cache: SiteContent | null = null;
let inflight: Promise<SiteContent> | null = null;

/**
 * Memuat konten situs (dengan cache).
 * Endpoint: GET /settings/public (lewat settingService.getPublicSettings)
 * Alur: ada cache -> kembalikan; belum -> request sekali (inflight), parseContent,
 * jika gagal pakai contentDefaults; simpan ke cache.
 * Catatan: jika API gagal, default ikut tersimpan di cache sehingga tidak dicoba ulang
 * sampai halaman di-refresh.
 * @returns Promise<SiteContent>.
 */
async function loadContent(): Promise<SiteContent> {
    if (cache) return cache;
    if (!inflight) {
        inflight = settingService.getPublicSettings()
            .then(res => parseContent(res.success ? res.data : null))
            .catch(() => contentDefaults)
            .then(c => { cache = c; inflight = null; return c; });
    }
    return inflight;
}

/**
 * Read editable site content (hero, features, about, faq, contact, footer).
 * Starts from defaults so pages render instantly, then swaps in API data.
 * Hook React: state awal = cache atau default; useEffect memuat konten lalu mengisi state.
 * Flag `active` mencegah setState setelah komponen di-unmount (cleanup).
 * @returns SiteContent terbaru.
 */
export function useContent(): SiteContent {
    const [content, setContent] = useState<SiteContent>(cache ?? contentDefaults);

    useEffect(() => {
        let active = true;
        loadContent().then(c => { if (active) setContent(c); });
        return () => { active = false; };
    }, []);

    return content;
}
