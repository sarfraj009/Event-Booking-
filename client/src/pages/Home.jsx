import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/axios';
import { AuthContext } from '../context/AuthContext';
import { EventsGridSkeleton } from '../components/Skeletons';
import { getHypeBadges } from '../components/CountdownAndBadges';
import { getSocket } from '../utils/socket';
import { FaCalendarAlt, FaMapMarkerAlt, FaSearch, FaBolt, FaQrcode, FaShieldAlt, FaHeart, FaArrowRight } from 'react-icons/fa';

const heroImage = 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1400&q=85';

const CATEGORIES = ['', 'Music', 'Technology', 'Business', 'Art', 'Workshop', 'Sports'];

const Home = () => {
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const [events, setEvents] = useState([]);
    const [wishlist, setWishlist] = useState([]);
    const [search, setSearch] = useState('');
    const [filters, setFilters] = useState({ category: '', free: '', sort: 'date' });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            fetchEvents();
        }, 300);
        return () => clearTimeout(timeoutId);
    }, [search, filters]);

    useEffect(() => {
        if (!user) {
            setWishlist([]);
            return;
        }
        const fetchWishlist = async () => {
            try {
                const { data } = await api.get('/users/wishlist');
                setWishlist(Array.isArray(data) ? data.map((item) => item._id || item) : []);
            } catch (error) {
                console.error('Error fetching wishlist', error);
            }
        };
        fetchWishlist();
    }, [user]);

    useEffect(() => {
        const socket = getSocket();
        if (!socket) return;
        const onSeatsUpdated = (payload) => {
            setEvents((prev) =>
                prev.map((ev) =>
                    ev._id === payload.eventId
                        ? { ...ev, availableSeats: payload.availableSeats }
                        : ev
                )
            );
        };
        socket.on('seatsUpdated', onSeatsUpdated);
        return () => {
            socket.off('seatsUpdated', onSeatsUpdated);
        };
    }, []);

    const fetchEvents = async () => {
        try {
            const params = new URLSearchParams({ search, sort: filters.sort, limit: '100' });
            if (filters.category) params.set('category', filters.category);
            if (filters.free) params.set('free', filters.free);
            const { data } = await api.get(`/events?${params.toString()}`);
            setEvents(Array.isArray(data) ? data : data.events || []);
        } catch (error) {
            toast.error('Unable to load events');
        } finally {
            setLoading(false);
        }
    };

    const toggleWishlist = async (eventId) => {
        if (!user) {
            toast('Please sign in to save events');
            navigate('/login');
            return;
        }

        try {
            const { data } = await api.post(`/users/wishlist/${eventId}`);
            if (data.isSaved) {
                setWishlist((prev) => [...prev, eventId]);
                toast.success('Saved to your wishlist');
            } else {
                setWishlist((prev) => prev.filter((id) => id !== eventId));
                toast('Removed from wishlist');
            }
        } catch (error) {
            toast.error('Unable to update wishlist');
        }
    };

    return (
        <div className="flex flex-col min-h-screen">
            {/* Luxury Hero Section */}
            <section className="relative bg-[#0b0f19] text-white rounded-[2rem] overflow-hidden mb-12 shadow-2xl border border-white/10">
                <img
                    src={heroImage}
                    alt="Event background"
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                    loading="eager"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19] via-[#0b0f19]/75 to-[#0b0f19]/45" />
                <div className="absolute -top-24 -right-24 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

                <div className="relative px-6 py-16 md:px-16 md:py-24 text-center flex flex-col items-center z-10">
                    <span className="inline-flex items-center gap-2 bg-white/10 text-amber-300 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-bold tracking-[0.18em] uppercase mb-7 border border-amber-300/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Curated Live Experiences
                    </span>

                    <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold mb-6 leading-[1.08] tracking-tight max-w-4xl">
                        Find Your Next{' '}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500">
                            Unforgettable
                        </span>{' '}
                        Moment
                    </h1>

                    <p className="text-gray-300 text-base md:text-lg mb-10 max-w-2xl mx-auto leading-relaxed">
                        Discover flagship tech summits, live concerts, and exclusive workshops. Book in one click with instant QR e-tickets.
                    </p>

                    <div className="w-full max-w-2xl mx-auto relative flex items-center shadow-2xl group">
                        <FaSearch className="absolute left-6 text-gray-400 text-lg group-focus-within:text-amber-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Search concerts, tech conferences, cities..."
                            className="w-full pl-14 pr-6 py-4 md:py-5 rounded-2xl text-base md:text-lg text-gray-900 bg-white/95 backdrop-blur-md border-2 border-transparent focus:border-amber-400 focus:outline-none transition-all placeholder-gray-400 font-medium shadow-xl"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {/* Quick category chips */}
                    <div className="mt-7 flex flex-wrap justify-center gap-2">
                        {CATEGORIES.map((cat) => {
                            const active = filters.category === cat;
                            return (
                                <button
                                    key={cat || 'all'}
                                    type="button"
                                    onClick={() => setFilters({ ...filters, category: cat })}
                                    className={`px-4 py-1.5 rounded-full text-xs font-bold tracking-wide transition border ${
                                        active
                                            ? 'bg-gradient-to-r from-amber-300 to-amber-500 text-[#0b0f19] border-amber-300 shadow-lg shadow-amber-500/20'
                                            : 'bg-white/10 text-gray-200 border-white/15 hover:bg-white/20 backdrop-blur-sm'
                                    }`}
                                >
                                    {cat || 'All Events'}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Value Props */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
                {[
                    {
                        icon: <FaBolt />,
                        title: 'Instant Confirmation',
                        desc: 'No waiting in approval queues — reserve your seats and get confirmed immediately.',
                    },
                    {
                        icon: <FaQrcode />,
                        title: 'QR Boarding-Pass Tickets',
                        desc: 'Every booking comes with a scannable digital ticket and luxury downloadable PDF.',
                    },
                    {
                        icon: <FaShieldAlt />,
                        title: 'Verified & Secure',
                        desc: 'Protected by JWT authentication, role-based access, and atomic seat reservation.',
                    },
                ].map((feature) => (
                    <div
                        key={feature.title}
                        className="bg-white p-7 rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300 flex items-start gap-5"
                    >
                        <div className="w-12 h-12 rounded-2xl bg-[#0b0f19] text-amber-400 flex items-center justify-center text-lg shrink-0 shadow-md">
                            {feature.icon}
                        </div>
                        <div>
                            <h3 className="text-lg font-extrabold text-gray-900 mb-1.5">{feature.title}</h3>
                            <p className="text-gray-500 text-sm leading-relaxed">{feature.desc}</p>
                        </div>
                    </div>
                ))}
            </section>

            {/* Events Header & Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-5 border-b border-gray-200">
                <div>
                    <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Upcoming Events</h2>
                    <p className="text-sm text-gray-500 mt-1">
                        {loading ? 'Discovering events...' : `${events.length} curated experience${events.length === 1 ? '' : 's'} available`}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    <select
                        value={filters.free}
                        onChange={(e) => setFilters({ ...filters, free: e.target.value })}
                        className="rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                    >
                        <option value="">All prices</option>
                        <option value="true">Free</option>
                        <option value="false">Paid</option>
                    </select>
                    <select
                        value={filters.sort}
                        onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                        className="rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                    >
                        <option value="date">Soonest</option>
                        <option value="popular">Most Popular</option>
                        <option value="priceAsc">Price: Low to High</option>
                        <option value="priceDesc">Price: High to Low</option>
                    </select>
                </div>
            </div>

            {loading ? (
                <EventsGridSkeleton count={6} />
            ) : events.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-16 text-center shadow-sm">
                    <p className="text-xl font-bold text-gray-800 mb-2">No events match your filters</p>
                    <p className="text-gray-500 mb-6">Try clearing your search or choosing a different category.</p>
                    <button
                        type="button"
                        onClick={() => {
                            setSearch('');
                            setFilters({ category: '', free: '', sort: 'date' });
                        }}
                        className="bg-gray-900 text-white font-bold px-6 py-2.5 rounded-xl hover:bg-black transition"
                    >
                        Reset Filters
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                    {events.map((event) => {
                        const pct = Math.min(100, Math.max(0, ((event.totalSeats - event.availableSeats) / Math.max(1, event.totalSeats)) * 100));
                        const soldOut = event.availableSeats <= 0;
                        return (
                            <article
                                key={event._id}
                                className="group bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col"
                            >
                                <div className="h-52 bg-gray-200 overflow-hidden relative">
                                    {event.image && event.image.trim() ? (
                                        <img
                                            src={event.image}
                                            alt={event.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                            loading="lazy"
                                            onError={(e) => {
                                                e.target.style.display = 'none';
                                                const fb = e.target.parentElement.querySelector('.fallback-image');
                                                if (fb) fb.style.display = 'flex';
                                            }}
                                        />
                                    ) : null}
                                    <div className={`w-full h-full items-center justify-center bg-[#0b0f19] text-amber-300/70 font-black uppercase tracking-widest text-2xl ${event.image && event.image.trim() ? 'hidden fallback-image' : 'flex'}`}>
                                        {event.category || 'Event'}
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
                                    <button
                                        type="button"
                                        onClick={() => toggleWishlist(event._id)}
                                        className={`absolute top-3.5 left-3.5 w-10 h-10 rounded-full flex items-center justify-center shadow-lg backdrop-blur-md transition ${
                                            wishlist.includes(event._id)
                                                ? 'bg-red-500 text-white scale-105'
                                                : 'bg-white/90 text-gray-700 hover:bg-white hover:text-red-500'
                                        }`}
                                        aria-label="Toggle wishlist"
                                    >
                                        <FaHeart />
                                    </button>
                                    <div className="absolute top-3.5 right-3.5 bg-[#0b0f19]/90 text-white backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-lg border border-white/15">
                                        {event.ticketPrice === 0 ? <span className="text-emerald-400">FREE</span> : <span className="text-amber-300">₹{event.ticketPrice}</span>}
                                    </div>
                                    <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2">
                                        <span className="bg-white/90 backdrop-blur-sm text-gray-900 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full">
                                            {event.category}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {getHypeBadges(event).slice(0, 1).map((badge) => (
                                                <span key={badge.label} className={`text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-full shadow-md ${badge.className}`}>
                                                    {badge.label}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="p-6 flex-grow flex flex-col">
                                    <h3 className="text-xl font-extrabold text-gray-900 mb-2 leading-snug group-hover:text-black line-clamp-2">
                                        {event.title}
                                    </h3>

                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-4 text-xs">
                                        <div className="flex leading-none">
                                            {Array.from({ length: 5 }, (_, idx) => (
                                                <span key={idx} className={idx < Math.round(Number(event.averageRating || 0)) ? 'text-amber-400' : 'text-gray-200'}>★</span>
                                            ))}
                                        </div>
                                        <span className="text-gray-700 font-bold whitespace-nowrap">
                                            {Number(event.averageRating || 0) > 0 ? Number(event.averageRating).toFixed(1) : 'New'}
                                        </span>
                                        <span className="text-gray-400 whitespace-nowrap">({event.ratingCount || 0})</span>
                                    </div>

                                    <div className="space-y-2 mb-5 text-gray-600 text-sm">
                                        <div className="flex items-center gap-2.5">
                                            <FaCalendarAlt className="text-amber-500 shrink-0" />
                                            <span className="truncate">{new Date(event.date).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
                                        </div>
                                        <div className="flex items-center gap-2.5">
                                            <FaMapMarkerAlt className="text-amber-500 shrink-0" />
                                            <span className="truncate">{event.location}</span>
                                        </div>
                                    </div>

                                    <div className="mt-auto pt-4 border-t border-gray-100">
                                        <div className="flex items-center justify-between text-xs mb-2">
                                            <span className={`font-bold ${soldOut ? 'text-red-500' : 'text-gray-700'}`}>
                                                {soldOut ? 'Sold Out' : `${event.availableSeats} seats left`}
                                            </span>
                                            <span className="text-gray-400">{Math.round(pct)}% booked</span>
                                        </div>
                                        <div className="w-full bg-gray-100 rounded-full h-1.5 mb-4 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${soldOut ? 'bg-red-500' : 'bg-gradient-to-r from-[#0b0f19] to-amber-500'}`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <Link
                                            to={`/events/${event._id}`}
                                            className="w-full inline-flex items-center justify-center gap-2 bg-gray-900 hover:bg-black text-white font-bold py-2.5 rounded-xl text-sm transition group-hover:shadow-lg"
                                        >
                                            View Details <FaArrowRight className="text-xs group-hover:translate-x-0.5 transition-transform" />
                                        </Link>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Footer */}
            <footer className="mt-20 pt-12 pb-8 border-t border-gray-200 text-center">
                <div className="flex justify-center items-center gap-2.5 mb-3">
                    <span className="w-8 h-8 rounded-lg bg-[#0b0f19] text-amber-400 flex items-center justify-center text-sm">
                        <FaQrcode />
                    </span>
                    <span className="text-xl font-extrabold text-gray-900 tracking-tight">Eventora</span>
                </div>
                <p className="text-gray-500 text-sm mb-5 max-w-md mx-auto">
                    Discover, book, and experience unforgettable live events with instant QR digital passes.
                </p>
                <div className="text-[11px] text-gray-400 font-bold uppercase tracking-[0.18em]">
                    &copy; {new Date().getFullYear()} Eventora Platform. All rights reserved.
                </div>
            </footer>
        </div>
    );
};

export default Home;
