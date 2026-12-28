import React from 'react';

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const SEATS_PER_ROW = 8;

const getTier = (rowLetter) => {
    if (rowLetter === 'A' || rowLetter === 'B') return { label: 'VIP', className: 'border-gold-500/70 bg-gold-300/15 text-obsidian hover:bg-gold-300/40' };
    if (rowLetter === 'C' || rowLetter === 'D') return { label: 'Gold', className: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100' };
    return { label: 'Regular', className: 'border-gray-300 bg-white text-gray-800 hover:bg-gray-100' };
};

const SeatMapPicker = ({
    totalSeats = 48,
    bookedSeats = [],
    selectedSeats = [],
    maxSelectable = 10,
    onToggleSeat,
}) => {
    // Cap visual seat map at 64 seats (8 rows x 8 cols) for crisp UX
    const visualCount = Math.min(Math.max(Number(totalSeats || 40), 16), ROW_LETTERS.length * SEATS_PER_ROW);
    const numRows = Math.ceil(visualCount / SEATS_PER_ROW);
    const rows = ROW_LETTERS.slice(0, numRows);
    const bookedSet = new Set(bookedSeats.map((s) => String(s).toUpperCase()));
    const selectedSet = new Set(selectedSeats.map((s) => String(s).toUpperCase()));

    return (
        <div className="bg-surface border border-gray-200 rounded-2xl p-4 sm:p-5">
            {/* Stage curve */}
            <div className="mb-5 flex flex-col items-center">
                <div className="w-4/5 h-2 rounded-full bg-gradient-to-r from-obsidian via-gold-500 to-obsidian shadow-md" />
                <span className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.26em] text-gray-400">
                    Stage / Main Screen
                </span>
            </div>

            {/* Seat Grid */}
            <div className="overflow-x-auto pb-2">
                <div className="min-w-[320px] space-y-2.5">
                    {rows.map((rowLetter, rIdx) => {
                        const tier = getTier(rowLetter);
                        const isLastRow = rIdx === rows.length - 1;
                        const seatsInThisRow = isLastRow ? visualCount - rIdx * SEATS_PER_ROW : SEATS_PER_ROW;

                        return (
                            <div key={rowLetter} className="flex items-center justify-center gap-2">
                                <span className="w-5 text-xs font-extrabold text-gray-500 text-center shrink-0">
                                    {rowLetter}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    {Array.from({ length: seatsInThisRow }).map((_, cIdx) => {
                                        const seatId = `${rowLetter}${cIdx + 1}`;
                                        const isBooked = bookedSet.has(seatId);
                                        const isSelected = selectedSet.has(seatId);
                                        const aisleGap = cIdx === 4 ? 'ml-3' : '';

                                        let btnStyle = tier.className;
                                        if (isBooked) {
                                            btnStyle = 'border-red-200 bg-red-100 text-red-400 cursor-not-allowed line-through';
                                        } else if (isSelected) {
                                            btnStyle = 'border-obsidian bg-obsidian text-gold-300 shadow-md scale-105';
                                        }

                                        return (
                                            <button
                                                key={seatId}
                                                type="button"
                                                disabled={isBooked || (!isSelected && selectedSeats.length >= maxSelectable)}
                                                onClick={() => onToggleSeat(seatId)}
                                                title={isBooked ? `${seatId} — Booked` : `${seatId} (${tier.label})`}
                                                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border text-[10px] font-extrabold transition ${aisleGap} ${btnStyle} disabled:opacity-75`}
                                            >
                                                {cIdx + 1}
                                            </button>
                                        );
                                    })}
                                </div>
                                <span className="hidden sm:inline-block w-14 text-[9px] font-extrabold uppercase tracking-wider text-gray-400 text-right shrink-0">
                                    {tier.label}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Legend */}
            <div className="mt-4 pt-3 border-t border-gray-200 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-semibold text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded border border-gold-500/70 bg-gold-300/20" /> VIP (A–B)
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded border border-amber-300 bg-amber-50" /> Gold (C–D)
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded border border-gray-300 bg-white" /> Regular
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-obsidian border border-obsidian" /> Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-red-100 border border-red-200" /> Booked
                </span>
            </div>

            {selectedSeats.length > 0 && (
                <div className="mt-3 text-center text-xs font-bold text-obsidian bg-gold-300/20 border border-gold-500/30 rounded-xl py-2 px-3">
                    Selected Seats: <span className="font-extrabold">{selectedSeats.join(', ')}</span>
                </div>
            )}
        </div>
    );
};

export default SeatMapPicker;
