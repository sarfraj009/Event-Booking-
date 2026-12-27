import React, { useState, useEffect, useContext, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    FaQrcode,
    FaCheckCircle,
    FaExclamationTriangle,
    FaTimesCircle,
    FaArrowLeft,
    FaUsers,
    FaClock,
} from 'react-icons/fa';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/axios';

const CheckIn = () => {
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const inputRef = useRef(null);

    const [code, setCode] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [result, setResult] = useState(null);
    const [stats, setStats] = useState({
        totalConfirmed: 0,
        checkedInCount: 0,
        pendingCheckInCount: 0,
        recentCheckIns: [],
    });

    const fetchStats = async () => {
        try {
            const { data } = await api.get('/bookings/check-in/stats');
            setStats(data);
        } catch (error) {
            console.error('Failed to load check-in stats', error);
        }
    };

    useEffect(() => {
        if (!user || !['admin', 'organizer'].includes(user.role)) {
            navigate('/login');
            return;
        }
        fetchStats();
        inputRef.current?.focus();
    }, [user, navigate]);

    const handleVerify = async (e) => {
        e.preventDefault();
        const trimmed = code.trim();
        if (!trimmed) {
            toast.error('Enter a Pass ID (e.g. EVT-123456) or paste QR data.');
            return;
        }

        setVerifying(true);
        try {
            const { data } = await api.post('/bookings/check-in', { code: trimmed });
            setResult({ type: 'success', ...data });
            toast.success('Check-In Approved!');
            setCode('');
            fetchStats();
        } catch (err) {
            const payload = err.response?.data || {};
            const type = payload.status === 'duplicate' ? 'duplicate' : 'error';
            setResult({
                type,
                message: payload.message || 'Unable to verify ticket.',
                ticketCode: payload.ticketCode,
                booking: payload.booking,
                checkedInAt: payload.checkedInAt,
            });
            if (type === 'duplicate') {
                toast('Duplicate scan — already checked in!', { icon: '⚠️' });
            } else {
                toast.error(payload.message || 'Invalid ticket');
            }
        } finally {
            setVerifying(false);
            inputRef.current?.focus();
        }
    };

    return (
        <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="relative bg-[#0b0f19] text-white rounded-3xl p-6 sm:p-8 mb-8 shadow-xl border border-white/10 overflow-hidden">
                <div className="absolute -top-20 -right-20 w-72 h-72 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <Link
                            to={user?.role === 'admin' ? '/admin' : '/dashboard'}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:underline mb-2"
                        >
                            <FaArrowLeft /> Back to Dashboard
                        </Link>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-3">
                            <FaQrcode className="text-amber-400" /> Gate Check-In Scanner
                        </h1>
                        <p className="text-sm text-gray-400 mt-1">
                            Verify Pass IDs (EVT-XXXXXX), Booking IDs, or paste QR scan payloads with duplicate detection.
                        </p>
                    </div>
                </div>
            </div>

            {/* Live Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-1">Confirmed Passes</p>
                        <h3 className="text-3xl font-black text-gray-900">{stats.totalConfirmed}</h3>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-gray-100 text-gray-900 flex items-center justify-center"><FaUsers /></div>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-1">Checked In</p>
                        <h3 className="text-3xl font-black text-emerald-600">{stats.checkedInCount}</h3>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><FaCheckCircle /></div>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-1">Pending Arrival</p>
                        <h3 className="text-3xl font-black text-amber-600">{stats.pendingCheckInCount}</h3>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center"><FaClock /></div>
                </div>
            </div>

            {/* Scanner Input */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 mb-8">
                <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-3">
                    <input
                        ref={inputRef}
                        type="text"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Enter EVT-123456, Booking ID, or paste QR JSON..."
                        className="flex-1 border-2 border-gray-200 focus:border-[#0b0f19] rounded-2xl px-5 py-4 text-base font-semibold outline-none transition"
                    />
                    <button
                        type="submit"
                        disabled={verifying}
                        className="bg-[#0b0f19] hover:bg-black text-white font-extrabold px-8 py-4 rounded-2xl text-sm transition shadow-lg disabled:opacity-60 shrink-0"
                    >
                        {verifying ? 'Verifying...' : 'Verify & Check In'}
                    </button>
                </form>

                {result && (
                    <div
                        className={`mt-6 rounded-2xl p-5 border-2 flex items-start gap-4 ${
                            result.type === 'success'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : result.type === 'duplicate'
                                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                                    : 'bg-red-50 border-red-300 text-red-900'
                        }`}
                    >
                        <div className="text-2xl shrink-0 mt-0.5">
                            {result.type === 'success' ? <FaCheckCircle className="text-emerald-600" /> :
                                result.type === 'duplicate' ? <FaExclamationTriangle className="text-amber-600" /> :
                                    <FaTimesCircle className="text-red-600" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="text-lg font-extrabold">{result.message}</h3>
                            {result.booking && (
                                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm opacity-90">
                                    <p><strong>Attendee:</strong> {result.booking.userId?.name || 'Guest'} ({result.booking.userId?.email})</p>
                                    <p><strong>Event:</strong> {result.booking.eventId?.title || 'Event'}</p>
                                    <p><strong>Pass ID:</strong> {result.ticketCode}</p>
                                    <p><strong>Quantity:</strong> {result.booking.quantity || 1} pass{(result.booking.quantity || 1) > 1 ? 'es' : ''}</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Recent Check-Ins */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8">
                <h2 className="text-lg font-extrabold text-gray-900 mb-4">Recent Check-Ins</h2>
                {stats.recentCheckIns.length === 0 ? (
                    <p className="text-sm text-gray-400 py-8 text-center">No attendees checked in yet.</p>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {stats.recentCheckIns.map((b) => {
                            const codeStr = `EVT-${b.ticketNumber || String(b._id).slice(-6).toUpperCase()}`;
                            return (
                                <div key={b._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <p className="font-bold text-gray-900">{b.userId?.name || 'Guest'} <span className="text-xs font-semibold text-gray-400 ml-1">({b.userId?.email})</span></p>
                                        <p className="text-xs text-gray-500">{b.eventId?.title || 'Event'} · {b.quantity || 1} pass{(b.quantity || 1) > 1 ? 'es' : ''} · <span className="font-bold text-gray-700">{codeStr}</span></p>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full shrink-0">
                                        <FaCheckCircle /> {b.checkedInAt ? new Date(b.checkedInAt).toLocaleTimeString() : 'Checked in'}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CheckIn;
