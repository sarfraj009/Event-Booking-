import React, { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { FaTicketAlt, FaBars, FaTimes, FaSignOutAlt } from 'react-icons/fa';

const Navbar = () => {
    const { user, logout } = useContext(AuthContext);
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);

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
        <nav className="sticky top-0 z-40 bg-[#0b0f19]/95 backdrop-blur-xl border-b border-white/10">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <Link
                        to="/"
                        onClick={() => setMenuOpen(false)}
                        className="text-white text-xl font-extrabold tracking-tight flex items-center gap-2.5 group"
                    >
                        <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-600 text-[#0b0f19] flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition">
                            <FaTicketAlt className="text-sm" />
                        </span>
                        <span>Eventora</span>
                    </Link>

                    {/* Desktop nav */}
                    <div className="hidden md:flex items-center gap-2">
                        <Link to="/" className={navLinkClass('/')}>Events</Link>
                        {user ? (
                            <>
                                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className={navLinkClass(user.role === 'admin' ? '/admin' : '/dashboard')}>
                                    {user.role === 'admin' ? 'Admin' : 'Dashboard'}
                                </Link>
                                {user.role !== 'admin' && (
                                    <Link to="/my-tickets" className={navLinkClass('/my-tickets')}>My Tickets</Link>
                                )}
                                <Link to="/profile" className={navLinkClass('/profile')}>Profile</Link>
                                <div className="h-5 w-px bg-white/15 mx-2" />
                                <div className="flex items-center gap-2.5 pl-1 pr-2">
                                    <span className="w-8 h-8 rounded-full bg-white/10 border border-white/15 text-amber-300 text-xs font-extrabold uppercase flex items-center justify-center">
                                        {user.name?.charAt(0) || 'U'}
                                    </span>
                                    <span className="text-sm font-medium text-gray-200 max-w-[120px] truncate">{user.name}</span>
                                </div>
                                <button
                                    onClick={handleLogout}
                                    className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-red-500/20 hover:text-red-200 text-gray-200 border border-white/10 px-3.5 py-2 rounded-xl text-sm font-semibold transition"
                                >
                                    <FaSignOutAlt className="text-xs" /> Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className={navLinkClass('/login')}>Sign In</Link>
                                <Link
                                    to="/register"
                                    className="ml-2 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[#0b0f19] hover:brightness-105 px-4 py-2 rounded-xl text-sm font-extrabold shadow-lg shadow-amber-500/20 transition"
                                >
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>

                    {/* Mobile menu toggle */}
                    <button
                        type="button"
                        onClick={() => setMenuOpen((prev) => !prev)}
                        className="md:hidden w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center"
                        aria-label="Toggle menu"
                    >
                        {menuOpen ? <FaTimes /> : <FaBars />}
                    </button>
                </div>

                {/* Mobile drawer */}
                {menuOpen && (
                    <div className="md:hidden pb-4 pt-2 border-t border-white/10 flex flex-col gap-1.5">
                        <Link to="/" onClick={() => setMenuOpen(false)} className={navLinkClass('/')}>Events</Link>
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
                                <Link to="/register" onClick={() => setMenuOpen(false)} className="mt-1 text-center bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[#0b0f19] px-4 py-2.5 rounded-xl text-sm font-extrabold">
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
