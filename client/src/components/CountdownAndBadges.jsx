import React, { useEffect, useState } from 'react';
import { FaClock, FaFire } from 'react-icons/fa';

export const getHypeBadges = (event) => {
    const badges = [];
    const total = Math.max(1, Number(event?.totalSeats || 1));
    const available = Number(event?.availableSeats ?? total);
    const bookedPct = ((total - available) / total) * 100;

    if (available <= 0) {
        badges.push({ label: 'Sold Out', className: 'bg-red-600 text-white' });
        return badges;
    }
    if (available <= 10) {
        badges.push({ label: `Only ${available} left`, className: 'bg-red-500 text-white' });
    } else if (bookedPct >= 25) {
        badges.push({ label: 'Filling Fast', className: 'bg-amber-500 text-obsidian' });
    }
    if (Number(event?.ratingCount || 0) > 0 && Number(event?.averageRating || 0) >= 4) {
        badges.push({ label: 'Top Rated', className: 'bg-obsidian text-gold-300 border border-gold-500/40' });
    } else if (Number(event?.wishlistCount || 0) >= 1 || bookedPct >= 15) {
        badges.push({ label: 'Trending', className: 'bg-obsidian text-gold-300 border border-gold-500/40' });
    }
    return badges;
};

export const EventCountdown = ({ date }) => {
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);

    if (!date) return null;
    const diff = new Date(date).getTime() - now;

    if (diff <= 0) {
        const ended = diff < -6 * 60 * 60 * 1000;
        return (
            <div className="inline-flex items-center gap-2 bg-obsidian text-gold-300 border border-gold-500/30 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider mb-5">
                <FaClock /> {ended ? 'Event Concluded' : 'Happening Now'}
            </div>
        );
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    const blocks = [
        { label: 'Days', value: String(days).padStart(2, '0') },
        { label: 'Hrs', value: String(hours).padStart(2, '0') },
        { label: 'Min', value: String(minutes).padStart(2, '0') },
        { label: 'Sec', value: String(seconds).padStart(2, '0') },
    ];

    return (
        <div className="mb-6 bg-obsidian text-white rounded-2xl p-4 border border-gold-500/25 shadow-lg inline-flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-gold-300 text-xs font-extrabold uppercase tracking-[0.18em]">
                <FaFire className="text-gold-400" /> Starts In
            </div>
            <div className="flex items-center gap-2">
                {blocks.map((b) => (
                    <div key={b.label} className="bg-white/10 border border-white/10 rounded-xl px-3 py-1.5 text-center min-w-[52px]">
                        <div className="text-lg font-black text-white leading-tight tabular-nums">{b.value}</div>
                        <div className="text-[9px] font-bold uppercase tracking-wider text-gold-300/80">{b.label}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};
