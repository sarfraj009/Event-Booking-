import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import {
    FaCalendarAlt,
    FaDownload,
    FaMapMarkerAlt,
    FaTicketAlt,
    FaAward,
    FaCheckCircle,
    FaShieldAlt,
    FaUsers,
    FaWifi,
} from 'react-icons/fa';
import api from '../utils/axios';
import { TicketSkeleton } from '../components/Skeletons';

const OFFLINE_TICKETS_KEY = 'eventora_offline_tickets_v1';

const MyTickets = () => {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isOfflineCopy, setIsOfflineCopy] = useState(false);
    const [ratingMap, setRatingMap] = useState({});
    const [reviewMap, setReviewMap] = useState({});
    const [savingId, setSavingId] = useState(null);

    const downloadTicket = async (bookingId, ticketCode) => {
        const toastId = toast.loading('Generating QR ticket PDF...');
        try {
            const { data } = await api.get(`/tickets/${bookingId}/download`, { responseType: 'blob' });
            const url = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${ticketCode || 'eventora-ticket'}.pdf`;
            link.click();
            URL.revokeObjectURL(url);
            toast.success('Ticket downloaded!', { id: toastId });
        } catch {
            toast.error('Unable to download this ticket.', { id: toastId });
        }
    };

    const downloadCertificate = async (bookingId, ticketCode) => {
        const toastId = toast.loading('Generating participation certificate...');
        try {
            const { data } = await api.get(`/tickets/${bookingId}/certificate`, { responseType: 'blob' });
            const url = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = url;
            link.download = `CERT-${ticketCode || 'eventora'}.pdf`;
            link.click();
            URL.revokeObjectURL(url);
            toast.success('Certificate downloaded!', { id: toastId });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to download certificate.', { id: toastId });
        }
    };

    const hydrateRatings = (list) => {
        const initialRatings = {};
        const initialReviews = {};
        list.forEach((b) => {
            initialRatings[b._id] = b.rating || 0;
            initialReviews[b._id] = b.review || '';
        });
        setRatingMap(initialRatings);
        setReviewMap(initialReviews);
    };

    useEffect(() => {
        api.get('/bookings/my')
            .then(({ data }) => {
                setBookings(data);
                setIsOfflineCopy(false);
                hydrateRatings(data);
                try {
                    localStorage.setItem(OFFLINE_TICKETS_KEY, JSON.stringify(data));
                } catch {
                    // Ignore storage limit
                }
            })
            .catch(() => {
                try {
                    const cached = localStorage.getItem(OFFLINE_TICKETS_KEY);
                    if (cached) {
                        const parsed = JSON.parse(cached);
                        setBookings(parsed);
                        hydrateRatings(parsed);
                        setIsOfflineCopy(true);
                        toast('Showing offline cached tickets');
                        return;
                    }
                } catch {
                    // Fall through
                }
                toast.error('Unable to load your tickets.');
            })
            .finally(() => setLoading(false));
    }, []);

    const submitRating = async (bookingId) => {
        const rating = Number(ratingMap[bookingId] || 0);
        const review = reviewMap[bookingId] || '';

        if (!rating) {
            toast.error('Please select a star rating first.');
            return;
        }

        setSavingId(bookingId);
        try {
            const { data } = await api.post(`/bookings/${bookingId}/rating`, { rating, review });
            setBookings((prev) => prev.map((booking) => (
                booking._id === bookingId ? { ...booking, ...data.booking } : booking
            )));
            toast.success('Review submitted! Thank you.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to submit rating.');
        } finally {
            setSavingId(null);
        }
    };

    if (loading) {
        return (
            <div className="max-w-5xl mx-auto space-y-5">
                <div className="h-10 w-52 rounded-xl skeleton mb-8" />
                <TicketSkeleton />
                <TicketSkeleton />
            </div>
        );
    }

    const now = new Date();
    const groups = {
        upcoming: bookings.filter((b) => b.status === 'confirmed' && (!b.eventId?.date || new Date(b.eventId.date) >= now)),
        past: bookings.filter((b) => b.status === 'completed' || (b.status === 'confirmed' && b.eventId?.date && new Date(b.eventId.date) < now)),
        cancelled: bookings.filter((b) => b.status === 'cancelled'),
    };

    const renderTicket = (booking) => {
        const ticketCode = `EVT-${booking.ticketNumber || String(booking._id).slice(-6).toUpperCase()}`;
        const certId = `CERT-${ticketCode}`;
        const qrValue = JSON.stringify({
            ticket: ticketCode,
            bookingId: String(booking._id),
            event: booking.eventId?.title || 'Event',
            seats: booking.selectedSeats || [],
            qty: booking.quantity || 1,
            status: booking.status,
        });
        const isConfirmed = ['confirmed', 'completed'].includes(booking.status);

        return (
            <article key={booking._id} className="bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl transition overflow-hidden">
                <div className="flex flex-col md:flex-row">
                    {/* Main pass details */}
                    <div className="flex-1 p-6 md:p-7 flex flex-col">
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold-600">
                                        {booking.eventId?.category || 'Official Pass'}
                                    </span>
                                    {booking.discountPercent > 0 && (
                                        <span className="text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                                            Bundle {booking.discountPercent}% Off
                                        </span>
                                    )}
                                </div>
                                <h3 className="text-xl font-extrabold text-obsidian mt-1 leading-snug">
                                    {booking.eventId?.title || 'Event'}
                                </h3>
                            </div>
                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                    booking.status === 'confirmed'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : booking.status === 'cancelled'
                                            ? 'bg-red-50 text-red-700 border border-red-200'
                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}>
                                    {booking.status}
                                </span>
                                {booking.checkedIn && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                        <FaCheckCircle /> Checked In
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-gray-600 mb-4">
                            <div className="flex items-center gap-2">
                                <FaCalendarAlt className="text-gold-500 shrink-0" />
                                <span>{booking.eventId?.date ? new Date(booking.eventId.date).toLocaleString() : 'TBA'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <FaMapMarkerAlt className="text-gold-500 shrink-0" />
                                <span className="truncate">{booking.eventId?.location || 'TBA'}</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface rounded-2xl p-3.5 border border-gray-100 text-xs mb-4">
                            <div>
                                <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Pass ID</p>
                                <p className="font-extrabold text-obsidian">{ticketCode}</p>
                            </div>
                            <div>
                                <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Qty</p>
                                <p className="font-extrabold text-obsidian">{booking.quantity || 1} Pass{(booking.quantity || 1) > 1 ? 'es' : ''}</p>
                            </div>
                            <div>
                                <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Seats</p>
                                <p className="font-extrabold text-obsidian truncate">
                                    {booking.selectedSeats?.length ? booking.selectedSeats.join(', ') : 'General'}
                                </p>
                            </div>
                            <div>
                                <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Amount</p>
                                <p className="font-extrabold text-obsidian">{booking.amount === 0 ? 'FREE' : `₹${booking.amount}`}</p>
                            </div>
                        </div>

                        {/* Group / Team individual member passes */}
                        {booking.memberPasses?.length > 1 && (
                            <div className="mb-4 bg-gold-300/10 border border-gold-500/30 rounded-2xl p-3.5">
                                <p className="text-[11px] font-extrabold uppercase tracking-wider text-obsidian mb-2 inline-flex items-center gap-1.5">
                                    <FaUsers className="text-gold-600" /> {booking.teamName || 'Group Passes'} ({booking.memberPasses.length} Members)
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {booking.memberPasses.map((mp) => (
                                        <div key={mp.passCode} className="bg-white rounded-xl border border-gray-200 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                            <div className="min-w-0">
                                                <p className="font-bold text-obsidian truncate">{mp.name}</p>
                                                <p className="text-[10px] text-gray-500">{mp.passCode}{mp.seat ? ` · Seat ${mp.seat}` : ''}</p>
                                            </div>
                                            <QRCodeSVG value={JSON.stringify({ ticket: mp.passCode, name: mp.name, seat: mp.seat })} size={32} level="L" fgColor="#0b0f19" />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="mt-auto flex flex-wrap items-center gap-2.5">
                            <button
                                onClick={() => downloadTicket(booking._id, ticketCode)}
                                className="inline-flex items-center gap-2 bg-obsidian hover:bg-black text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition"
                            >
                                <FaDownload /> Ticket PDF
                            </button>
                            {isConfirmed && (
                                <>
                                    <button
                                        onClick={() => downloadCertificate(booking._id, ticketCode)}
                                        className="inline-flex items-center gap-2 bg-gold-300/20 hover:bg-gold-300/40 text-obsidian border border-gold-500/40 px-4 py-2.5 rounded-xl text-xs font-bold transition"
                                    >
                                        <FaAward /> Certificate PDF
                                    </button>
                                    <Link
                                        to={`/verify/${certId}`}
                                        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline px-2"
                                    >
                                        <FaShieldAlt /> Verify
                                    </Link>
                                </>
                            )}
                            {booking.eventId?._id && (
                                <Link
                                    to={`/events/${booking.eventId._id}`}
                                    className="text-xs font-bold text-gray-500 hover:text-obsidian underline px-1"
                                >
                                    Event Page
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Perforated QR stub */}
                    <div className="relative md:w-52 bg-obsidian text-white p-6 flex flex-col items-center justify-center border-t-2 md:border-t-0 md:border-l-2 border-dashed border-white/25">
                        <div className="bg-white p-2.5 rounded-2xl shadow-xl mb-3">
                            <QRCodeSVG value={qrValue} size={116} level="M" fgColor="#0b0f19" />
                        </div>
                        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-gold-300">{ticketCode}</p>
                        <p className="text-[11px] text-gray-400 mt-1 text-center">Scan at venue entrance</p>
                    </div>
                </div>

                {/* Inline Rating Section */}
                {isConfirmed && (
                    <div className="border-t border-gray-100 bg-surface/80 px-6 py-4">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Rate:</span>
                                <div className="flex gap-0.5">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setRatingMap((prev) => ({ ...prev, [booking._id]: star }))}
                                            className={`text-xl leading-none transition ${Number(ratingMap[booking._id] || 0) >= star ? 'text-amber-400' : 'text-gray-300 hover:text-amber-300'}`}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <input
                                type="text"
                                maxLength="250"
                                value={reviewMap[booking._id] || ''}
                                onChange={(e) => setReviewMap((prev) => ({ ...prev, [booking._id]: e.target.value }))}
                                placeholder="Write a short review..."
                                className="flex-1 bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
                            />
                            <button
                                onClick={() => submitRating(booking._id)}
                                disabled={savingId === booking._id}
                                className="bg-obsidian hover:bg-black text-white px-4 py-2 text-xs font-bold rounded-xl transition shrink-0 disabled:opacity-60"
                            >
                                {savingId === booking._id ? 'Saving...' : (booking.rating ? 'Update' : 'Submit')}
                            </button>
                        </div>
                    </div>
                )}
            </article>
        );
    };

    return (
        <div className="max-w-5xl mx-auto">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-600">Digital Passes</p>
                        {isOfflineCopy && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">
                                <FaWifi /> Offline Mode
                            </span>
                        )}
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-obsidian tracking-tight">My Tickets</h1>
                </div>
                <Link to="/" className="text-sm font-bold text-gray-600 hover:text-obsidian underline">
                    Browse more events
                </Link>
            </div>

            {bookings.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-16 text-center shadow-sm">
                    <div className="w-16 h-16 rounded-2xl bg-obsidian text-gold-400 flex items-center justify-center text-2xl mx-auto mb-5">
                        <FaTicketAlt />
                    </div>
                    <h2 className="text-xl font-extrabold text-obsidian mb-2">No tickets yet</h2>
                    <p className="text-gray-500 mb-6">Book an event to unlock your QR boarding-pass e-ticket.</p>
                    <Link to="/" className="inline-block bg-obsidian hover:bg-black text-white font-bold px-7 py-3 rounded-xl transition">
                        Explore Events
                    </Link>
                </div>
            ) : (
                Object.entries(groups).map(([key, items]) => (
                    items.length > 0 && (
                        <section key={key} className="mb-10">
                            <h2 className="text-lg font-extrabold capitalize mb-4 text-obsidian flex items-center gap-2">
                                {key} Tickets
                                <span className="text-xs font-bold bg-obsidian text-gold-300 px-2.5 py-0.5 rounded-full">{items.length}</span>
                            </h2>
                            <div className="space-y-5">
                                {items.map(renderTicket)}
                            </div>
                        </section>
                    )
                ))
            )}
        </div>
    );
};

export default MyTickets;
