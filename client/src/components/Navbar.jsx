import React, { useContext, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { FaTicketAlt, FaBars, FaTimes, FaSignOutAlt, FaShoppingBag, FaMobileAlt } from 'react-icons/fa';

const Navbar = () => {
    const { user, logout } = useContext(AuthContext);
    const { summary } = useContext(CartContext);
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [installPrompt, setInstallPrompt] = useState(() => (typeof window !== 'undefined' ? window.__eventoraInstallPrompt || null : null));
    const [isStandalone, setIsStandalone] = useState(false);
    const [showInstallHelp, setShowInstallHelp] = useState(false);

    useEffect(() => {
        const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        setIsStandalone(standalone);

        if (window.__eventoraInstallPrompt) {
            setInstallPrompt(window.__eventoraInstallPrompt);
        }

        const handler = (e) => {
            e.preventDefault();
            window.__eventoraInstallPrompt = e;
            setInstallPrompt(e);
        };
        const readyHandler = () => {
            if (window.__eventoraInstallPrompt) {
                setInstallPrompt(window.__eventoraInstallPrompt);
            }
        };
        const installedHandler = () => {
            setIsStandalone(true);
            setInstallPrompt(null);
            window.__eventoraInstallPrompt = null;
            setShowInstallHelp(false);
        };

        window.addEventListener('beforeinstallprompt', handler);
        window.addEventListener('eventora-install-ready', readyHandler);
        window.addEventListener('appinstalled', installedHandler);
        return () => {
            window.removeEventListener('beforeinstallprompt', handler);
            window.removeEventListener('eventora-install-ready', readyHandler);
            window.removeEventListener('appinstalled', installedHandler);
        };
    }, []);

    const handleInstall = async () => {
        setMenuOpen(false);
        const promptEvent = installPrompt || window.__eventoraInstallPrompt;
        if (promptEvent) {
            promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice?.outcome === 'accepted') {
                setIsStandalone(true);
            }
            setInstallPrompt(null);
            window.__eventoraInstallPrompt = null;
        } else {
            setShowInstallHelp(true);
        }
    };

    const handleLogout = () => {
        logout();
        setMenuOpen(false);
        navigate('/login');
    };

    const isActive = (path) => location.pathname === path;

    const navLinkClass = (path) =>
        `px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
            isActive(path)
                ? 'bg-white/15 text-white'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
        }`;

    return (
        <nav className="sticky top-0 z-40 bg-obsidian/95 backdrop-blur-xl border-b border-white/10">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <Link
                        to="/"
                        onClick={() => setMenuOpen(false)}
                        className="text-white text-xl font-extrabold tracking-tight flex items-center gap-2.5 group"
                    >
                        <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-300 via-gold-400 to-gold-600 text-obsidian flex items-center justify-center shadow-lg shadow-gold-500/20 group-hover:scale-105 transition">
                            <FaTicketAlt className="text-sm" />
                        </span>
                        <span>Eventora</span>
                    </Link>

                    {/* Desktop nav */}
                    <div className="hidden md:flex items-center gap-1.5">
                        <Link to="/" className={navLinkClass('/')}>Events</Link>
                        {user && (
                            <>
                                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className={navLinkClass(user.role === 'admin' ? '/admin' : '/dashboard')}>
                                    {user.role === 'admin' ? 'Admin' : 'Dashboard'}
                                </Link>
                                {user.role !== 'admin' && (
                                    <Link to="/my-tickets" className={navLinkClass('/my-tickets')}>My Tickets</Link>
                                )}
                                <Link to="/profile" className={navLinkClass('/profile')}>Profile</Link>
                            </>
                        )}

                        <Link
                            to="/cart"
                            className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition ${
                                isActive('/cart') ? 'bg-white/15 text-gold-300' : 'text-gray-300 hover:text-white hover:bg-white/5'
                            }`}
                            aria-label="Event cart"
                        >
                            <FaShoppingBag />
                            {summary.count > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-400 text-obsidian text-[10px] font-black flex items-center justify-center">
                                    {summary.count}
                                </span>
                            )}
                        </Link>

                        {!isStandalone && (
                            <button
                                type="button"
                                onClick={handleInstall}
                                className="inline-flex items-center gap-1.5 bg-gold-500/15 hover:bg-gold-500/25 text-gold-300 border border-gold-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition"
                            >
                                <FaMobileAlt /> Install App
                            </button>
                        )}

                        {user ? (
                            <>
                                <div className="h-5 w-px bg-white/15 mx-1.5" />
                                <div className="flex items-center gap-2 pl-1 pr-1.5">
                                    <span className="w-8 h-8 rounded-full bg-white/10 border border-white/15 text-gold-300 text-xs font-extrabold uppercase flex items-center justify-center">
                                        {user.name?.charAt(0) || 'U'}
                                    </span>
                                    <span className="text-sm font-medium text-gray-200 max-w-[110px] truncate">{user.name}</span>
                                </div>
                                <button
                                    onClick={handleLogout}
                                    className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-red-500/20 hover:text-red-200 text-gray-200 border border-white/10 px-3 py-2 rounded-xl text-sm font-semibold transition"
                                >
                                    <FaSignOutAlt className="text-xs" /> Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className={navLinkClass('/login')}>Sign In</Link>
                                <Link
                                    to="/register"
                                    className="ml-1.5 bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-obsidian hover:brightness-105 px-4 py-2 rounded-xl text-sm font-extrabold shadow-lg shadow-gold-500/20 transition"
                                >
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>

                    {/* Mobile actions */}
                    <div className="md:hidden flex items-center gap-2">
                        {!isStandalone && (
                            <button
                                type="button"
                                onClick={handleInstall}
                                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-gold-500/20 text-gold-300 border border-gold-500/35 text-xs font-bold"
                                aria-label="Install app"
                            >
                                <FaMobileAlt className="text-sm" />
                                <span>Install</span>
                            </button>
                        )}
                        <Link to="/cart" className="relative w-10 h-10 rounded-xl bg-white/10 text-gold-300 flex items-center justify-center" aria-label="Cart">
                            <FaShoppingBag />
                            {summary.count > 0 && (
                                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-400 text-obsidian text-[10px] font-black flex items-center justify-center">
                                    {summary.count}
                                </span>
                            )}
                        </Link>
                        <button
                            type="button"
                            onClick={() => setMenuOpen((prev) => !prev)}
                            className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center"
                            aria-label="Toggle menu"
                        >
                            {menuOpen ? <FaTimes /> : <FaBars />}
                        </button>
                    </div>
                </div>

                {/* Mobile drawer */}
                {menuOpen && (
                    <div className="md:hidden pb-4 pt-2 border-t border-white/10 flex flex-col gap-1.5">
                        <Link to="/" onClick={() => setMenuOpen(false)} className={navLinkClass('/')}>Events</Link>
                        <Link to="/cart" onClick={() => setMenuOpen(false)} className={navLinkClass('/cart')}>
                            Cart {summary.count > 0 ? `(${summary.count})` : ''}
                        </Link>
                        {!isStandalone && (
                            <button
                                type="button"
                                onClick={handleInstall}
                                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold text-gold-300 bg-gold-500/15 border border-gold-500/30"
                            >
                                <FaMobileAlt /> Install Eventora App
                            </button>
                        )}
                        {user ? (
                            <>
                                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} onClick={() => setMenuOpen(false)} className={navLinkClass(user.role === 'admin' ? '/admin' : '/dashboard')}>
                                    {user.role === 'admin' ? 'Admin Dashboard' : 'Dashboard'}
                                </Link>
                                {user.role !== 'admin' && (
                                    <Link to="/my-tickets" onClick={() => setMenuOpen(false)} className={navLinkClass('/my-tickets')}>My Tickets</Link>
                                )}
                                <Link to="/profile" onClick={() => setMenuOpen(false)} className={navLinkClass('/profile')}>Profile</Link>
                                <button
                                    onClick={handleLogout}
                                    className="mt-2 flex items-center justify-center gap-2 bg-red-500/20 text-red-200 border border-red-400/20 px-4 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    <FaSignOutAlt /> Logout ({user.name})
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" onClick={() => setMenuOpen(false)} className={navLinkClass('/login')}>Sign In</Link>
                                <Link to="/register" onClick={() => setMenuOpen(false)} className="mt-1 text-center bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-obsidian px-4 py-2.5 rounded-xl text-sm font-extrabold">
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>
                )}
            </div>

            {showInstallHelp && (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowInstallHelp(false)}>
                    <div className="bg-obsidian text-white border border-gold-500/30 rounded-3xl max-w-sm w-full p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold-400">Install App</p>
                                <h3 className="text-xl font-extrabold mt-0.5">Add Eventora to Phone</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowInstallHelp(false)}
                                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300"
                                aria-label="Close"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <div className="space-y-3 text-sm text-gray-200">
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                                <p className="font-bold text-gold-300 mb-1">Android (Chrome)</p>
                                <ol className="list-decimal list-inside space-y-1 text-xs text-gray-300">
                                    <li>Make sure this page is open in <strong>Chrome</strong> (not WhatsApp/Instagram).</li>
                                    <li>Tap the <strong>⋮</strong> menu (top-right corner).</li>
                                    <li>Tap <strong>Add to Home screen</strong> → <strong>Install</strong>.</li>
                                </ol>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                                <p className="font-bold text-gold-300 mb-1">iPhone (Safari)</p>
                                <ol className="list-decimal list-inside space-y-1 text-xs text-gray-300">
                                    <li>Open this link in <strong>Safari</strong>.</li>
                                    <li>Tap <strong>Share (↑)</strong> → <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
                                </ol>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowInstallHelp(false)}
                            className="w-full mt-5 bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-obsidian font-extrabold py-2.5 rounded-xl text-sm hover:brightness-105 transition"
                        >
                            Got It
                        </button>
                    </div>
                </div>
            )}
        </nav>
    );
};

export default Navbar;
