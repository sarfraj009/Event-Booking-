import React, { createContext, useState, useEffect, useMemo } from 'react';

export const CartContext = createContext();

const STORAGE_KEY = 'eventora_cart_v1';

export const CartProvider = ({ children }) => {
    const [items, setItems] = useState(() => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch {
            // Ignore storage quota errors
        }
    }, [items]);

    const addItem = (entry) => {
        setItems((prev) => {
            const idx = prev.findIndex((i) => i.eventId === entry.eventId);
            if (idx >= 0) {
                const next = [...prev];
                next[idx] = { ...next[idx], ...entry };
                return next;
            }
            return [...prev, entry];
        });
    };

    const removeItem = (eventId) => {
        setItems((prev) => prev.filter((i) => i.eventId !== eventId));
    };

    const clearCart = () => setItems([]);

    const summary = useMemo(() => {
        const count = items.length;
        const discountPercent = count >= 3 ? 15 : count === 2 ? 10 : 0;
        const subtotal = items.reduce((sum, item) => {
            const qty = item.selectedSeats?.length || Number(item.quantity || 1);
            return sum + Number(item.ticketPrice || 0) * qty;
        }, 0);
        const discountAmount = Math.round((subtotal * discountPercent) / 100);
        const total = subtotal - discountAmount;
        return { count, discountPercent, subtotal, discountAmount, total };
    }, [items]);

    return (
        <CartContext.Provider value={{ items, addItem, removeItem, clearCart, summary }}>
            {children}
        </CartContext.Provider>
    );
};
