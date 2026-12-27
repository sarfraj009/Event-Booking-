import React from 'react';

export const EventCardSkeleton = () => (
    <div className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm">
        <div className="h-52 skeleton" />
        <div className="p-6 space-y-3">
            <div className="h-3 w-20 rounded-full skeleton" />
            <div className="h-6 w-4/5 rounded-lg skeleton" />
            <div className="h-4 w-32 rounded-lg skeleton" />
            <div className="h-4 w-2/3 rounded-lg skeleton" />
            <div className="h-4 w-1/2 rounded-lg skeleton" />
            <div className="pt-3">
                <div className="h-2 w-full rounded-full skeleton mb-3" />
                <div className="h-10 w-full rounded-xl skeleton" />
            </div>
        </div>
    </div>
);

export const EventsGridSkeleton = ({ count = 6 }) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
        {Array.from({ length: count }).map((_, i) => (
            <EventCardSkeleton key={i} />
        ))}
    </div>
);

export const TicketSkeleton = () => (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col sm:flex-row">
        <div className="p-6 flex-1 space-y-3">
            <div className="h-3 w-24 rounded-full skeleton" />
            <div className="h-6 w-3/4 rounded-lg skeleton" />
            <div className="h-4 w-1/2 rounded-lg skeleton" />
            <div className="h-4 w-1/3 rounded-lg skeleton" />
        </div>
        <div className="sm:w-44 h-40 sm:h-auto skeleton" />
    </div>
);

export const DashboardSkeleton = () => (
    <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-32 rounded-3xl skeleton" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 rounded-2xl skeleton" />
            ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-72 rounded-2xl skeleton" />
            <div className="h-72 rounded-2xl skeleton" />
        </div>
    </div>
);
