import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api, ApiError, API_BASE_URL, getToken, setToken, removeToken, setUnauthorizedHandler, notifyUnauthorized } from './api';

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}
const lastCall = () => fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit & { headers: Record<string, string> }];

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setUnauthorizedHandler(() => {});
});

describe('manajemen token', () => {
    it('set/get/remove token di localStorage kunci auth_token', () => {
        expect(getToken()).toBeNull();
        setToken('abc');
        expect(localStorage.getItem('auth_token')).toBe('abc');
        expect(getToken()).toBe('abc');
        removeToken();
        expect(getToken()).toBeNull();
    });
});

describe('ApiClient.request (lewat get/post/put/delete)', () => {
    it('GET memakai base URL, method GET, dan header JSON tanpa Authorization saat belum login', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ success: true }));
        const hasil = await api.get('/products');
        const [url, opts] = lastCall();
        expect(url).toBe(`${API_BASE_URL}/products`);
        expect(opts.method).toBe('GET');
        expect(opts.headers['Content-Type']).toBe('application/json');
        expect(opts.headers['Accept']).toBe('application/json');
        expect(opts.headers['Authorization']).toBeUndefined();
        expect(hasil).toEqual({ success: true });
    });

    it('menambahkan header Bearer bila token ada', async () => {
        setToken('tok123');
        fetchMock.mockResolvedValue(jsonResponse({}));
        await api.get('/auth/me');
        expect(lastCall()[1].headers['Authorization']).toBe('Bearer tok123');
    });

    it('GET menyusun query string dan melewati nilai kosong/undefined/null', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}));
        await api.get('/products', { page: 2, search: '', q: 'kartu nama', active: false, x: undefined as unknown as string, y: null as unknown as string });
        expect(lastCall()[0]).toBe(`${API_BASE_URL}/products?page=2&q=kartu+nama&active=false`);
    });

    it('GET tanpa parameter bernilai tidak menambahkan "?"', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}));
        await api.get('/products', { search: '' });
        expect(lastCall()[0]).toBe(`${API_BASE_URL}/products`);
    });

    it('POST mengirim body JSON; tanpa body -> undefined', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}));
        await api.post('/x', { a: 1 });
        expect(lastCall()[1].method).toBe('POST');
        expect(lastCall()[1].body).toBe('{"a":1}');
        await api.post('/logout');
        expect(lastCall()[1].body).toBeUndefined();
    });

    it('PUT dan DELETE memakai method yang benar', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}));
        await api.put('/x/1', { n: 'b' });
        expect(lastCall()[1].method).toBe('PUT');
        expect(lastCall()[1].body).toBe('{"n":"b"}');
        await api.delete('/x/1');
        expect(lastCall()[1].method).toBe('DELETE');
    });

    it('respons non-2xx melempar ApiError dengan pesan, status, dan errors', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ message: 'Validasi gagal', errors: { email: ['dipakai'] } }, 422));
        const err = (await api.post('/auth/register', {}).catch((e) => e)) as ApiError;
        expect(err).toBeInstanceOf(ApiError);
        expect(err.name).toBe('ApiError');
        expect(err.message).toBe('Validasi gagal');
        expect(err.status).toBe(422);
        expect(err.errors).toEqual({ email: ['dipakai'] });
    });

    it('pesan bawaan "An error occurred" bila server tidak mengirim message', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 500));
        await expect(api.get('/x')).rejects.toMatchObject({ message: 'An error occurred', status: 500 });
    });

    it('401 dengan token: token dihapus dan handler dipanggil sekali', async () => {
        const handler = vi.fn();
        setUnauthorizedHandler(handler);
        setToken('kedaluwarsa');
        fetchMock.mockResolvedValue(jsonResponse({ message: 'Unauthenticated' }, 401));
        await expect(api.get('/auth/me')).rejects.toMatchObject({ status: 401 });
        expect(getToken()).toBeNull();
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('401 tanpa token (mis. salah password) TIDAK memicu handler sesi habis', async () => {
        const handler = vi.fn();
        setUnauthorizedHandler(handler);
        fetchMock.mockResolvedValue(jsonResponse({ message: 'Kredensial salah' }, 401));
        await expect(api.post('/auth/login', {})).rejects.toMatchObject({ message: 'Kredensial salah' });
        expect(handler).not.toHaveBeenCalled();
    });

    it('status non-401 dengan token tidak menghapus token', async () => {
        setToken('t');
        fetchMock.mockResolvedValue(jsonResponse({ message: 'Forbidden' }, 403));
        await expect(api.get('/admin/x')).rejects.toBeInstanceOf(ApiError);
        expect(getToken()).toBe('t');
    });

    it('kegagalan jaringan diteruskan apa adanya', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
        await expect(api.get('/x')).rejects.toThrow('Failed to fetch');
    });

    it('respons error non-JSON (mis. HTML 502) tetap dilempar sebagai ApiError dengan status-nya', async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token <'); } } as unknown as Response);
        const err = (await api.get('/x').catch((e) => e)) as ApiError;
        expect(err).toBeInstanceOf(ApiError);
        expect(err.status).toBe(502);
        expect(err.message).toBe('An error occurred');
    });

    it('401 non-JSON saat membawa token tetap memicu logout (sebelumnya SyntaxError menutupi 401)', async () => {
        const handler = vi.fn();
        setUnauthorizedHandler(handler);
        setToken('lama');
        fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => { throw new SyntaxError('Unexpected token <'); } } as unknown as Response);

        await expect(api.get('/x')).rejects.toBeInstanceOf(ApiError);

        expect(handler).toHaveBeenCalledOnce();
        expect(getToken()).toBeNull();
    });

    it('respons sukses yang bukan JSON menjadi ApiError terstruktur, bukan SyntaxError', async () => {
        fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected end of JSON input'); } } as unknown as Response);
        const err = (await api.get('/x').catch((e) => e)) as ApiError;
        expect(err).toBeInstanceOf(ApiError);
        expect(err.message).toBe('Respons server tidak valid');
    });

    it('respons error berisi JSON tetap membawa pesan & detail validasi dari server', async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 422, json: async () => ({ message: 'Data tidak valid', errors: { email: ['wajib'] } }) } as unknown as Response);
        const err = (await api.get('/x').catch((e) => e)) as ApiError;
        expect(err.message).toBe('Data tidak valid');
        expect(err.errors).toEqual({ email: ['wajib'] });
    });
});

describe('notifyUnauthorized', () => {
    it('menghapus token dan memanggil handler terdaftar', () => {
        const handler = vi.fn();
        setUnauthorizedHandler(handler);
        setToken('x');
        notifyUnauthorized();
        expect(getToken()).toBeNull();
        expect(handler).toHaveBeenCalledOnce();
    });
});
