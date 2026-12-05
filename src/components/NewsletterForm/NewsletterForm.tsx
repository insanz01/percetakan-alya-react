import { useState, type FormEvent } from 'react';
import { newsletterService } from '../../lib/newsletterService';
import { useUIStore } from '../../store';

interface Props { className?: string; buttonClassName?: string }

/**
 * Formulir berlangganan newsletter (footer dan halaman Promo).
 * Alur: kirim email ke POST /newsletter/subscribe -> toast memakai pesan server
 * (termasuk "Email sudah terdaftar" saat daftar dua kali) -> kolom dikosongkan.
 */
export default function NewsletterForm({ className, buttonClassName = 'btn btn-accent' }: Props) {
    const [email, setEmail] = useState('');
    const [sending, setSending] = useState(false);
    const addToast = useUIStore((s) => s.addToast);

    async function submit(e: FormEvent) {
        e.preventDefault();
        setSending(true);
        try {
            const res = await newsletterService.subscribe(email.trim());
            addToast({ type: 'success', title: 'Berlangganan', message: res.message });
            setEmail('');
        } catch (error) {
            addToast({ type: 'error', title: 'Gagal berlangganan', message: error instanceof Error ? error.message : 'Terjadi kesalahan, silakan coba lagi' });
        } finally {
            setSending(false);
        }
    }

    return (
        <form onSubmit={submit} className={className}>
            <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Masukkan email Anda" aria-label="Email untuk newsletter" className="input"
            />
            <button type="submit" disabled={sending} className={buttonClassName}>{sending ? 'Mengirim...' : 'Berlangganan'}</button>
        </form>
    );
}
