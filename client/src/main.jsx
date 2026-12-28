import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <AuthProvider>
            <CartProvider>
                <App />
            </CartProvider>
        </AuthProvider>
    </React.StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
    const registerSW = () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
            console.warn('Service worker registration skipped:', err.message);
        });
    };
    if (document.readyState === 'complete') {
        registerSW();
    } else {
        window.addEventListener('load', registerSW, { once: true });
    }
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__eventoraInstallPrompt = e;
    window.dispatchEvent(new Event('eventora-install-ready'));
});
