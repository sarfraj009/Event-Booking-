const Booking = require('../models/Booking');
const Event = require('../models/Event');
const { sendBookingEmail } = require('../utils/email');

exports.bookEvent = async (req, res) => {
    try {
        const { eventId, quantity = 1 } = req.body;
        const ticketQuantity = Number(quantity);

        const maxTicketsPerBooking = Number(process.env.MAX_TICKETS_PER_BOOKING || 50);
        if (!Number.isInteger(ticketQuantity) || ticketQuantity < 1 || ticketQuantity > maxTicketsPerBooking) {
            return res.status(400).json({ message: `Quantity must be a whole number between 1 and ${maxTicketsPerBooking}` });
        }

        const existingBooking = await Booking.findOne({
            userId: req.user.id,
            eventId,
            status: { $ne: 'cancelled' }
        });

        if (existingBooking && ['confirmed', 'completed'].includes(existingBooking.status)) {
            return res.status(400).json({ message: 'You have already booked this event' });
        }

        const seatCountToReserve = existingBooking ? (existingBooking.quantity || ticketQuantity) : ticketQuantity;

        const updatedEvent = await Event.findOneAndUpdate(
            { _id: eventId, availableSeats: { $gte: seatCountToReserve } },
            { $inc: { availableSeats: -seatCountToReserve } },
            { new: true }
        );

        if (!updatedEvent) {
            const eventExists = await Event.exists({ _id: eventId });
            if (!eventExists) return res.status(404).json({ message: 'Event not found' });
            return res.status(409).json({ message: 'Not enough seats available' });
        }

        try {
            let booking;
            if (existingBooking && existingBooking.status === 'pending') {
                existingBooking.status = 'confirmed';
                existingBooking.paymentStatus = 'successful';
                await existingBooking.save();
                booking = existingBooking;
            } else {
                booking = await Booking.create({
                    userId: req.user.id,
                    eventId,
                    status: 'confirmed',
                    organizerId: updatedEvent.createdBy,
                    quantity: seatCountToReserve,
                    amount: updatedEvent.ticketPrice * seatCountToReserve,
                    paymentStatus: 'successful',
                    ticketNumber: Math.floor(100000 + Math.random() * 900000)
                });
            }

            res.status(existingBooking ? 200 : 201).json({
                message: 'Booking confirmed!',
                booking,
                availableSeats: updatedEvent.availableSeats
            });
        } catch (createError) {
            await Event.updateOne({ _id: eventId }, { $inc: { availableSeats: seatCountToReserve } });
            throw createError;
        }
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.confirmBooking = async (req, res) => {
    try {
        const { paymentStatus } = req.body; // 'paid' or 'not_paid'
        const booking = await Booking.findById(req.params.id).populate('userId').populate('eventId');
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        if (req.user.role === 'organizer' && booking.eventId.createdBy?.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only confirm bookings for your own events' });
        }

        if (booking.status === 'confirmed') return res.status(400).json({ message: 'Booking is already confirmed' });

        const event = await Event.findByIdAndUpdate(
            booking.eventId._id,
            { $inc: { availableSeats: -(booking.quantity || 1) } },
            { new: true, runValidators: true }
        );
        if (!event || event.availableSeats < 0) {
            if (event) await Event.updateOne({ _id: event._id }, { $inc: { availableSeats: booking.quantity || 1 } });
            return res.status(409).json({ message: 'Not enough seats available to confirm this booking' });
        }

        booking.status = 'confirmed';
        booking.paymentStatus = paymentStatus === 'paid' ? 'successful' : (paymentStatus || booking.paymentStatus);
        await booking.save();

        // Send email on admin confirmation without blocking response
        sendBookingEmail(booking.userId.email, booking.userId.name, booking.eventId.title).catch(() => {});

        res.json({ message: 'Booking confirmed successfully', booking });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.getAllBookings = async (req, res) => {
    try {
        const bookings = await Booking.find()
            .populate('eventId')
            .populate('userId', 'name email')
            .sort({ createdAt: -1 });
        res.json(bookings);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.getMyBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({ userId: req.user.id }).populate('eventId').sort({ createdAt: -1 });
        res.json(bookings);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.cancelBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        if (booking.userId.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized' });
        }
        if (booking.status === 'cancelled') return res.status(400).json({ message: 'Already cancelled' });

        const wasConfirmed = booking.status === 'confirmed';

        booking.status = 'cancelled';
        await booking.save();

        // Only restore the seat if it was actually confirmed and deducted
        if (wasConfirmed) {
            const event = await Event.findById(booking.eventId);
            if (event) {
                event.availableSeats = Math.min(event.totalSeats, event.availableSeats + (booking.quantity || 1));
                await event.save();
            }
        }
        booking.cancellationDate = new Date();
        await booking.save();

        res.json({ message: 'Booking cancelled successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.deleteBooking = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can permanently delete bookings' });
        }

        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        if (booking.status === 'confirmed') {
            const event = await Event.findById(booking.eventId);
            if (event) {
                event.availableSeats = Math.min(event.totalSeats, event.availableSeats + (booking.quantity || 1));
                await event.save();
            }
        }

        await Booking.findByIdAndDelete(req.params.id);
        res.json({ message: 'Booking deleted permanently' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.cleanupCancelledBookings = async () => {
    try {
        const days = Number(process.env.CANCELLED_BOOKING_DELETE_DAYS || 7);
        const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

        const result = await Booking.deleteMany({
            status: 'cancelled',
            cancellationDate: { $lt: cutoffDate }
        });

        if (result.deletedCount > 0) {
            console.log(`Deleted ${result.deletedCount} cancelled booking(s) older than ${days} days`);
        } else {
            console.log(`Cleanup check complete: no cancelled booking older than ${days} days found.`);
        }
    } catch (error) {
        console.error('Cancelled booking cleanup failed:', error.message);
    }
};

exports.rateBooking = async (req, res) => {
    try {
        const { rating, review = '' } = req.body;
        const value = Number(rating);
        const reviewText = typeof review === 'string' ? review.trim().slice(0, 250) : '';

        if (!Number.isInteger(value) || value < 1 || value > 5) {
            return res.status(400).json({ message: 'Rating must be between 1 and 5' });
        }

        const booking = await Booking.findOne({ _id: req.params.id, userId: req.user._id });
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        if (!['confirmed', 'completed'].includes(booking.status)) {
            return res.status(400).json({ message: 'Only confirmed or completed bookings can be reviewed.' });
        }

        booking.rating = value;
        booking.review = reviewText;
        await booking.save();

        res.json({ message: 'Rating submitted successfully', booking });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

const mongoose = require('mongoose');

const parseTicketCodeInput = (rawInput) => {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) return { bookingId: null, ticketNumber: null };

    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
            const parsed = JSON.parse(trimmed);
            if (parsed.bookingId && mongoose.Types.ObjectId.isValid(parsed.bookingId)) {
                return { bookingId: parsed.bookingId, ticketNumber: null };
            }
            if (parsed.ticket) {
                return parseTicketCodeInput(String(parsed.ticket));
            }
        } catch {
            // Fall through to plain code parsing
        }
    }

    if (mongoose.Types.ObjectId.isValid(trimmed) && /^[0-9a-fA-F]{24}$/.test(trimmed)) {
        return { bookingId: trimmed, ticketNumber: null };
    }

    const evtMatch = trimmed.match(/^EVT-([0-9a-zA-Z]+)$/i);
    if (evtMatch) {
        const suffix = evtMatch[1];
        if (/^\d+$/.test(suffix)) {
            return { bookingId: null, ticketNumber: Number(suffix), idSuffix: suffix.toLowerCase() };
        }
        return { bookingId: null, ticketNumber: null, idSuffix: suffix.toLowerCase() };
    }

    if (/^\d{4,10}$/.test(trimmed)) {
        return { bookingId: null, ticketNumber: Number(trimmed), idSuffix: null };
    }

    return { bookingId: null, ticketNumber: null, idSuffix: trimmed.length >= 6 ? trimmed.toLowerCase() : null };
};

const escapeCsvField = (value) => {
    let str = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
};

exports.checkInBooking = async (req, res) => {
    try {
        const { code } = req.body;
        const parsed = parseTicketCodeInput(code);

        if (!parsed.bookingId && !parsed.ticketNumber && !parsed.idSuffix) {
            return res.status(400).json({ valid: false, status: 'invalid', message: 'Please enter a valid Pass ID (e.g. EVT-123456) or Booking ID.' });
        }

        let booking = null;
        if (parsed.bookingId) {
            booking = await Booking.findById(parsed.bookingId).populate('userId', 'name email').populate('eventId', 'title category date location createdBy');
        } else if (parsed.ticketNumber) {
            booking = await Booking.findOne({ ticketNumber: parsed.ticketNumber }).populate('userId', 'name email').populate('eventId', 'title category date location createdBy');
        }

        if (!booking && parsed.idSuffix) {
            const candidates = await Booking.find({})
                .populate('userId', 'name email')
                .populate('eventId', 'title category date location createdBy');
            booking = candidates.find((b) => String(b._id).toLowerCase().endsWith(parsed.idSuffix)) || null;
        }

        if (!booking) {
            return res.status(404).json({ valid: false, status: 'invalid', message: 'Ticket not found. Please check the Pass ID and try again.' });
        }

        if (req.user.role === 'organizer' && booking.eventId?.createdBy?.toString() !== req.user.id) {
            return res.status(403).json({ valid: false, status: 'forbidden', message: 'You can only check in attendees for your own events.' });
        }

        const ticketCode = `EVT-${booking.ticketNumber || String(booking._id).slice(-6).toUpperCase()}`;

        if (booking.status === 'cancelled') {
            return res.status(400).json({
                valid: false,
                status: 'cancelled',
                message: 'This ticket has been cancelled and cannot be used for entry.',
                ticketCode,
                booking
            });
        }

        if (booking.status === 'pending') {
            return res.status(400).json({
                valid: false,
                status: 'pending',
                message: 'This booking is still pending confirmation.',
                ticketCode,
                booking
            });
        }

        if (booking.checkedIn) {
            return res.status(409).json({
                valid: false,
                status: 'duplicate',
                message: `Duplicate scan! Already checked in at ${new Date(booking.checkedInAt).toLocaleString()}.`,
                ticketCode,
                checkedInAt: booking.checkedInAt,
                booking
            });
        }

        const updated = await Booking.findOneAndUpdate(
            { _id: booking._id, checkedIn: { $ne: true } },
            { checkedIn: true, checkedInAt: new Date(), checkedInBy: req.user._id },
            { new: true }
        )
            .populate('userId', 'name email')
            .populate('eventId', 'title category date location');

        if (!updated) {
            return res.status(409).json({
                valid: false,
                status: 'duplicate',
                message: 'Already checked in by another scanner!',
                ticketCode,
                booking
            });
        }

        res.json({
            valid: true,
            status: 'checked_in',
            message: 'Check-In Approved! Entry granted.',
            ticketCode,
            booking: updated
        });
    } catch (error) {
        res.status(500).json({ valid: false, status: 'error', message: 'Server Error', error: error.message });
    }
};

exports.getCheckInStats = async (req, res) => {
    try {
        const filter = { status: { $in: ['confirmed', 'completed'] } };
        if (req.user.role === 'organizer') {
            filter.organizerId = req.user._id;
        }
        if (req.query.eventId && mongoose.Types.ObjectId.isValid(req.query.eventId)) {
            filter.eventId = req.query.eventId;
        }

        const [totalConfirmed, checkedInCount, recentCheckIns] = await Promise.all([
            Booking.countDocuments(filter),
            Booking.countDocuments({ ...filter, checkedIn: true }),
            Booking.find({ ...filter, checkedIn: true })
                .populate('userId', 'name email')
                .populate('eventId', 'title category')
                .sort({ checkedInAt: -1 })
                .limit(12)
        ]);

        res.json({
            totalConfirmed,
            checkedInCount,
            pendingCheckInCount: Math.max(0, totalConfirmed - checkedInCount),
            recentCheckIns
        });
    } catch (error) {
        res.status(500).json({ message: 'Unable to load check-in stats', error: error.message });
    }
};

exports.exportBookingsCSV = async (req, res) => {
    try {
        const filter = {};
        let fileLabel = 'all-events';

        if (req.user.role === 'organizer') {
            filter.organizerId = req.user._id;
        }

        if (req.query.eventId) {
            if (!mongoose.Types.ObjectId.isValid(req.query.eventId)) {
                return res.status(400).json({ message: 'Invalid eventId' });
            }
            const event = await Event.findById(req.query.eventId).select('title createdBy');
            if (!event) return res.status(404).json({ message: 'Event not found' });
            if (req.user.role === 'organizer' && event.createdBy?.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to export this event' });
            }
            filter.eventId = event._id;
            fileLabel = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';
        }

        const bookings = await Booking.find(filter)
            .populate('userId', 'name email')
            .populate('eventId', 'title category date location')
            .sort({ createdAt: -1 });

        const header = [
            'Ticket Code',
            'Attendee Name',
            'Email',
            'Event Title',
            'Category',
            'Event Date',
            'Quantity',
            'Amount (INR)',
            'Booking Status',
            'Payment Status',
            'Checked In',
            'Check-In Time',
            'Booked At'
        ];

        const rows = bookings.map((b) => {
            const ticketCode = `EVT-${b.ticketNumber || String(b._id).slice(-6).toUpperCase()}`;
            return [
                ticketCode,
                b.userId?.name || 'Unknown',
                b.userId?.email || '',
                b.eventId?.title || 'Deleted Event',
                b.eventId?.category || '',
                b.eventId?.date ? new Date(b.eventId.date).toISOString() : '',
                b.quantity || 1,
                b.amount ?? 0,
                b.status || '',
                b.paymentStatus || '',
                b.checkedIn ? 'Yes' : 'No',
                b.checkedInAt ? new Date(b.checkedInAt).toISOString() : '',
                b.bookedAt ? new Date(b.bookedAt).toISOString() : ''
            ].map(escapeCsvField).join(',');
        });

        const csvContent = `\uFEFF${header.map(escapeCsvField).join(',')}\r\n${rows.join('\r\n')}`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename=eventora-attendance-${fileLabel}.csv`);
        res.status(200).send(csvContent);
    } catch (error) {
        res.status(500).json({ message: 'Unable to export CSV', error: error.message });
    }
};
