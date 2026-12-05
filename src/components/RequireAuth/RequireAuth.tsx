import { Navigate, useLocation } from 'react-router-dom';
import { getToken } from '../../lib/api';

/**
 * Pelindung halaman akun: tanpa token login -> alihkan ke /login (halaman asal disimpan di state.from).
 * Pengecekan memakai token karena itu bukti sesi yang sebenarnya; status di store bisa basi.
 * Server tetap memvalidasi token pada setiap request.
 */
export default function RequireAuth({ children }: { children: React.ReactElement }) {
    const location = useLocation();
    return getToken() ? children : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}
