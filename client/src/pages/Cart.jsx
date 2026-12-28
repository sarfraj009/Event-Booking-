import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaShoppingBag, FaTrash, FaTag, FaArrowRight, FaQrcode } from 'react-icons/fa';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/axios';

const Cart = () => {
    const { items, removeItem, clearCart, summary } = useContext(CartContext);
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const [checkingOut, setCheckingOut] = useState(false);

    const handleCheckout = async () => {
        if (!user) {
            toast('Please sign in to checkout your bundle');
            navigate('/login');
            return;
        }
        setCheckingOut(true);
        try {
            const payload = {
                items: items.map((item) => ({
                    eventId: item.eventId,
                    quantity: item.selectedSeats?.length || Number(item.quantity || 1),
                    selectedSeats: item.selectedSeats || [],
                    teamName: item.teamName || '',
                    teamMembers: item.teamMembers || [],
                })),
            };
            const { data } = await api.post('/bookings/bundle', payload);
            toast.success(data.message || 'Bundle confirmed!');
            clearCart();
            navigate('/my-tickets');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bundle checkout failed');
        } finally {
            setCheckingOut(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-600 mb-1">Bundle Checkout</p>
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-obsidian tracking-tight">Your Event Cart</h1>
                </div>
                <Link to="/" className="text-sm font-bold text-gray-600 hover:text-obsidian underline">
                    Continue exploring
                </Link>
            </div>

            {items.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 p-16 text-center shadow-sm">
                    <div className="w-16 h-16 rounded-2xl bg-obsidian text-gold-400 flex items-center justify-center text-2xl mx-auto mb-5">
                        <FaShoppingBag />
                    </div>
                    <h2 className="text-xl font-extrabold text-obsidian mb-2">Your cart is empty</h2>
                    <p className="text-gray-500 mb-6 text-sm">Add 2 events for <strong>10% off</strong> or 3+ events for <strong>15% off</strong> automatically!</p>
                    <Link to="/" className="inline-block bg-obsidian text-white font-bold px-7 py-3 rounded-xl hover:bg-black transition">
                        Browse Events
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
                    <div className="space-y-4">
                        {/* Bundle promo banner */}
                        <div className="bg-obsidian text-white rounded-2xl p-4 border border-gold-500/30 flex items-center gap-3 text-sm">
                            <span className="w-9 h-9 rounded-xl bg-gold-500/20 text-gold-300 flex items-center justify-center shrink-0">
                                <FaTag />
                            </span>
                            <div>
                                {summary.discountPercent >= 15 ? (
                                    <p className="font-bold text-gold-300">Maximum 15% Bundle Discount Unlocked!</p>
                                ) : summary.discountPercent === 10 ? (
                                    <p className="font-bold text-gold-300">10% Bundle Discount Applied! Add 1 more event to unlock 15% off.</p>
                                ) : (
                                    <p className="font-semibold text-gray-200">Add 1 more event for <span className="text-gold-300 font-bold">10% off</span>, or 2 more for <span className="text-gold-300 font-bold">15% off</span>!</p>
                                )}
                            </div>
                        </div>

                        {items.map((item) => {
                            const qty = item.selectedSeats?.length || Number(item.quantity || 1);
                            const lineTotal = Number(item.ticketPrice || 0) * qty;
                            return (
                                <div key={item.eventId} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex gap-4 items-start">
                                    {item.image && (
                                        <img src={item.image} alt={item.title} className="w-20 h-20 rounded-xl object-cover shrink-0" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-gold-600">{item.category}</p>
                                        <h3 className="font-extrabold text-obsidian text-lg truncate">{item.title}</h3>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {qty} pass{qty > 1 ? 'es' : ''} · {item.ticketPrice === 0 ? 'Free' : `₹${item.ticketPrice} each`}
                                        </p>
                                        {item.selectedSeats?.length > 0 && (
                                            <p className="text-xs font-bold text-obsidian mt-1">Seats: {item.selectedSeats.join(', ')}</p>
                                        )}
                                        {item.teamName && (
                                            <p className="text-xs font-semibold text-amber-700 mt-0.5">Team: {item.teamName}</p>
                                        )}
                                    </div>
                                    <div className="text-right shrink-0 flex flex-col items-end gap-2">
                                        <p className="font-black text-obsidian text-lg">{lineTotal === 0 ? 'FREE' : `₹${lineTotal}`}</p>
                                        <button
                                            type="button"
                                            onClick={() => removeItem(item.eventId)}
                                            className="inline-flex items-center gap-1 text-xs font-bold text-red-500 hover:text-red-700 transition"
                                        >
                                            <FaTrash /> Remove
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Summary card */}
                    <div className="bg-white rounded-3xl border border-gray-100 shadow-lg p-6 sticky top-24">
                        <h2 className="text-lg font-extrabold text-obsidian mb-5">Order Summary</h2>
                        <div className="space-y-3 text-sm pb-5 border-b border-gray-100">
                            <div className="flex justify-between text-gray-600">
                                <span>Events</span>
                                <strong className="text-obsidian">{summary.count}</strong>
                            </div>
                            <div className="flex justify-between text-gray-600">
                                <span>Subtotal</span>
                                <strong className="text-obsidian">₹{summary.subtotal.toLocaleString()}</strong>
                            </div>
                            <div className="flex justify-between text-emerald-700">
                                <span>Bundle Discount ({summary.discountPercent}%)</span>
                                <strong>− ₹{summary.discountAmount.toLocaleString()}</strong>
                            </div>
                        </div>
                        <div className="flex justify-between items-center py-5">
                            <span className="text-sm font-bold text-gray-500 uppercase tracking-wider">Total</span>
                            <span className="text-3xl font-black text-obsidian">
                                {summary.total === 0 ? 'FREE' : `₹${summary.total.toLocaleString()}`}
                            </span>
                        </div>
                        <button
                            onClick={handleCheckout}
                            disabled={checkingOut}
                            className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-obsidian font-extrabold py-3.5 rounded-xl hover:brightness-105 transition shadow-lg shadow-gold-500/20 disabled:opacity-60"
                        >
                            {checkingOut ? 'Confirming Bundle...' : <>Checkout Bundle <FaArrowRight /></>}
                        </button>
                        <p className="mt-3 text-[11px] text-gray-400 text-center flex items-center justify-center gap-1">
                            <FaQrcode /> Instant confirmation + QR passes generated
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Cart;
