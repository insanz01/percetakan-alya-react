// Peran file: komponen reusable upload gambar (dipakai terutama di form admin produk/kategori/promo).
import { useState, useRef, useCallback } from 'react';
import { Upload, Link, X, Image as ImageIcon, Loader2, Check } from 'lucide-react';
import './ImageUploader.css';

/**
 * Props ImageUploader:
 * - value: URL gambar saat ini (string, atau array jika multiple)
 * - onChange: dipanggil dengan nilai baru (string / string[])
 * - onUpload: fungsi upload file -> mengembalikan URL hasil upload (tanpa ini upload file tidak jalan)
 * - multiple, maxImages: izinkan banyak gambar dan batas jumlahnya
 * - accept, maxSizeMB: tipe MIME yang diizinkan dan batas ukuran file
 * - placeholder, className, disabled: tampilan/kontrol
 */
export interface ImageUploaderProps {
    value?: string | string[];
    onChange: (value: string | string[]) => void;
    onUpload?: (file: File) => Promise<string>; // Returns uploaded URL
    multiple?: boolean;
    maxImages?: number;
    accept?: string;
    maxSizeMB?: number;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
}

/**
 * Komponen input gambar: upload file (klik / drag & drop) atau tempel URL.
 * State: mode (tab upload/url), urlInput, isUploading, error, isDragging; fileInputRef = input file tersembunyi.
 * Alur: validasi (tipe, ukuran, jumlah) -> onUpload(file) -> onChange(URL baru).
 * Dirender: preview gambar + tombol hapus, area upload/URL, pesan error, penghitung gambar.
 */
export default function ImageUploader({
    value,
    onChange,
    onUpload,
    multiple = false,
    maxImages = 5,
    accept = 'image/jpeg,image/png,image/gif,image/webp',
    maxSizeMB = 5,
    placeholder = 'Upload gambar atau masukkan URL',
    className = '',
    disabled = false,
}: ImageUploaderProps) {
    const [mode, setMode] = useState<'upload' | 'url'>('upload');
    const [urlInput, setUrlInput] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Seragamkan value menjadi array agar logika single/multiple sama; ini bukan state
    // Normalize value to array for internal use
    const images = Array.isArray(value) ? value : value ? [value] : [];

    /**
     * Handler pemilihan file (dari input atau drop): validasi tipe & ukuran,
     * cek batas jumlah, upload lewat onUpload, lalu panggil onChange.
     * Mode single hanya memproses file pertama.
     */
    const handleFileSelect = useCallback(async (files: FileList | null) => {
        if (!files || files.length === 0 || !onUpload) return;

        setError(null);
        const maxBytes = maxSizeMB * 1024 * 1024;

        for (let i = 0; i < files.length; i++) {
            const file = files[i];

            // Validasi form: tipe file harus cocok dengan accept
            // Validate file type
            if (!accept.split(',').some(type => file.type.match(type.trim()))) {
                setError(`Tipe file tidak didukung: ${file.name}`);
                continue;
            }

            // Validate file size
            if (file.size > maxBytes) {
                setError(`Ukuran file maksimal ${maxSizeMB} MB`);
                continue;
            }

            // Validasi: jumlah gambar tidak boleh melebihi maxImages
            // Check max images
            if (multiple && images.length >= maxImages) {
                setError(`Maksimal ${maxImages} gambar`);
                break;
            }

            try {
                setIsUploading(true);
                // Panggilan upload (API dari parent) -> URL gambar
                const uploadedUrl = await onUpload(file);

                if (multiple) {
                    onChange([...images, uploadedUrl]);
                } else {
                    onChange(uploadedUrl);
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Upload gagal');
            } finally {
                setIsUploading(false);
            }

            // If not multiple, only process first file
            if (!multiple) break;
        }

        // Reset file input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }, [onUpload, multiple, maxImages, maxSizeMB, accept, images, onChange]);

    /**
     * Handler tombol centang / Enter di mode URL: validasi format URL,
     * (hanya warning jika tidak tampak seperti gambar), lalu tambahkan ke value.
     */
    const handleUrlSubmit = useCallback(() => {
        if (!urlInput.trim()) return;

        setError(null);

        // Basic URL validation
        try {
            new URL(urlInput);
        } catch {
            setError('URL tidak valid');
            return;
        }

        // Check if it looks like an image URL
        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
        const lowerUrl = urlInput.toLowerCase();
        const hasImageExtension = imageExtensions.some(ext => lowerUrl.includes(ext));
        const hasImageParam = lowerUrl.includes('image') || lowerUrl.includes('unsplash') || lowerUrl.includes('pexels');

        if (!hasImageExtension && !hasImageParam) {
            // Show warning but still allow
            console.warn('URL may not be an image');
        }

        if (multiple) {
            if (images.length >= maxImages) {
                setError(`Maksimal ${maxImages} gambar`);
                return;
            }
            onChange([...images, urlInput.trim()]);
        } else {
            onChange(urlInput.trim());
        }

        setUrlInput('');
    }, [urlInput, multiple, maxImages, images, onChange]);

    /** Hapus gambar berdasarkan index (single: kosongkan value). */
    const handleRemoveImage = useCallback((index: number) => {
        if (multiple) {
            const newImages = images.filter((_, i) => i !== index);
            onChange(newImages);
        } else {
            onChange('');
        }
    }, [multiple, images, onChange]);

    /** Handler drag: tandai area sedang di-drag (visual highlight). */
    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setIsDragging(true);
    }, [disabled]);

    /** Handler drag keluar: matikan highlight. */
    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    }, []);

    /** Handler drop: ambil file yang dijatuhkan lalu proses seperti pilih file. */
    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        if (!disabled && e.dataTransfer.files.length > 0) {
            handleFileSelect(e.dataTransfer.files);
        }
    }, [disabled, handleFileSelect]);

    // Tampilkan area input hanya jika masih boleh menambah gambar
    const canAddMore = multiple ? images.length < maxImages : images.length === 0;

    return (
        <div className={`image-uploader ${className}`}>
            {/* Image Preview Grid */}
            {images.length > 0 && (
                <div className="image-uploader-preview">
                    {images.map((img, index) => (
                        <div key={index} className="image-uploader-item">
                            <img src={img} alt={`Image ${index + 1}`} />
                            <button
                                type="button"
                                className="image-uploader-remove"
                                onClick={() => handleRemoveImage(index)}
                                disabled={disabled}
                            >
                                <X size={14} />
                            </button>
                            {index === 0 && multiple && (
                                <span className="image-uploader-primary">Utama</span>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Upload Area */}
            {canAddMore && (
                <div className="image-uploader-input">
                    {/* Mode Toggle */}
                    <div className="image-uploader-tabs">
                        <button
                            type="button"
                            className={`image-uploader-tab ${mode === 'upload' ? 'active' : ''}`}
                            onClick={() => setMode('upload')}
                            disabled={disabled}
                        >
                            <Upload size={16} />
                            Upload File
                        </button>
                        <button
                            type="button"
                            className={`image-uploader-tab ${mode === 'url' ? 'active' : ''}`}
                            onClick={() => setMode('url')}
                            disabled={disabled}
                        >
                            <Link size={16} />
                            URL Gambar
                        </button>
                    </div>

                    {/* Upload Mode */}
                    {mode === 'upload' && (
                        <div
                            className={`image-uploader-dropzone ${isDragging ? 'dragging' : ''} ${disabled ? 'disabled' : ''}`}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => !disabled && fileInputRef.current?.click()}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept={accept}
                                multiple={multiple}
                                onChange={(e) => handleFileSelect(e.target.files)}
                                disabled={disabled || isUploading}
                                style={{ display: 'none' }}
                            />

                            {isUploading ? (
                                <div className="image-uploader-loading">
                                    <Loader2 size={32} className="animate-spin" />
                                    <span>Mengupload...</span>
                                </div>
                            ) : (
                                <div className="image-uploader-placeholder">
                                    <ImageIcon size={32} />
                                    <span>{placeholder}</span>
                                    <small>
                                        Drag & drop atau klik untuk memilih
                                        <br />
                                        Max {maxSizeMB}MB • {accept.split(',').map(t => t.split('/')[1]).join(', ')}
                                    </small>
                                </div>
                            )}
                        </div>
                    )}

                    {/* URL Mode */}
                    {mode === 'url' && (
                        <div className="image-uploader-url">
                            <div className="image-uploader-url-input">
                                <input
                                    type="url"
                                    value={urlInput}
                                    onChange={(e) => setUrlInput(e.target.value)}
                                    placeholder="https://example.com/image.jpg"
                                    disabled={disabled}
                                    onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                                />
                                <button
                                    type="button"
                                    onClick={handleUrlSubmit}
                                    disabled={disabled || !urlInput.trim()}
                                    className="btn btn-primary"
                                >
                                    <Check size={16} />
                                </button>
                            </div>
                            <small>Masukkan URL gambar dari internet (Unsplash, dll)</small>
                        </div>
                    )}
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="image-uploader-error">
                    {error}
                </div>
            )}

            {/* Image Count */}
            {multiple && (
                <div className="image-uploader-count">
                    {images.length} / {maxImages} gambar
                </div>
            )}
        </div>
    );
}
