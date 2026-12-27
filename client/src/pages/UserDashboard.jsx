import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/axios';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaTicketAlt, FaTimesCircle, FaQrcode } from 'react-icons/fa';
import ConfirmModal from '../components/ConfirmModal';
import { DashboardSkeleton } from '../components/Skeletons';

const UserDashboard = () => {
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const [bookings, setBookings] = useState([]);
    const [wishlist, setWishlist] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }
        fetchBookings();
    }, [user, navigate]);

    const fetchBookings = async () => {
        try {
            const [bookingsRes, wishlistRes] = await Promise.all([
                api.get('/bookings/my'),
                api.get('/users/wishlist')
            ]);
            setBookings(bookingsRes.data);
            setWishlist(wishlistRes.data || []);
        } catch (error) {
            toast.error('Unable to load dashboard data');
        } finally {
            setLoading(false);
        }
    };

    const confirmCancelBooking = async () => {
        if (!cancelTarget) return;
        setCancelling(true);
        try {
            await api.delete(`/bookings/${cancelTarget._id}`);
            toast.success('Booking cancelled and seats restored.');
            setCancelTarget(null);
            fetchBookings();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error cancelling booking');
        } finally {
            setCancelling(false);
        }
    };

    if (loading) return <DashboardSkeleton />;

    return (
        <div className="max-w-6xl mx-auto">
            <ConfirmModal
                open={Boolean(cancelTarget)}
                title="Cancel Booking?"
                message={`Are you sure you want to cancel your booking for "${cancelTarget?.eventId?.title || 'this event'}"? Your reserved seats will be released.`}
                confirmText="Yes, Cancel Booking"
                loading={cancelling}
                onConfirm={confirmCancelBooking}
                onCancel={() => setCancelTarget(null)}
            />

            <div className="bg-[#0b0f19] text-white rounded-3xl shadow-xl p-6 sm:p-8 mb-8 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-5 relative overflow-hidden">
                <div className="absolute -top-20 -right-20 w-64 h-64 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="flex flex-col sm:flex-row items-center gap-4 relative z-10 text-center sm:text-left">
                    <div className="w-16 h-16 bg-gradient-to-br from-amber-300 to-amber-500 text-[#0b0f19] rounded-2xl flex items-center justify-center text-2xl font-extrabold uppercase shrink-0 shadow-lg">
                        {user?.name?.charAt(0)}
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300 mb-1">Member Portal</p>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Welcome back, {user?.name}</h1>
                    </div>
                </div>
                <Link
                    to="/my-tickets"
                    className="relative z-10 inline-flex items-center gap-2 bg-white text-[#0b0f19] hover:bg-amber-300 px-5 py-3 rounded-xl text-sm font-extrabold transition shadow-lg"
                >
                    <FaQrcode /> View My QR Tickets
                </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-gray-400 text-xs font-extrabold uppercase tracking-wider mb-2">Total Bookings</p>
                    <h3 className="text-3xl font-black text-gray-900">{bookings.length}</h3>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-gray-400 text-xs font-extrabold uppercase tracking-wider mb-2">Confirmed Passes</p>
                    <h3 className="text-3xl font-black text-emerald-600">{bookings.filter((b) => b.status === 'confirmed').length}</h3>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-gray-400 text-xs font-extrabold uppercase tracking-wider mb-2">Saved Wishlist</p>
                    <h3 className="text-3xl font-black text-amber-500">{wishlist.length}</h3>
                </div>
            </div>

            <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 flex items-center gap-2.5">
                    <FaTicketAlt className="text-amber-500" /> My Bookings
                </h2>
            </div>

            {bookings.length === 0 ? (
                <div className="bg-white rounded-3xl shadow-sm p-14 text-center border border-gray-100">
                    <div className="w-16 h-16 bg-[#0b0f19] text-amber-400 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl">
                        <FaTicketAlt />
                    </div>
                    <p className="text-lg font-bold text-gray-800 mb-2">You haven't booked any events yet</p>
                    <p className="text-sm text-gray-500 mb-6">Explore upcoming live events and grab your digital pass.</p>
                    <Link to="/" className="inline-block bg-gray-900 hover:bg-black text-white font-bold py-3 px-8 rounded-xl transition shadow-md">
                        Browse Events
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {bookings.map((booking) => (
                        <div key={booking._id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition border border-gray-100 flex flex-col">
                            <div className="p-6 flex-grow">
                                {booking.eventId ? (
                                    <>
                                        <div className="flex justify-between items-start gap-2 mb-4">
                                            <h3 className="text-lg font-extrabold text-gray-900 leading-snug">{booking.eventId.title}</h3>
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
                                                            : 'bg-gray-100 text-gray-700'
                                                    }`}>
                                                        {booking.paymentStatus.replace('_', ' ')}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-sm text-gray-500 space-y-1.5">
                                            <p><strong className="text-gray-700">Date:</strong> {new Date(booking.eventId.date).toLocaleDateString()}</p>
                                            <p><strong className="text-gray-700">Qty:</strong> {booking.quantity || 1} Pass{(booking.quantity || 1) > 1 ? 'es' : ''}</p>
                                            <p><strong className="text-gray-700">Amount:</strong> {booking.amount === 0 ? 'Free' : `₹${booking.amount}`}</p>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-red-500 italic text-sm">Event details unavailable (deleted)</p>
                                )}
                            </div>
                            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center gap-2">
                                {booking.eventId ? (
                                    <>
                                        <Link to={`/events/${booking.eventId._id}`} className="text-gray-900 font-bold text-xs hover:underline">
                                            View Event
                                        </Link>
                                        {booking.status !== 'cancelled' ? (
                                            <button
                                                onClick={() => setCancelTarget(booking)}
                                                className="text-red-600 font-bold text-xs hover:text-red-700 transition inline-flex items-center gap-1"
                                            >
                                                <FaTimesCircle /> Cancel
                                            </button>
                                        ) : (
                                            <span className="text-xs text-gray-400 italic">Cancelled</span>
                                        )}
                                    </>
                                ) : (
                                    <span className="w-full text-center text-xs text-gray-400 italic">Unavailable</span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default UserDashboard;
