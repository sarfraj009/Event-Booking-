import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaTicketAlt } from 'react-icons/fa';

const Register = () => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('user');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { register } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            await register(name, email, password, role);
            toast.success('Account created! Welcome to Eventora.');
            navigate('/dashboard');
        } catch (err) {
            setError(err);
            toast.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-md mx-auto mt-8 sm:mt-12 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
            {/* Obsidian & Gold Header */}
            <div className="relative bg-obsidian text-white px-8 py-8 text-center overflow-hidden border-b-2 border-gold-500">
                <div className="absolute -top-16 -right-16 w-48 h-48 bg-gold-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col items-center">
                    <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-400 to-gold-600 text-obsidian flex items-center justify-center text-lg shadow-lg shadow-gold-500/25 mb-3">
                        <FaTicketAlt />
                    </span>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold-300 mb-1">VIP Membership</p>
                    <h2 className="text-3xl font-extrabold tracking-tight">Create Account</h2>
                    <p className="text-gray-400 text-sm mt-1">Book live events with instant QR passes</p>
                </div>
            </div>

            <div className="p-8">
                {error && (
                    <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-5 text-sm text-center font-medium border border-red-100">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">Full Name</label>
                        <input
                            type="text"
                            required
                            placeholder="Your full name"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-surface focus:bg-white focus:ring-2 focus:ring-gold-500 focus:border-gold-500 outline-none transition"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">Account Type</label>
                        <select
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-surface focus:bg-white focus:ring-2 focus:ring-gold-500 focus:border-gold-500 outline-none transition"
                        >
                            <option value="user">Attendee</option>
                            <option value="organizer">Event Organizer</option>
                        </select>
                        {role === 'organizer' && (
                            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
                                Organizer accounts require admin approval before publishing events.
                            </p>
                        )}
                    </div>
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
                        className="w-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-obsidian font-extrabold py-3.5 rounded-xl hover:brightness-105 transition shadow-lg shadow-gold-500/20 mt-2 disabled:opacity-60"
                    >
                        {loading ? 'Creating account...' : 'Get Started'}
                    </button>
                </form>

                <p className="text-center mt-6 text-sm text-gray-500">
                    Already have an account?{' '}
                    <Link to="/login" className="text-obsidian font-extrabold hover:text-gold-600 transition">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default Register;
