import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FaCheckCircle, FaTimesCircle, FaCalendarAlt, FaMapMarkerAlt, FaAward, FaShieldAlt } from 'react-icons/fa';
import api from '../utils/axios';

const VerifyCertificate = () => {
    const { certId } = useParams();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        setLoading(true);
        api.get(`/tickets/verify/${encodeURIComponent(certId || '')}`)
            .then(({ data: res }) => {
                setData(res);
                setError('');
            })
            .catch((err) => {
                setData(null);
                setError(err.response?.data?.message || 'Certificate could not be verified.');
            })
            .finally(() => setLoading(false));
    }, [certId]);

    if (loading) {
        return (
            <div className="max-w-2xl mx-auto mt-12 space-y-4">
                <div className="h-44 rounded-3xl skeleton" />
                <div className="h-64 rounded-3xl skeleton" />
            </div>
        );
    }

    if (!data?.valid) {
        return (
            <div className="max-w-xl mx-auto mt-14 bg-white rounded-3xl shadow-2xl border border-red-100 p-10 text-center">
                <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center text-3xl mx-auto mb-5">
                    <FaTimesCircle />
                </div>
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-red-500 mb-2">Verification Failed</p>
                <h1 className="text-2xl font-extrabold text-obsidian mb-3">Invalid Certificate</h1>
                <p className="text-sm text-gray-500 mb-6">{error}</p>
                <Link to="/" className="inline-block bg-obsidian text-white font-bold px-6 py-3 rounded-xl text-sm hover:bg-black transition">
                    Explore Eventora Events
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto mt-10 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
            {/* Authentic Obsidian & Gold Banner */}
            <div className="relative bg-obsidian text-white p-8 sm:p-10 text-center overflow-hidden border-b-4 border-gold-500">
                <div className="absolute -top-20 -right-20 w-64 h-64 bg-gold-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col items-center">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-400 flex items-center justify-center text-3xl mb-4">
                        <FaCheckCircle />
                    </div>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.25em] text-gold-300 mb-1.5 inline-flex items-center gap-1.5">
                        <FaShieldAlt /> Official Public Verification
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Authentic Eventora Certificate</h1>
                    <p className="mt-2 inline-block bg-white/10 border border-white/15 rounded-full px-4 py-1 text-xs font-bold text-gold-300">
                        {data.certificateId}
                    </p>
                </div>
            </div>

            <div className="p-8 sm:p-10 space-y-6">
                <div className="text-center pb-6 border-b border-gray-100">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-1">Issued To</p>
                    <h2 className="text-3xl font-extrabold text-obsidian">{data.attendeeName}</h2>
                    {data.teamName && (
                        <p className="text-sm font-semibold text-gold-600 mt-1">Team: {data.teamName}</p>
                    )}
                </div>

                <div className="bg-surface rounded-2xl p-5 border border-gray-100 space-y-3">
                    <div className="flex items-start gap-3">
                        <FaAward className="text-gold-500 text-xl mt-0.5 shrink-0" />
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Event</p>
                            <p className="text-lg font-extrabold text-obsidian">{data.eventTitle}</p>
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{data.eventCategory}</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-200 text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                            <FaCalendarAlt className="text-gold-500 shrink-0" />
                            <span>{new Date(data.eventDate).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <FaMapMarkerAlt className="text-gold-500 shrink-0" />
                            <span>{data.eventLocation}</span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                        <p className="text-emerald-600 font-bold uppercase tracking-wider mb-0.5">Status</p>
                        <p className="font-extrabold text-emerald-800">{data.checkedIn ? 'Attended ✓' : 'Confirmed'}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center">
                        <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Passes</p>
                        <p className="font-extrabold text-obsidian">{data.quantity}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center col-span-2 sm:col-span-1">
                        <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Seats</p>
                        <p className="font-extrabold text-obsidian truncate">{data.selectedSeats?.length ? data.selectedSeats.join(', ') : 'General'}</p>
                    </div>
                </div>

                <div className="text-center pt-2">
                    <Link to="/" className="text-sm font-bold text-obsidian hover:text-gold-600 underline transition">
                        Visit Eventora Platform
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default VerifyCertificate;
