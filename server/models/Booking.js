const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    organizerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    quantity: { type: Number, default: 1, min: 1 },
    status: { type: String, enum: ['confirmed', 'cancelled', 'pending', 'completed'], default: 'pending' },
    paymentStatus: { type: String, enum: ['pending', 'successful', 'failed', 'refunded', 'not_paid', 'paid'], default: 'pending' },
    amount: { type: Number, required: true },
    originalAmount: { type: Number, default: null },
    discountPercent: { type: Number, default: 0 },
    bundleId: { type: String, default: null },
    ticketNumber: Number,
    selectedSeats: [{ type: String }],
    teamName: { type: String, default: '' },
    teamMembers: [{ type: String }],
    memberPasses: [{
        name: { type: String, default: '' },
        seat: { type: String, default: '' },
        passCode: { type: String, default: '' }
    }],
    paymentId: String,
    orderId: String,
    rating: { type: Number, min: 1, max: 5, default: null },
    review: { type: String, default: '' },
    checkedIn: { type: Boolean, default: false },
    checkedInAt: { type: Date, default: null },
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancellationDate: Date,
    bookedAt: { type: Date, default: Date.now }
}, { timestamps: true });

bookingSchema.index({ userId: 1, eventId: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
