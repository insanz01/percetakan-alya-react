import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Tanpa `globals`, cleanup RTL tidak otomatis: bersihkan DOM & penyimpanan di antara tes.
afterEach(() => {
    cleanup();
    localStorage.clear();
});
