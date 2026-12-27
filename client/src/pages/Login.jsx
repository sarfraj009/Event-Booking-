import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaTicketAlt } from 'react-icons/fa';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const data = await login(email, password);
            toast.success(`Welcome back, ${data.name}!`);
            if (data.role === 'admin') navigate('/admin');
            else navigate('/dashboard');
        } catch (err) {
            const msg = err.message || err;
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-md mx-auto mt-10 sm:mt-14 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
            {/* Obsidian & Gold Header */}
            <div className="relative bg-obsidian text-white px-8 py-9 text-center overflow-hidden border-b-2 border-gold-500">
                <div className="absolute -top-16 -right-16 w-48 h-48 bg-gold-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col items-center">
                    <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-400 to-gold-600 text-obsidian flex items-center justify-center text-lg shadow-lg shadow-gold-500/25 mb-4">
                        <FaTicketAlt />
                    </span>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold-300 mb-1">Member Access</p>
                    <h2 className="text-3xl font-extrabold tracking-tight">Welcome Back</h2>
                    <p className="text-gray-400 text-sm mt-1">Sign in to your Eventora account</p>
                </div>
            </div>

            <div className="p-8">
                {error && (
                    <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-5 text-sm text-center font-medium border border-red-100">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">Email Address</label>
                        <input
                            type="email"
                            required
                            placeholder="you@example.com"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-surface focus:bg-white focus:ring-2 focus:ring-gold-500 focus:border-gold-500 outline-none transition"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">Password</label>
                        <input
                            type="password"
                            required
                            placeholder="••••••••"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-surface focus:bg-white focus:ring-2 focus:ring-gold-500 focus:border-gold-500 outline-none transition"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-obsidian text-white font-extrabold py-3.5 rounded-xl hover:bg-black focus:ring-4 focus:ring-gold-300/40 transition shadow-lg disabled:opacity-60"
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                <p className="text-center mt-7 text-sm text-gray-500">
                    Don't have an account?{' '}
                    <Link to="/register" className="text-obsidian font-extrabold hover:text-gold-600 transition">
                        Create account
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default Login;
