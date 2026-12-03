// Peran file: entry point aplikasi React (dipanggil oleh index.html lewat Vite).
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './styles/index.css'

// Titik masuk: pasang <App /> ke elemen #root di index.html (StrictMode = cek masalah saat development)
ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
)
