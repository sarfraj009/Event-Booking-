import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/axios';
import { getSocket } from '../utils/socket';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import SeatMapPicker from '../components/SeatMapPicker';
import { EventCountdown, getHypeBadges } from '../components/CountdownAndBadges';
import {
    FaCalendarAlt,
    FaMapMarkerAlt,
    FaChair,
    FaMoneyBillWave,
    FaHeart,
    FaShareAlt,
    FaCalendarPlus,
    FaQrcode,
    FaUsers,
    FaShoppingBag,
    FaBroadcastTower,
} from 'react-icons/fa';

const EventDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const { addItem } = useContext(CartContext);

    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [bookingLoading, setBookingLoading] = useState(false);
    const [wishlist, setWishlist] = useState(false);
    const [quantity, setQuantity] = useState(1);
    const [bookedSeats, setBookedSeats] = useState([]);
    const [selectedSeats, setSelectedSeats] = useState([]);
    const [showSeatMap, setShowSeatMap] = useState(true);
    const [isGroupMode, setIsGroupMode] = useState(false);
    const [teamName, setTeamName] = useState('');
    const [teamMembers, setTeamMembers] = useState(['']);
    const [livePulse, setLivePulse] = useState('');
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [myBooking, setMyBooking] = useState(null);
    const [userRating, setUserRating] = useState(0);
    const [userReview, setUserReview] = useState('');
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewError, setReviewError] = useState('');
    const [reviewSuccess, setReviewSuccess] = useState('');

    const fetchEvent = async () => {
        try {
            const [eventRes, seatsRes] = await Promise.all([
                api.get(`/events/${id}`),
                api.get(`/events/${id}/seats`).catch(() => ({ data: { bookedSeats: [] } })),
            ]);
            setEvent(eventRes.data);
            setBookedSeats(seatsRes.data?.bookedSeats || []);
        } catch {
            setError('Failed to load event details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEvent();
    }, [id]);

    // Real-time Socket.io live seat updates
    useEffect(() => {
        const socket = getSocket();
        if (!socket) return;

        const onSeatsUpdated = (payload) => {
            if (payload.eventId !== id) return;
            setEvent((prev) => (prev ? { ...prev, availableSeats: payload.availableSeats } : prev));
            if (Array.isArray(payload.bookedSeats)) {
                setBookedSeats(payload.bookedSeats);
                setSelectedSeats((prev) => prev.filter((s) => !payload.bookedSeats.includes(s)));
            }
            if (payload.delta < 0) {
                const count = Math.abs(payload.delta);
                setLivePulse(`Just booked! ${count} seat${count > 1 ? 's' : ''} reserved live`);
                setTimeout(() => setLivePulse(''), 4500);
            }
        };

        socket.on('seatsUpdated', onSeatsUpdated);
        return () => socket.off('seatsUpdated', onSeatsUpdated);
    }, [id]);

    useEffect(() => {
        if (!user) {
            setMyBooking(null);
            return;
        }
        const fetchUserData = async () => {
            try {
                const [wishlistRes, bookingsRes] = await Promise.all([
                    api.get('/users/wishlist'),
                    api.get('/bookings/my'),
                ]);
                setWishlist(Array.isArray(wishlistRes.data) ? wishlistRes.data.some((item) => (item._id || item) === id) : false);
                const match = Array.isArray(bookingsRes.data)
                    ? bookingsRes.data.find((b) => (b.eventId?._id || b.eventId) === id && b.status !== 'cancelled')
                    : null;
                setMyBooking(match || null);
                setUserRating(match?.rating || 0);
                setUserReview(match?.review || '');
            } catch (err) {
                console.error('Error fetching user event data', err);
            }
        };
        fetchUserData();
    }, [user, id]);

    // Keep team member inputs synced with effective ticket count
    const effectiveQty = selectedSeats.length > 0 ? selectedSeats.length : quantity;
    useEffect(() => {
        if (!isGroupMode) return;
        setTeamMembers((prev) => {
            const next = [...prev];
            while (next.length < effectiveQty) next.push('');
            return next.slice(0, effectiveQty);
        });
    }, [effectiveQty, isGroupMode]);

    const handleToggleSeat = (seatId) => {
        setSelectedSeats((prev) => {
            const exists = prev.includes(seatId);
            const next = exists ? prev.filter((s) => s !== seatId) : [...prev, seatId];
            if (next.length > 0) setQuantity(next.length);
            return next;
        });
    };

    const toggleWishlist = async () => {
        if (!user) {
            navigate('/login');
            return;
        }
        try {
            const { data } = await api.post(`/users/wishlist/${id}`);
            setWishlist(data.isSaved);
            toast.success(data.isSaved ? 'Saved to wishlist' : 'Removed from wishlist');
        } catch {
            toast.error('Unable to update wishlist');
        }
    };

    const handleShare = async () => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(window.location.href);
                toast.success('Event link copied!');
            }
        } catch {
            toast.error('Unable to copy link');
        }
    };

    const getGoogleCalendarUrl = () => {
        if (!event?.date) return '#';
        const start = new Date(event.date);
        const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
        const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        const params = new URLSearchParams({
            action: 'TEMPLATE',
            text: event.title || 'Eventora Event',
            dates: `${fmt(start)}/${fmt(end)}`,
            details: event.description || '',
            location: event.location || '',
        });
        return `https://calendar.google.com/calendar/render?${params.toString()}`;
    };

    const handleAddToCart = () => {
        if (!event) return;
        addItem({
            eventId: event._id,
            title: event.title,
            category: event.category,
            image: event.image,
            ticketPrice: event.ticketPrice,
            quantity: effectiveQty,
            selectedSeats,
            teamName: isGroupMode ? teamName.trim() : '',
            teamMembers: isGroupMode ? teamMembers.map((m) => m.trim()).filter(Boolean) : [],
        });
        toast.success('Added to bundle cart! Book 2+ events for 10–15% off.');
    };

    const handleBooking = async () => {
        if (!user) {
            navigate('/login');
            return;
        }
        setBookingLoading(true);
        setError('');
        setSuccessMsg('');

        try {
            const payload = {
                eventId: event._id,
                quantity: effectiveQty,
                selectedSeats,
                teamName: isGroupMode ? teamName.trim() : '',
                teamMembers: isGroupMode ? teamMembers.map((m) => m.trim()).filter(Boolean) : [],
            };
            const { data } = await api.post('/bookings', payload);
            setSuccessMsg(data?.message || 'Booking confirmed!');
            toast.success('Booking confirmed! Your QR pass is ready.');
            if (data?.booking) setMyBooking(data.booking);
            if (typeof data?.availableSeats === 'number') {
                setEvent((prev) => ({ ...prev, availableSeats: data.availableSeats }));
            }
            if (selectedSeats.length > 0) {
                setBookedSeats((prev) => Array.from(new Set([...prev, ...selectedSeats])));
                setSelectedSeats([]);
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Booking failed';
            setError(msg);
            toast.error(msg);
        } finally {
            setBookingLoading(false);
        }
    };

    const handleReviewSubmit = async (e) => {
        e.preventDefault();
        if (!myBooking?._id) return;
        if (!userRating) {
            setReviewSuccess('');
            setReviewError('Please select a star rating before submitting.');
            return;
        }
        setReviewLoading(true);
        setReviewError('');
        setReviewSuccess('');
        try {
            const { data } = await api.post(`/bookings/${myBooking._id}/rating`, {
                rating: userRating,
                review: userReview,
            });
            setMyBooking((prev) => ({ ...prev, ...data.booking }));
            setReviewSuccess('Thank you! Your review has been saved.');
            toast.success('Review published!');
            await fetchEvent();
        } catch (err) {
            setReviewError(err.response?.data?.message || 'Unable to submit review.');
        } finally {
            setReviewLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="max-w-5xl mx-auto mt-8 space-y-6">
                <div className="h-80 rounded-3xl skeleton" />
                <div className="h-64 rounded-3xl skeleton" />
            </div>
        );
    }
    if (error && !event) return <div className="text-center py-20 text-xl text-red-500">{error || 'Event not found'}</div>;

    const isSoldOut = event.availableSeats <= 0;
    const isAlreadyConfirmed = Boolean(myBooking && ['confirmed', 'completed'].includes(myBooking.status));
    const averageRating = Number(event.averageRating || 0);
    const reviewCount = Number(event.ratingCount || 0);
    const hypeBadges = getHypeBadges(event);

    const renderStars = (value) =>
        Array.from({ length: 5 }, (_, index) => (
            <span key={index} className={index < Math.round(value) ? 'text-amber-400' : 'text-gray-300'}>★</span>
        ));

    return (
        <div className="max-w-5xl mx-auto bg-white rounded-3xl shadow-2xl overflow-hidden mt-4 sm:mt-6 border border-gray-100">
            {event.image ? (
                <div className="relative h-72 sm:h-80 bg-obsidian overflow-hidden">
                    <img
                        src={event.image}
                        alt={event.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                            e.target.style.display = 'none';
                        }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-obsidian/70 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="bg-white/95 text-obsidian text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
                                {event.category}
                            </span>
                            {hypeBadges.map((badge) => (
                                <span key={badge.label} className={`text-[11px] font-extrabold uppercase tracking-wide px-3 py-1 rounded-full shadow-lg ${badge.className}`}>
                                    {badge.label}
                                </span>
                            ))}
                        </div>
                        <span className="inline-flex items-center gap-1.5 bg-obsidian/80 backdrop-blur-md text-emerald-300 border border-emerald-400/30 text-[11px] font-bold px-3 py-1 rounded-full">
                            <FaBroadcastTower className="animate-pulse" /> Live Seats
                        </span>
                    </div>
                </div>
            ) : (
                <div className="w-full h-64 bg-obsidian flex items-center justify-center text-gold-300/60 text-5xl font-black uppercase tracking-widest">
                    {event.category}
                </div>
            )}

            <div className="p-6 md:p-10">
                {livePulse && (
                    <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl px-4 py-2.5 text-sm font-bold flex items-center gap-2 animate-pulse">
                        <FaBroadcastTower className="text-amber-600" /> {livePulse}
                    </div>
                )}

                <div className="flex flex-col lg:flex-row justify-between items-start mb-8 gap-8">
                    {/* Left content */}
                    <div className="flex-1 min-w-0 w-full">
                        <div className="flex flex-wrap items-center gap-3 mb-3">
                            <button
                                type="button"
                                onClick={toggleWishlist}
                                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition ${wishlist ? 'bg-red-50 text-red-600 border-red-200' : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'}`}
                            >
                                <FaHeart className={wishlist ? 'text-red-500' : ''} />
                                {wishlist ? 'Saved' : 'Save'}
                            </button>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <div className="flex items-center gap-0.5 text-lg leading-none shrink-0">{renderStars(averageRating)}</div>
                                <span className="text-sm font-bold text-gray-800 whitespace-nowrap">
                                    {averageRating > 0 ? `${averageRating.toFixed(1)} / 5` : 'No ratings yet'}
                                </span>
                                <span className="text-xs text-gray-500 whitespace-nowrap">
                                    ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                                </span>
                            </div>
                        </div>

                        <h1 className="text-3xl sm:text-4xl font-extrabold text-obsidian mb-4 leading-tight">{event.title}</h1>
                        <EventCountdown date={event.date} />
                        <p className="text-gray-600 text-base sm:text-lg leading-relaxed mb-8">{event.description}</p>

                        {/* Interactive Seat Map Picker */}
                        {!isSoldOut && !isAlreadyConfirmed && (
                            <div className="mb-6">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-base font-extrabold text-obsidian flex items-center gap-2">
                                        <FaChair className="text-gold-500" /> Choose Your Seats
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={() => setShowSeatMap((prev) => !prev)}
                                        className="text-xs font-bold text-gold-600 hover:underline"
                                    >
                                        {showSeatMap ? 'Hide Map' : 'Show Seat Map'}
                                    </button>
                                </div>
                                {showSeatMap && (
                                    <SeatMapPicker
                                        totalSeats={event.totalSeats}
                                        bookedSeats={bookedSeats}
                                        selectedSeats={selectedSeats}
                                        maxSelectable={Math.min(event.availableSeats, 12)}
                                        onToggleSeat={handleToggleSeat}
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    {/* Right Booking Card */}
                    <div className="bg-surface p-6 rounded-2xl border border-gray-200/80 w-full lg:w-[340px] shrink-0 shadow-sm">
                        <h3 className="text-lg font-extrabold text-obsidian mb-5">Booking Details</h3>

                        <div className="space-y-4 mb-6">
                            <div className="flex items-center gap-3.5 text-gray-600">
                                <div className="w-10 h-10 rounded-xl bg-obsidian text-gold-400 flex items-center justify-center shrink-0">
                                    <FaMoneyBillWave />
                                </div>
                                <div>
                                    <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Ticket Price</p>
                                    <p className="font-extrabold text-obsidian text-lg">
                                        {event.ticketPrice === 0 ? <span className="text-emerald-600">Free</span> : `₹${event.ticketPrice}`}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5 text-gray-600">
                                <div className="w-10 h-10 rounded-xl bg-obsidian text-gold-400 flex items-center justify-center shrink-0">
                                    <FaChair />
                                </div>
                                <div>
                                    <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Live Availability</p>
                                    <p className="font-extrabold text-obsidian">
                                        <span className={event.availableSeats < 10 ? 'text-red-500' : 'text-emerald-600'}>{event.availableSeats}</span> / {event.totalSeats}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5 text-gray-600">
                                <div className="w-10 h-10 rounded-xl bg-obsidian text-gold-400 flex items-center justify-center shrink-0">
                                    <FaCalendarAlt />
                                </div>
                                <div>
                                    <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Date</p>
                                    <p className="font-bold text-obsidian text-sm">{new Date(event.date).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5 text-gray-600">
                                <div className="w-10 h-10 rounded-xl bg-obsidian text-gold-400 flex items-center justify-center shrink-0">
                                    <FaMapMarkerAlt />
                                </div>
                                <div>
                                    <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Location</p>
                                    <p className="font-bold text-obsidian text-sm">{event.location}</p>
                                </div>
                            </div>
                        </div>

                        {!isSoldOut && !isAlreadyConfirmed && (
                            <>
                                {/* Quantity control (when no seats manually picked) */}
                                <div className="mb-4">
                                    <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">
                                        {selectedSeats.length > 0 ? `Seats Selected (${selectedSeats.join(', ')})` : 'Tickets'}
                                    </label>
                                    <div className="flex items-center gap-2.5">
                                        <button
                                            type="button"
                                            disabled={selectedSeats.length > 0}
                                            onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                                            className="w-10 h-10 rounded-xl border border-gray-300 bg-white text-xl font-bold text-obsidian hover:bg-gray-100 transition disabled:opacity-40"
                                        >
                                            −
                                        </button>
                                        <div className="flex-1 bg-white border border-gray-300 rounded-xl py-2 text-center text-lg font-extrabold text-obsidian">
                                            {effectiveQty}
                                        </div>
                                        <button
                                            type="button"
                                            disabled={selectedSeats.length > 0}
                                            onClick={() => setQuantity((prev) => Math.min(Math.min(event.availableSeats, 50), prev + 1))}
                                            className="w-10 h-10 rounded-xl border border-gray-300 bg-white text-xl font-bold text-obsidian hover:bg-gray-100 transition disabled:opacity-40"
                                        >
                                            +
                                        </button>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-xs font-bold">
                                        <span className="text-gray-500">Total Amount</span>
                                        <span className="text-obsidian">{event.ticketPrice === 0 ? 'FREE' : `₹${(event.ticketPrice * effectiveQty).toLocaleString()}`}</span>
                                    </div>
                                </div>

                                {/* Group / Team Pass Toggle */}
                                <div className="mb-4 bg-white border border-gray-200 rounded-xl p-3">
                                    <label className="flex items-center justify-between cursor-pointer">
                                        <span className="text-xs font-extrabold text-obsidian inline-flex items-center gap-1.5">
                                            <FaUsers className="text-gold-500" /> Group / Team Pass
                                        </span>
                                        <input
                                            type="checkbox"
                                            checked={isGroupMode}
                                            onChange={(e) => setIsGroupMode(e.target.checked)}
                                            className="accent-obsidian w-4 h-4"
                                        />
                                    </label>
                                    {isGroupMode && (
                                        <div className="mt-3 space-y-2">
                                            <input
                                                type="text"
                                                placeholder="Team / Group Name"
                                                value={teamName}
                                                onChange={(e) => setTeamName(e.target.value)}
                                                className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-gold-500"
                                            />
                                            {teamMembers.map((member, idx) => (
                                                <input
                                                    key={idx}
                                                    type="text"
                                                    placeholder={`Member ${idx + 1} name${selectedSeats[idx] ? ` (Seat ${selectedSeats[idx]})` : ''}`}
                                                    value={member}
                                                    onChange={(e) => {
                                                        const next = [...teamMembers];
                                                        next[idx] = e.target.value;
                                                        setTeamMembers(next);
                                                    }}
                                                    className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-gold-500"
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        <button
                            onClick={handleBooking}
                            disabled={isSoldOut || bookingLoading || isAlreadyConfirmed}
                            className={`w-full py-3.5 px-6 rounded-xl font-extrabold text-base transition shadow-lg ${
                                isAlreadyConfirmed
                                    ? 'bg-emerald-600 text-white cursor-default'
                                    : isSoldOut
                                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                        : 'bg-obsidian hover:bg-black text-white hover:shadow-xl'
                            }`}
                        >
                            {bookingLoading ? 'Processing...' : (isAlreadyConfirmed ? '✓ Booking Confirmed' : (isSoldOut ? 'Sold Out' : 'Confirm Registration'))}
                        </button>

                        {!isSoldOut && !isAlreadyConfirmed && (
                            <button
                                type="button"
                                onClick={handleAddToCart}
                                className="mt-2.5 w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-gold-300/30 to-gold-500/20 hover:from-gold-300/50 hover:to-gold-500/30 text-obsidian border border-gold-500/40 font-extrabold py-2.5 px-4 rounded-xl text-xs transition"
                            >
                                <FaShoppingBag /> Add to Bundle Cart (Save up to 15%)
                            </button>
                        )}

                        {isAlreadyConfirmed && (
                            <Link
                                to="/my-tickets"
                                className="mt-3 w-full inline-flex items-center justify-center gap-2 bg-gold-300/20 hover:bg-gold-300/35 text-obsidian border border-gold-500/40 font-extrabold py-2.5 px-4 rounded-xl text-sm transition"
                            >
                                <FaQrcode /> View QR Boarding Pass
                            </Link>
                        )}

                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={handleShare}
                                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-xl py-2 px-3 text-xs font-bold transition"
                            >
                                <FaShareAlt /> Share
                            </button>
                            <a
                                href={getGoogleCalendarUrl()}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-xl py-2 px-3 text-xs font-bold transition"
                            >
                                <FaCalendarPlus /> Calendar
                            </a>
                        </div>

                        {error && <p className="text-red-500 mt-4 text-center font-medium bg-red-50 p-2 rounded-xl text-xs">{error}</p>}
                        {successMsg && <p className="text-emerald-700 mt-4 text-center font-medium bg-emerald-50 p-2 rounded-xl text-xs">{successMsg}</p>}
                    </div>
                </div>

                {/* Reviews & Ratings */}
                <div className="mt-8 border-t border-gray-100 pt-8">
                    <h2 className="text-2xl font-extrabold text-obsidian mb-5">Reviews & Ratings</h2>

                    {myBooking && ['confirmed', 'completed'].includes(myBooking.status) ? (
                        <form onSubmit={handleReviewSubmit} className="bg-surface border border-gray-200 rounded-2xl p-5 mb-6">
                            <p className="text-sm font-extrabold text-obsidian mb-2">
                                {myBooking.rating ? 'Update your review' : 'Rate this event'}
                            </p>
                            <div className="flex items-center gap-1 mb-3">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => setUserRating(star)}
                                        aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                                        className={`text-2xl leading-none transition ${userRating >= star ? 'text-amber-400' : 'text-gray-300 hover:text-amber-300'}`}
                                    >
                                        ★
                                    </button>
                                ))}
                            </div>
                            <textarea
                                rows="3"
                                maxLength="250"
                                value={userReview}
                                onChange={(e) => setUserReview(e.target.value)}
                                placeholder="Share your experience with other attendees..."
                                className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gold-500 bg-white"
                            />
                            <div className="flex flex-wrap items-center gap-3 mt-3">
                                <button
                                    type="submit"
                                    disabled={reviewLoading}
                                    className="bg-obsidian text-white px-5 py-2.5 text-sm font-bold rounded-xl hover:bg-black transition disabled:opacity-60"
                                >
                                    {reviewLoading ? 'Saving...' : (myBooking.rating ? 'Update Review' : 'Submit Review')}
                                </button>
                                {reviewError && <p className="text-sm text-red-600">{reviewError}</p>}
                                {reviewSuccess && <p className="text-sm text-emerald-600">{reviewSuccess}</p>}
                            </div>
                        </form>
                    ) : myBooking?.status === 'pending' ? (
                        <p className="text-sm text-gray-600 bg-surface border border-gray-200 rounded-xl p-4 mb-6">
                            Your booking is pending confirmation. Once confirmed, you can rate and review this event here.
                        </p>
                    ) : (
                        <p className="text-sm text-gray-500 mb-6">
                            Only attendees with a confirmed booking can submit a review.
                        </p>
                    )}

                    {(!event.reviews || event.reviews.length === 0) ? (
                        <p className="text-gray-500 text-sm">No reviews yet. Be the first to rate this event.</p>
                    ) : (
                        <div className="space-y-3">
                            {event.reviews.map((review) => (
                                <div key={review.id} className="bg-surface border border-gray-100 rounded-2xl p-4">
                                    <div className="flex items-center justify-between gap-3 mb-1.5">
                                        <p className="font-extrabold text-obsidian text-sm">{review.userName}</p>
                                        <div className="flex items-center gap-0.5 text-sm leading-none shrink-0">{renderStars(review.rating)}</div>
                                    </div>
                                    <p className="text-gray-600 text-sm">{review.review || 'No comment added.'}</p>
                                    <p className="mt-2 text-[10px] uppercase tracking-wider text-gray-400">
                                        {new Date(review.createdAt).toLocaleDateString()}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EventDetail;
