// Peran file: halaman kontak; form pesan diteruskan ke WhatsApp.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Phone,
    Mail,
    MapPin,
    Clock,
    MessageCircle,
    ChevronRight,
    CheckCircle
} from 'lucide-react';
import { useContent } from '../../hooks';
import './Contact.css';

/**
 * Halaman kontak (/kontak): info kontak, form pesan, peta, dan FAQ singkat.
 * Props: tidak ada.
 * State: formData (name, email, phone, subject, message), errors (pesan validasi per field).
 *   Data kontak & FAQ dari useContent (CMS).
 * Alur: form divalidasi -> pesan disusun jadi teks -> dibuka di WhatsApp (wa.me) di tab baru
 *   -> form dikosongkan. Tidak ada pengiriman ke backend; email hanya divalidasi, tidak ikut dikirim.
 * Dirender: breadcrumb, hero, kartu info, form + peta/alamat, 4 FAQ pertama.
 */
export default function Contact() {
    const { contact, faq } = useContent();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: '',
    });
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Daftar kartu info kontak (telepon, email, WhatsApp, jam) disusun dari data CMS
    const contactInfo = [
        {
            icon: <Phone size={24} />,
            title: 'Telepon',
            details: [contact.phone],
            action: `tel:${contact.phone.replace(/[^\d+]/g, '')}`,
            actionLabel: 'Hubungi Sekarang',
        },
        {
            icon: <Mail size={24} />,
            title: 'Email',
            details: [contact.email],
            action: `mailto:${contact.email}`,
            actionLabel: 'Kirim Email',
        },
        {
            icon: <MessageCircle size={24} />,
            title: 'WhatsApp',
            details: [contact.whatsapp, 'Respon cepat 24 jam'],
            action: `https://wa.me/${contact.whatsapp.replace(/[^\d]/g, '')}`,
            actionLabel: 'Chat WhatsApp',
        },
        {
            icon: <Clock size={24} />,
            title: 'Jam Operasional',
            details: [contact.hours],
        },
    ];

    // Show the first few managed FAQ entries on the contact page.
    const faqItems = faq.slice(0, 4);

    /** Validasi form: semua field wajib, email format valid, pesan minimal 20 karakter. */
    const validateForm = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (!formData.name.trim()) {
            newErrors.name = 'Nama wajib diisi';
        }

        if (!formData.email.trim()) {
            newErrors.email = 'Email wajib diisi';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = 'Format email tidak valid';
        }

        if (!formData.phone.trim()) {
            newErrors.phone = 'Nomor telepon wajib diisi';
        }

        if (!formData.subject.trim()) {
            newErrors.subject = 'Subjek wajib diisi';
        }

        if (!formData.message.trim()) {
            newErrors.message = 'Pesan wajib diisi';
        } else if (formData.message.trim().length < 20) {
            newErrors.message = 'Pesan minimal 20 karakter';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // Peta kode subjek (value <select>) -> label bahasa Indonesia untuk teks WhatsApp
    const subjectLabels: Record<string, string> = {
        inquiry: 'Pertanyaan Umum',
        order: 'Pertanyaan Pesanan',
        complaint: 'Komplain',
        partnership: 'Kerja Sama',
        other: 'Lainnya',
    };

    /** Handler submit: validasi, susun teks, buka WhatsApp, reset form. */
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        // Susun isi pesan WhatsApp
        const text = [
            `Halo, saya ${formData.name} (${formData.phone}).`,
            `Subjek: ${subjectLabels[formData.subject] ?? formData.subject}`,
            '',
            formData.message,
        ].join('\n');

        // Buka wa.me dengan teks terenkode; nomor dibersihkan hanya digit
        const phone = contact.whatsapp.replace(/[^\d]/g, '');
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');

        setFormData({
            name: '',
            email: '',
            phone: '',
            subject: '',
            message: '',
        });
    };

    /** Handler input umum: isi field sesuai atribut name & hapus error field tersebut. */
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    return (
        <div className="contact-page">
            {/* Breadcrumb */}
            <div className="breadcrumb-section">
                <div className="container">
                    <nav className="breadcrumb">
                        <Link to="/">Beranda</Link>
                        <ChevronRight size={14} />
                        <span>Hubungi Kami</span>
                    </nav>
                </div>
            </div>

            {/* Hero Section */}
            <section className="contact-hero">
                <div className="container">
                    <div className="contact-hero-content">
                        <h1>Hubungi Kami</h1>
                        <p>
                            Punya pertanyaan atau butuh bantuan? Tim kami siap membantu Anda
                            dengan solusi terbaik untuk kebutuhan percetakan Anda.
                        </p>
                    </div>
                </div>
                <div className="contact-hero-pattern" />
            </section>

            {/* Contact Info Cards */}
            <section className="contact-info-section">
                <div className="container">
                    <div className="contact-info-grid">
                        {contactInfo.map((info, index) => (
                            <div key={index} className="contact-info-card">
                                <div className="contact-info-icon">{info.icon}</div>
                                <h3>{info.title}</h3>
                                <div className="contact-info-details">
                                    {info.details.map((detail, i) => (
                                        <p key={i}>{detail}</p>
                                    ))}
                                </div>
                                {info.action && info.actionLabel && (
                                    <a href={info.action} className="contact-info-action" target="_blank" rel="noopener noreferrer">
                                        {info.actionLabel}
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Form pesan (kiri) dan peta + alamat (kanan) */}
            <section className="contact-main py-16">
                <div className="container">
                    <div className="contact-grid">
                        {/* Contact Form */}
                        <div className="contact-form-section">
                            <h2>Kirim Pesan</h2>
                            <p>Isi formulir di bawah ini dan kami akan merespons dalam 24 jam kerja.</p>

                            <form onSubmit={handleSubmit} className="contact-form">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label className="label" htmlFor="name">Nama Lengkap *</label>
                                        <input
                                            type="text"
                                            id="name"
                                            name="name"
                                            className={`input ${errors.name ? 'input-error' : ''}`}
                                            placeholder="Masukkan nama lengkap"
                                            value={formData.name}
                                            onChange={handleChange}
                                        />
                                        {errors.name && <span className="error-message">{errors.name}</span>}
                                    </div>
                                    <div className="form-group">
                                        <label className="label" htmlFor="phone">Nomor Telepon *</label>
                                        <input
                                            type="tel"
                                            id="phone"
                                            name="phone"
                                            className={`input ${errors.phone ? 'input-error' : ''}`}
                                            placeholder="08xx-xxxx-xxxx"
                                            value={formData.phone}
                                            onChange={handleChange}
                                        />
                                        {errors.phone && <span className="error-message">{errors.phone}</span>}
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label className="label" htmlFor="email">Email *</label>
                                    <input
                                        type="email"
                                        id="email"
                                        name="email"
                                        className={`input ${errors.email ? 'input-error' : ''}`}
                                        placeholder="nama@email.com"
                                        value={formData.email}
                                        onChange={handleChange}
                                    />
                                    {errors.email && <span className="error-message">{errors.email}</span>}
                                </div>

                                <div className="form-group">
                                    <label className="label" htmlFor="subject">Subjek *</label>
                                    <select
                                        id="subject"
                                        name="subject"
                                        className={`input ${errors.subject ? 'input-error' : ''}`}
                                        value={formData.subject}
                                        onChange={handleChange}
                                    >
                                        <option value="">Pilih subjek</option>
                                        <option value="inquiry">Pertanyaan Umum</option>
                                        <option value="order">Pertanyaan Pesanan</option>
                                        <option value="complaint">Komplain</option>
                                        <option value="partnership">Kerja Sama</option>
                                        <option value="other">Lainnya</option>
                                    </select>
                                    {errors.subject && <span className="error-message">{errors.subject}</span>}
                                </div>

                                <div className="form-group">
                                    <label className="label" htmlFor="message">Pesan *</label>
                                    <textarea
                                        id="message"
                                        name="message"
                                        className={`input textarea ${errors.message ? 'input-error' : ''}`}
                                        rows={5}
                                        placeholder="Tulis pesan Anda di sini..."
                                        value={formData.message}
                                        onChange={handleChange}
                                    />
                                    {errors.message && <span className="error-message">{errors.message}</span>}
                                </div>

                                <button type="submit" className="btn btn-primary btn-lg">
                                    <MessageCircle size={20} />
                                    Kirim via WhatsApp
                                </button>
                            </form>
                        </div>

                        {/* Peta tampil hanya jika URL embed (contact.maps) tersedia */}
                        <div className="contact-map-section">
                            {contact.maps && (
                                <div className="map-container">
                                    <iframe
                                        src={contact.maps}
                                        width="100%"
                                        height="300"
                                        style={{ border: 0, borderRadius: 'var(--radius-xl)' }}
                                        allowFullScreen
                                        loading="lazy"
                                        referrerPolicy="no-referrer-when-downgrade"
                                        title="Lokasi Semanggi Print"
                                    />
                                </div>
                            )}

                            <div className="address-card">
                                <div className="address-icon">
                                    <MapPin size={24} />
                                </div>
                                <div className="address-content">
                                    <h3>{contact.addressTitle}</h3>
                                    {contact.addressLines.map((line, i) => (
                                        <p key={i}>{line}</p>
                                    ))}
                                    {contact.mapsLink && (
                                        <a
                                            href={contact.mapsLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn btn-outline btn-sm"
                                        >
                                            <MapPin size={16} />
                                            Lihat di Google Maps
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ Section */}
            <section className="faq-section py-16">
                <div className="container">
                    <div className="section-header text-center">
                        <span className="section-badge">FAQ</span>
                        <h2>Pertanyaan yang Sering Diajukan</h2>
                        <p>Temukan jawaban untuk pertanyaan umum di sini</p>
                    </div>

                    <div className="faq-grid">
                        {faqItems.map((item, index) => (
                            <div key={index} className="faq-card">
                                <div className="faq-icon">
                                    <CheckCircle size={20} />
                                </div>
                                <div className="faq-content">
                                    <h4>{item.question}</h4>
                                    <p>{item.answer}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="faq-more">
                        <p>Tidak menemukan jawaban yang Anda cari?</p>
                        {/* Catatan: nomor WhatsApp di sini di-hardcode, tidak dari CMS */}
                        <a
                            href="https://wa.me/6281311152071?text=Halo, saya ingin bertanya tentang layanan Semanggi Print"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-accent"
                        >
                            <MessageCircle size={20} />
                            Chat dengan Kami
                        </a>
                    </div>
                </div>
            </section>
        </div>
    );
}
