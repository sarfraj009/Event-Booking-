import React, { useState, useEffect, useContext, useMemo } from 'react';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/axios';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    CartesianGrid,
} from 'recharts';
import { FaPlus, FaTimes, FaRupeeSign, FaTicketAlt, FaUsers, FaCalendarCheck, FaFileCsv, FaQrcode, FaCheckCircle, FaFire, FaTrophy } from 'react-icons/fa';
import ConfirmModal from '../components/ConfirmModal';
import { DashboardSkeleton } from '../components/Skeletons';

const CHART_COLORS = ['#0b0f19', '#d4af37', '#10b981', '#6366f1', '#f59e0b', '#ec4899'];

const AdminDashboard = () => {
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const [events, setEvents] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [organizers, setOrganizers] = useState([]);
    const [insights, setInsights] = useState({ occupancy: [], peakDays: [], peakHours: [], topAttendees: [], cancellationRate: 0 });
    const [loading, setLoading] = useState(true);

    const [showEventForm, setShowEventForm] = useState(false);
    const [formData, setFormData] = useState({
        title: '', description: '', date: '', location: '', category: '', totalSeats: '', ticketPrice: '', image: ''
    });
    const [imageFile, setImageFile] = useState(null);
    const [confirmState, setConfirmState] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);

    const analytics = useMemo(() => {
        const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
        const totalRevenue = bookings.reduce((sum, b) => {
            if (['paid', 'successful'].includes(b.paymentStatus) && b.status === 'confirmed') {
                return sum + Number(b.amount || 0);
            }
            return sum;
        }, 0);

        const confirmedUsers = new Set(
            confirmedBookings.filter((b) => b.userId?._id).map((b) => b.userId._id)
        ).size;

        // Revenue by Event (top 6)
        const revenueMap = {};
        confirmedBookings.forEach((b) => {
            if (!['paid', 'successful'].includes(b.paymentStatus)) return;
            const label = b.eventId?.title || 'Deleted Event';
            revenueMap[label] = (revenueMap[label] || 0) + Number(b.amount || 0);
        });
        const revenueByEvent = Object.entries(revenueMap)
            .filter(([, revenue]) => revenue > 0)
            .map(([name, revenue]) => ({
                name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
                fullName: name,
                revenue,
            }))
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 6);

        // Bookings by Category (donut chart)
        const categoryBookingMap = {};
        bookings.forEach((b) => {
            if (b.status === 'cancelled') return;
            const cat = b.eventId?.category || 'General';
            categoryBookingMap[cat] = (categoryBookingMap[cat] || 0) + 1;
        });
        const bookingsByCategory = Object.entries(categoryBookingMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        return {
            totalRevenue,
            totalBookings: bookings.length,
            confirmedUsers,
            confirmedBookings: confirmedBookings.length,
            pendingBookings: bookings.filter((b) => b.status === 'pending').length,
            cancelledBookings: bookings.filter((b) => b.status === 'cancelled').length,
            averageBookingValue: confirmedBookings.length ? totalRevenue / confirmedBookings.length : 0,
            revenueByEvent,
            bookingsByCategory,
        };
    }, [bookings, events]);

    useEffect(() => {
        if (!user || user.role !== 'admin') {
            navigate('/login');
            return;
        }
        fetchData();
    }, [user, navigate]);

    const fetchData = async () => {
        try {
            const [eventsRes, bookingsRes, organizersRes, insightsRes] = await Promise.all([
                api.get('/events?limit=100'),
                api.get('/bookings'),
                api.get('/users/organizers'),
                api.get('/bookings/insights').catch(() => ({ data: null }))
            ]);
            setEvents(Array.isArray(eventsRes.data) ? eventsRes.data : eventsRes.data.events || []);
            setBookings(bookingsRes.data);
            setOrganizers(organizersRes.data);
            if (insightsRes?.data) {
                setInsights(insightsRes.data);
            }
        } catch (error) {
            toast.error('Unable to load admin data');
        } finally {
            setLoading(false);
        }
    };

    const runConfirmedAction = async () => {
        if (!confirmState?.action) return;
        setActionLoading(true);
        try {
            await confirmState.action();
            setConfirmState(null);
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || confirmState.errorMsg || 'Action failed');
        } finally {
            setActionLoading(false);
        }
    };

    const toggleOrganizerApproval = async (organizer) => {
        try {
            await api.put(`/users/organizers/${organizer._id}/approval`, { approved: !organizer.organizerApproved });
            toast.success(organizer.organizerApproved ? 'Organizer approval revoked' : 'Organizer approved!');
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Unable to update organizer approval');
        }
    };

    const handleCreateEvent = async (e) => {
        e.preventDefault();
        const toastId = toast.loading('Publishing event...');
        try {
            const payload = new FormData();
            const imageUrl = formData.image?.trim();

            Object.entries(formData).forEach(([key, value]) => {
                if (key === 'image') return;
                if (value !== undefined && value !== null && value !== '') {
                    payload.append(key, value);
                }
            });

            if (imageFile) payload.append('image', imageFile);
            else if (imageUrl) payload.append('image', imageUrl);

            await api.post('/events', payload, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            setShowEventForm(false);
            setFormData({ title: '', description: '', date: '', location: '', category: '', totalSeats: '', ticketPrice: '', image: '' });
            setImageFile(null);
            toast.success('Event published!', { id: toastId });
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error creating event', { id: toastId });
        }
    };

    const handleDeleteEvent = (event) => {
        setConfirmState({
            title: 'Delete Event?',
            message: `"${event.title}" will be cancelled and removed from the public listing.`,
            confirmText: 'Delete Event',
            errorMsg: 'Error deleting event',
            action: async () => {
                await api.delete(`/events/${event._id}`);
                toast.success('Event deleted');
            },
        });
    };

    const handleDeleteOrganizer = (organizer) => {
        setConfirmState({
            title: 'Delete Organizer?',
            message: `Permanently delete "${organizer.name}" (${organizer.email}) from the database?`,
            confirmText: 'Delete Organizer',
            errorMsg: 'Error deleting organizer',
            action: async () => {
                await api.delete(`/users/organizers/${organizer._id}`);
                toast.success('Organizer deleted');
            },
        });
    };

    const handleConfirmBooking = async (id, paymentStatus) => {
        try {
            await api.put(`/bookings/${id}/confirm`, { paymentStatus });
            toast.success('Booking confirmed!');
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error confirming booking');
        }
    };

    const handleCancelBooking = (id) => {
        setConfirmState({
            title: 'Reject Booking?',
            message: 'Cancel this user\'s booking request? Reserved seats will be released if confirmed.',
            confirmText: 'Reject Booking',
            errorMsg: 'Error cancelling booking',
            action: async () => {
                await api.delete(`/bookings/${id}`);
                toast.success('Booking rejected');
            },
        });
    };

    const handleDeleteBookingPermanently = (id) => {
        setConfirmState({
            title: 'Delete Booking Permanently?',
            message: 'This booking record will be permanently removed from MongoDB and seats will be restored if confirmed.',
            confirmText: 'Delete Permanently',
            errorMsg: 'Error deleting booking',
            action: async () => {
                await api.delete(`/bookings/${id}/permanent`);
                toast.success('Booking deleted permanently');
            },
        });
    };

    const handleExportCSV = async (eventId = '', eventTitle = '') => {
        const toastId = toast.loading('Preparing attendance CSV...');
        try {
            const url = eventId ? `/bookings/export/csv?eventId=${eventId}` : '/bookings/export/csv';
            const { data } = await api.get(url, { responseType: 'blob' });
            const blobUrl = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = blobUrl;
            const slug = eventTitle
                ? eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
                : 'all-events';
            link.download = `eventora-attendance-${slug}.csv`;
            link.click();
            URL.revokeObjectURL(blobUrl);
            toast.success('Attendance CSV downloaded!', { id: toastId });
        } catch (error) {
            toast.error('Unable to export CSV', { id: toastId });
        }
    };

    if (loading) return <DashboardSkeleton />;

    return (
        <div className="max-w-7xl mx-auto">
            <ConfirmModal
                open={Boolean(confirmState)}
                title={confirmState?.title}
                message={confirmState?.message}
                confirmText={confirmState?.confirmText}
                loading={actionLoading}
                onConfirm={runConfirmedAction}
                onCancel={() => setConfirmState(null)}
            />

            {/* Header Banner */}
            <div className="relative bg-[#0b0f19] text-white rounded-3xl p-6 sm:p-8 mb-8 shadow-xl border border-white/10 overflow-hidden flex flex-col md:flex-row justify-between items-center gap-6 text-center md:text-left">
                <div className="absolute -top-24 -right-24 w-80 h-80 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300 mb-1.5">Control Center</p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-1">Admin Dashboard</h1>
                    <p className="text-gray-400 text-sm">Real-time revenue analytics, event publishing, and booking management.</p>
                </div>
                <div className="relative z-10 flex flex-wrap justify-center md:justify-end gap-2.5 w-full md:w-auto">
                    <Link
                        to="/check-in"
                        className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/15 font-bold py-3 px-4 rounded-xl text-sm transition"
                    >
                        <FaQrcode className="text-amber-300" /> Gate Check-In
                    </Link>
                    <button
                        type="button"
                        onClick={() => handleExportCSV()}
                        className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/15 font-bold py-3 px-4 rounded-xl text-sm transition"
                    >
                        <FaFileCsv className="text-emerald-400" /> Export CSV
                    </button>
                    <button
                        onClick={() => setShowEventForm(!showEventForm)}
                        className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[#0b0f19] font-extrabold py-3 px-5 rounded-xl text-sm hover:brightness-105 transition shadow-lg shadow-amber-500/20"
                    >
                        {showEventForm ? <><FaTimes /> Cancel</> : <><FaPlus /> New Event</>}
                    </button>
                </div>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
                {[
                    { label: 'Total Revenue', value: `₹${analytics.totalRevenue.toLocaleString()}`, icon: <FaRupeeSign />, accent: 'bg-emerald-50 text-emerald-600' },
                    { label: 'Total Bookings', value: analytics.totalBookings, icon: <FaTicketAlt />, accent: 'bg-indigo-50 text-indigo-600' },
                    { label: 'Confirmed Users', value: analytics.confirmedUsers, icon: <FaUsers />, accent: 'bg-amber-50 text-amber-600' },
                    { label: 'Events Live', value: events.length, icon: <FaCalendarCheck />, accent: 'bg-gray-100 text-gray-900' },
                ].map((stat) => (
                    <div key={stat.label} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-xs font-extrabold uppercase tracking-wider mb-1.5">{stat.label}</p>
                            <h3 className="text-3xl font-black text-gray-900 tracking-tight">{stat.value}</h3>
                        </div>
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg ${stat.accent}`}>
                            {stat.icon}
                        </div>
                    </div>
                ))}
            </div>

            {/* Interactive Charts */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_0.65fr] gap-6 mb-8">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-lg font-extrabold text-gray-900">Revenue by Event</h2>
                            <p className="text-xs text-gray-400 mt-0.5">Confirmed paid bookings (INR)</p>
                        </div>
                        <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full">
                            Avg ₹{Math.round(analytics.averageBookingValue).toLocaleString()}
                        </span>
                    </div>
                    {analytics.revenueByEvent.length === 0 ? (
                        <div className="h-64 flex items-center justify-center text-sm text-gray-400">No revenue data yet.</div>
                    ) : (
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={analytics.revenueByEvent} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        cursor={{ fill: '#f8fafc' }}
                                        contentStyle={{ background: '#0b0f19', border: '1px solid rgba(212,175,55,0.35)', borderRadius: 12, color: '#f8fafc', fontSize: 12, padding: '10px 14px' }}
                                        labelStyle={{ color: '#ffffff', fontWeight: 700, marginBottom: 4 }}
                                        itemStyle={{ color: '#fbbf24', fontWeight: 700 }}
                                        formatter={(value) => [`₹${Number(value).toLocaleString()}`, 'Revenue']}
                                        labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                                    />
                                    <Bar dataKey="revenue" fill="#0b0f19" radius={[8, 8, 0, 0]} maxBarSize={48} minPointSize={4} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
                    <div className="mb-4">
                        <h2 className="text-lg font-extrabold text-gray-900">Bookings by Category</h2>
                        <p className="text-xs text-gray-400 mt-0.5">{analytics.confirmedBookings} confirmed · {analytics.cancelledBookings} cancelled</p>
                    </div>
                    {analytics.bookingsByCategory.length === 0 ? (
                        <div className="h-64 flex items-center justify-center text-sm text-gray-400">No bookings yet.</div>
                    ) : (
                        <>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.bookingsByCategory}
                                            dataKey="value"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={48}
                                            outerRadius={76}
                                            paddingAngle={3}
                                        >
                                            {analytics.bookingsByCategory.map((entry, idx) => (
                                                <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{ background: '#0b0f19', border: '1px solid rgba(212,175,55,0.35)', borderRadius: 12, color: '#f8fafc', fontSize: 12, padding: '8px 12px' }}
                                            itemStyle={{ color: '#fbbf24', fontWeight: 700 }}
                                            formatter={(value, name) => [`${value} booking${value === 1 ? '' : 's'}`, name]}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2 justify-center">
                                {analytics.bookingsByCategory.map((entry, idx) => (
                                    <span key={entry.name} className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 bg-gray-50 px-2.5 py-1 rounded-full">
                                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                                        {entry.name} ({entry.value})
                                    </span>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Demand Insights & Top Attendees */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                {/* Peak Booking Days */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-5">
                        <div>
                            <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                                <FaFire className="text-amber-500 text-sm" /> Peak Booking Days
                            </h2>
                            <p className="text-xs text-gray-400 mt-0.5">Active bookings by weekday</p>
                        </div>
                        <span className="shrink-0 text-[11px] font-bold bg-red-50 text-red-600 px-2.5 py-1 rounded-full">
                            {insights.cancellationRate ?? 0}% cancel
                        </span>
                    </div>
                    {!insights.peakDays?.some((d) => d.bookings > 0) ? (
                        <div className="h-52 flex items-center justify-center text-sm text-gray-400">No peak day data yet.</div>
                    ) : (
                        <div className="h-52">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={insights.peakDays} margin={{ top: 6, right: 6, left: -18, bottom: 2 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                    <XAxis dataKey="day" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                    <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        cursor={{ fill: '#faf6eb' }}
                                        contentStyle={{ background: '#0b0f19', border: '1px solid rgba(212,175,55,0.35)', borderRadius: 12, color: '#f8fafc', fontSize: 12, padding: '8px 12px' }}
                                        labelStyle={{ color: '#ffffff', fontWeight: 700, marginBottom: 2 }}
                                        itemStyle={{ color: '#fbbf24', fontWeight: 700 }}
                                        formatter={(value) => [`${value} booking${value === 1 ? '' : 's'}`, 'Volume']}
                                    />
                                    <Bar dataKey="bookings" fill="#d4af37" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                {/* Event Occupancy % */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
                    <div className="mb-4">
                        <h2 className="text-lg font-extrabold text-gray-900">Event Occupancy %</h2>
                        <p className="text-xs text-gray-400 mt-0.5">Top filled events by booked seats</p>
                    </div>
                    {!insights.occupancy?.length ? (
                        <div className="flex-1 flex items-center justify-center text-sm text-gray-400">No occupancy data yet.</div>
                    ) : (
                        <div className="space-y-3.5 max-h-56 overflow-y-auto pr-1">
                            {insights.occupancy.map((item) => (
                                <div key={item.eventId}>
                                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                                        <span className="font-bold text-gray-800 truncate">{item.title}</span>
                                        <span className="shrink-0 font-extrabold text-[#0b0f19]">
                                            {item.occupancyPct}% <span className="font-medium text-gray-400">({item.booked}/{item.totalSeats})</span>
                                        </span>
                                    </div>
                                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-[#0b0f19] to-[#d4af37] transition-all duration-500"
                                            style={{ width: `${Math.max(item.occupancyPct, item.booked > 0 ? 4 : 0)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Top Repeat Attendees */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
                    <div className="mb-4">
                        <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                            <FaTrophy className="text-amber-500 text-sm" /> Top Attendees
                        </h2>
                        <p className="text-xs text-gray-400 mt-0.5">Repeat buyers & highest spend</p>
                    </div>
                    {!insights.topAttendees?.length ? (
                        <div className="flex-1 flex items-center justify-center text-sm text-gray-400">No attendee history yet.</div>
                    ) : (
                        <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                            {insights.topAttendees.map((att, idx) => {
                                const badgeClass = idx === 0
                                    ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#0b0f19]'
                                    : idx === 1
                                        ? 'bg-slate-200 text-slate-800'
                                        : idx === 2
                                            ? 'bg-orange-200 text-orange-900'
                                            : 'bg-gray-100 text-gray-600';
                                return (
                                    <div key={att.userId} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-gray-50/80 border border-gray-100">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-black ${badgeClass}`}>
                                                {idx + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-gray-900 truncate">{att.name}</p>
                                                <p className="text-[11px] text-gray-400 truncate">{att.email}</p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="text-xs font-black text-[#0b0f19]">{att.totalPasses} pass{att.totalPasses === 1 ? '' : 'es'}</p>
                                            <p className="text-[11px] font-semibold text-emerald-600">₹{Number(att.totalSpent || 0).toLocaleString()}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Create Event Form */}
            {showEventForm && (
                <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-100 mb-8">
                    <h2 className="text-xl font-extrabold mb-6 text-gray-900">Create New Event</h2>
                    <form onSubmit={handleCreateEvent} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <input required type="text" placeholder="Event Title" className="border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
                        <input required type="text" placeholder="Category (e.g., Technology, Music)" className="border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} />
                        <input required type="date" className="border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} />
                        <input required type="text" placeholder="Location" className="border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
                        <input required type="number" placeholder="Total Seats" className="border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.totalSeats} onChange={(e) => setFormData({ ...formData, totalSeats: e.target.value })} />
                        <input required type="number" placeholder="Ticket Price (0 for free)" className="border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.ticketPrice} onChange={(e) => setFormData({ ...formData, ticketPrice: e.target.value })} />
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input
                                type="file"
                                accept="image/*"
                                className="w-full border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition text-sm"
                                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                            />
                            <input
                                type="url"
                                placeholder="Or paste Event Image URL (Unsplash, etc.)"
                                className="w-full border border-gray-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none transition text-sm"
                                value={formData.image}
                                onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                            />
                        </div>
                        <textarea required placeholder="Event Description" className="border border-gray-200 px-4 py-3 rounded-xl md:col-span-2 h-32 focus:ring-2 focus:ring-gray-900 outline-none transition" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
                        <button type="submit" className="md:col-span-2 bg-[#0b0f19] text-white font-bold py-3.5 rounded-xl hover:bg-black transition shadow-md">
                            Publish Event
                        </button>
                    </form>
                </div>
            )}

            {/* Organizer Approvals */}
            <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-extrabold text-gray-900">Organizer Approvals</h2>
                    <span className="text-xs font-bold bg-amber-50 text-amber-700 px-3 py-1 rounded-full">
                        {organizers.filter((o) => !o.organizerApproved).length} pending
                    </span>
                </div>
                {organizers.length === 0 ? (
                    <p className="text-sm text-gray-500">No organizer applications yet.</p>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {organizers.map((organizer) => (
                            <div key={organizer._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <p className="font-bold text-gray-900">{organizer.name}</p>
                                    <p className="text-sm text-gray-500">{organizer.email}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        onClick={() => toggleOrganizerApproval(organizer)}
                                        className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                                            organizer.organizerApproved
                                                ? 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                        }`}
                                    >
                                        {organizer.organizerApproved ? 'Revoke Approval' : 'Approve Organizer'}
                                    </button>
                                    <button
                                        onClick={() => handleDeleteOrganizer(organizer)}
                                        className="rounded-xl px-4 py-2 text-xs font-bold border border-red-200 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* Events & Bookings Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Events Section */}
                <div className="flex flex-col">
                    <h2 className="text-xl font-extrabold mb-4 text-gray-900 flex items-center gap-2.5">
                        <span className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-900 text-white text-xs">{events.length}</span>
                        All Events
                    </h2>
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <ul className="divide-y divide-gray-100 max-h-[600px] overflow-y-auto">
                            {events.length === 0 ? (
                                <li className="p-8 text-gray-400 text-center text-sm">No events created yet.</li>
                            ) : (
                                events.map((event) => (
                                    <li key={event._id} className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-gray-50/70 transition">
                                        <div className="min-w-0">
                                            <h4 className="font-bold text-gray-900 truncate">{event.title}</h4>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {event.category} · {event.availableSeats}/{event.totalSeats} seats · {event.ticketPrice === 0 ? 'Free' : `₹${event.ticketPrice}`}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => handleExportCSV(event._id, event.title)}
                                                className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition"
                                            >
                                                <FaFileCsv /> CSV
                                            </button>
                                            <button
                                                onClick={() => handleDeleteEvent(event)}
                                                className="rounded-xl px-3.5 py-2 text-xs font-bold border border-red-200 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </li>
                                ))
                            )}
                        </ul>
                    </div>
                </div>

                {/* Bookings Section */}
                <div className="flex flex-col">
                    <h2 className="text-xl font-extrabold mb-4 text-gray-900 flex items-center gap-2.5">
                        <span className="flex items-center justify-center w-7 h-7 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">{bookings.length}</span>
                        Booking Requests
                    </h2>
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <ul className="divide-y divide-gray-100 max-h-[600px] overflow-y-auto">
                            {bookings.length === 0 ? (
                                <li className="p-8 text-gray-400 text-center text-sm">No bookings yet.</li>
                            ) : (
                                bookings.map((booking) => (
                                    <li
                                        key={booking._id}
                                        className={`p-5 hover:bg-gray-50/70 transition border-l-4 ${
                                            booking.status === 'pending'
                                                ? 'border-l-amber-400'
                                                : booking.status === 'confirmed'
                                                    ? 'border-l-emerald-500'
                                                    : 'border-l-red-400'
                                        }`}
                                    >
                                        <div className="flex justify-between items-start gap-3 mb-3">
                                            <h4 className="font-bold text-gray-900 text-base leading-tight">
                                                {booking.eventId?.title || 'Deleted Event'}
                                            </h4>
                                            <div className="flex flex-col gap-1 items-end shrink-0">
                                                <span className={`px-2.5 py-0.5 text-[10px] font-black rounded-full uppercase tracking-wider ${
                                                    booking.status === 'confirmed'
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : booking.status === 'cancelled'
                                                            ? 'bg-red-100 text-red-700'
                                                            : 'bg-amber-100 text-amber-700'
                                                }`}>
                                                    {booking.status}
                                                </span>
                                                {booking.status !== 'cancelled' && (
                                                    <span className={`px-2.5 py-0.5 text-[10px] font-black rounded-full uppercase tracking-wider ${
                                                        ['paid', 'successful'].includes(booking.paymentStatus)
                                                            ? 'bg-indigo-100 text-indigo-700'
                                                            : 'bg-gray-200 text-gray-700'
                                                    }`}>
                                                        {booking.paymentStatus.replace('_', ' ')}
                                                    </span>
                                                )}
                                                {booking.checkedIn && (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-black rounded-full uppercase tracking-wider bg-amber-100 text-amber-800">
                                                        <FaCheckCircle /> Checked In
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="bg-gray-50 rounded-xl p-3 mb-3 border border-gray-100 text-xs space-y-1.5 text-gray-600">
                                            <p><strong className="text-gray-800 uppercase mr-1">User:</strong> {booking.userId?.name} <span className="text-gray-400">({booking.userId?.email})</span></p>
                                            <p><strong className="text-gray-800 uppercase mr-1">Amount:</strong> {booking.amount === 0 ? 'Free' : `₹${booking.amount}`} · {booking.quantity || 1} pass{(booking.quantity || 1) > 1 ? 'es' : ''}{booking.discountPercent > 0 ? ` (${booking.discountPercent}% bundle off)` : ''}</p>
                                            {booking.selectedSeats?.length > 0 && (
                                                <p><strong className="text-gray-800 uppercase mr-1">Seats:</strong> {booking.selectedSeats.join(', ')}</p>
                                            )}
                                            {booking.teamName && (
                                                <p><strong className="text-gray-800 uppercase mr-1">Team:</strong> {booking.teamName}</p>
                                            )}
                                            <p><strong className="text-gray-800 uppercase mr-1">Date:</strong> {new Date(booking.bookedAt).toLocaleString()}</p>
                                            {booking.eventId && (
                                                <p className="pt-1.5 border-t border-gray-200">
                                                    <strong className="text-gray-800 uppercase mr-1">Seats:</strong>
                                                    <span className={`font-bold ${booking.eventId.availableSeats > 0 ? 'text-emerald-600' : 'text-red-500'}`}>{booking.eventId.availableSeats}</span> remaining of {booking.eventId.totalSeats}
                                                </p>
                                            )}
                                        </div>

                                        {booking.status === 'pending' && (
                                            <div className="flex flex-wrap gap-2 mb-2">
                                                <button onClick={() => handleConfirmBooking(booking._id, 'paid')} className="flex-1 min-w-[110px] bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 text-xs font-bold py-2 px-3 rounded-xl transition">
                                                    ✓ Approve as Paid
                                                </button>
                                                <button onClick={() => handleConfirmBooking(booking._id, 'not_paid')} className="flex-1 min-w-[110px] bg-gray-50 text-gray-700 hover:bg-gray-900 hover:text-white border border-gray-200 text-xs font-bold py-2 px-3 rounded-xl transition">
                                                    ✓ Approve Unpaid
                                                </button>
                                                <button onClick={() => handleCancelBooking(booking._id)} className="bg-red-50 text-red-600 hover:bg-red-500 hover:text-white border border-red-200 text-xs font-bold py-2 px-3 rounded-xl transition">
                                                    ✕ Reject
                                                </button>
                                            </div>
                                        )}

                                        <button
                                            onClick={() => handleDeleteBookingPermanently(booking._id)}
                                            className="w-full bg-red-50 text-red-600 hover:bg-red-600 hover:text-white border border-red-200 text-xs font-bold py-2 px-3 rounded-xl transition"
                                        >
                                            Delete Permanently
                                        </button>
                                    </li>
                                ))
                            )}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
