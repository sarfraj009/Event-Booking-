const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const { sendBookingEmail } = require('../utils/email');

const emitSeatUpdate = async (req, eventId, extra = {}) => {
    try {
        const io = req.app?.get('io');
        if (!io) return;
        const event = await Event.findById(eventId).select('title totalSeats availableSeats');
        if (!event) return;
        const activeBookings = await Booking.find({
            eventId: event._id,
            status: { $in: ['confirmed', 'completed', 'pending'] },
            selectedSeats: { $exists: true, $ne: [] }
        }).select('selectedSeats');
        const bookedSeats = Array.from(
            new Set(activeBookings.flatMap((b) => Array.isArray(b.selectedSeats) ? b.selectedSeats : []))
        );
        io.emit('seatsUpdated', {
            eventId: String(event._id),
            eventTitle: event.title,
            totalSeats: event.totalSeats,
            availableSeats: event.availableSeats,
            bookedSeats,
            ...extra
        });
    } catch (err) {
        console.error('Socket emit error:', err.message);
    }
};

const normalizeSeats = (rawSeats) => {
    if (!Array.isArray(rawSeats)) return [];
    return Array.from(new Set(rawSeats.map((s) => String(s || '').trim().toUpperCase()).filter((s) => /^[A-Z]\d{1,2}$/.test(s))));
};

const buildMemberPasses = (ticketNumber, teamMembers, selectedSeats, fallbackName, quantity) => {
    const names = Array.isArray(teamMembers)
        ? teamMembers.map((m) => String(m || '').trim()).filter(Boolean)
        : [];
    if (names.length === 0 && selectedSeats.length === 0) return [];
    const total = Math.max(quantity, names.length);
    return Array.from({ length: total }).map((_, idx) => ({
        name: names[idx] || (idx === 0 ? fallbackName : `Member ${idx + 1}`),
        seat: selectedSeats[idx] || '',
        passCode: `EVT-${ticketNumber}-${idx + 1}`
    }));
};

const createConfirmedBooking = async ({ user, eventId, quantity, selectedSeats, teamName, teamMembers, bundleId = null, discountPercent = 0 }) => {
    const seats = normalizeSeats(selectedSeats);
    const qty = seats.length > 0 ? seats.length : Number(quantity || 1);

    const maxTicketsPerBooking = Number(process.env.MAX_TICKETS_PER_BOOKING || 50);
    if (!Number.isInteger(qty) || qty < 1 || qty > maxTicketsPerBooking) {
        const err = new Error(`Quantity must be a whole number between 1 and ${maxTicketsPerBooking}`);
        err.statusCode = 400;
        throw err;
    }

    const existingBooking = await Booking.findOne({
        userId: user.id,
        eventId,
        status: { $ne: 'cancelled' }
    });

    if (existingBooking && ['confirmed', 'completed'].includes(existingBooking.status)) {
        const err = new Error('You have already booked this event');
        err.statusCode = 400;
        throw err;
    }

    if (seats.length > 0) {
        const conflicting = await Booking.find({
            eventId,
            status: { $in: ['confirmed', 'completed', 'pending'] },
            selectedSeats: { $in: seats }
        }).select('selectedSeats');
        const taken = conflicting.flatMap((b) => b.selectedSeats || []).filter((s) => seats.includes(s));
        if (taken.length > 0) {
            const err = new Error(`Seat(s) already booked: ${Array.from(new Set(taken)).join(', ')}`);
            err.statusCode = 409;
            throw err;
        }
    }

    const seatCountToReserve = existingBooking && seats.length === 0 ? (existingBooking.quantity || qty) : qty;

    const updatedEvent = await Event.findOneAndUpdate(
        { _id: eventId, availableSeats: { $gte: seatCountToReserve } },
        { $inc: { availableSeats: -seatCountToReserve } },
        { new: true }
    );

    if (!updatedEvent) {
        const eventExists = await Event.exists({ _id: eventId });
        const err = new Error(eventExists ? 'Not enough seats available' : 'Event not found');
        err.statusCode = eventExists ? 409 : 404;
        throw err;
    }

    const originalAmount = updatedEvent.ticketPrice * seatCountToReserve;
    const finalAmount = Math.round(originalAmount * (1 - discountPercent / 100));
    const ticketNumber = existingBooking?.ticketNumber || Math.floor(100000 + Math.random() * 900000);
    const cleanTeamName = typeof teamName === 'string' ? teamName.trim().slice(0, 80) : '';
    const cleanMembers = Array.isArray(teamMembers)
        ? teamMembers.map((m) => String(m || '').trim().slice(0, 60)).filter(Boolean).slice(0, seatCountToReserve)
        : [];
    const memberPasses = buildMemberPasses(ticketNumber, cleanMembers, seats, user.name || 'Attendee', seatCountToReserve);

    try {
        let booking;
        if (existingBooking && existingBooking.status === 'pending') {
            existingBooking.status = 'confirmed';
            existingBooking.paymentStatus = 'successful';
            existingBooking.quantity = seatCountToReserve;
            existingBooking.originalAmount = originalAmount;
            existingBooking.discountPercent = discountPercent;
            existingBooking.amount = finalAmount;
            existingBooking.bundleId = bundleId;
            existingBooking.ticketNumber = ticketNumber;
            if (seats.length > 0) existingBooking.selectedSeats = seats;
            if (cleanTeamName) existingBooking.teamName = cleanTeamName;
            if (cleanMembers.length > 0) existingBooking.teamMembers = cleanMembers;
            if (memberPasses.length > 0) existingBooking.memberPasses = memberPasses;
            await existingBooking.save();
            booking = existingBooking;
        } else {
            booking = await Booking.create({
                userId: user.id,
                eventId,
                status: 'confirmed',
                organizerId: updatedEvent.createdBy,
                quantity: seatCountToReserve,
                originalAmount,
                discountPercent,
                amount: finalAmount,
                bundleId,
                paymentStatus: 'successful',
                ticketNumber,
                selectedSeats: seats,
                teamName: cleanTeamName,
                teamMembers: cleanMembers,
                memberPasses
            });
        }
        return { booking, updatedEvent, seatCountToReserve, isUpgrade: Boolean(existingBooking) };
    } catch (createError) {
        await Event.updateOne({ _id: eventId }, { $inc: { availableSeats: seatCountToReserve } });
        throw createError;
    }
};

exports.bookEvent = async (req, res) => {
    try {
        const { eventId, quantity = 1, selectedSeats = [], teamName = '', teamMembers = [] } = req.body;
        const { booking, updatedEvent, seatCountToReserve, isUpgrade } = await createConfirmedBooking({
            user: req.user,
            eventId,
            quantity,
            selectedSeats,
            teamName,
            teamMembers
        });

        emitSeatUpdate(req, eventId, { delta: -seatCountToReserve, action: 'booked' });

        res.status(isUpgrade ? 200 : 201).json({
            message: 'Booking confirmed!',
            booking,
            availableSeats: updatedEvent.availableSeats
        });
    } catch (error) {
        res.status(error.statusCode || 500).json({ message: error.message || 'Server Error' });
    }
};

exports.bookBundle = async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) {
        return res.status(400).json({ message: 'Your cart is empty.' });
    }

    // Deduplicate event IDs
    const seen = new Set();
    const uniqueItems = [];
    for (const item of items) {
        const id = String(item?.eventId || '');
        if (!mongoose.Types.ObjectId.isValid(id) || seen.has(id)) continue;
        seen.add(id);
        uniqueItems.push({
            eventId: id,
            quantity: Number(item?.quantity || 1),
            selectedSeats: Array.isArray(item?.selectedSeats) ? item.selectedSeats : [],
            teamName: item?.teamName || '',
            teamMembers: Array.isArray(item?.teamMembers) ? item.teamMembers : []
        });
    }

    if (uniqueItems.length === 0) {
        return res.status(400).json({ message: 'No valid events in cart.' });
    }

    const discountPercent = uniqueItems.length >= 3 ? 15 : uniqueItems.length === 2 ? 10 : 0;
    const bundleId = `BND-${Math.floor(100000 + Math.random() * 900000)}`;
    const created = [];

    try {
        for (const item of uniqueItems) {
            const result = await createConfirmedBooking({
                user: req.user,
                eventId: item.eventId,
                quantity: item.quantity,
                selectedSeats: item.selectedSeats,
                teamName: item.teamName,
                teamMembers: item.teamMembers,
                bundleId,
                discountPercent
            });
            created.push(result);
        }

        for (const resItem of created) {
            emitSeatUpdate(req, resItem.updatedEvent._id, { delta: -resItem.seatCountToReserve, action: 'bundle_booked' });
        }

        const totalOriginal = created.reduce((sum, r) => sum + (r.booking.originalAmount ?? r.booking.amount), 0);
        const totalPaid = created.reduce((sum, r) => sum + r.booking.amount, 0);

        res.status(201).json({
            message: discountPercent > 0
                ? `Bundle confirmed! You saved ${discountPercent}% (₹${totalOriginal - totalPaid}).`
                : 'Booking confirmed!',
            bundleId,
            discountPercent,
            totalOriginal,
            totalPaid,
            bookings: created.map((r) => r.booking)
        });
    } catch (error) {
        // Roll back any already-created bookings in this bundle
        for (const prev of created) {
            try {
                await Booking.findByIdAndDelete(prev.booking._id);
                await Event.updateOne({ _id: prev.updatedEvent._id }, { $inc: { availableSeats: prev.seatCountToReserve } });
            } catch {
                // Best-effort rollback
            }
        }
        res.status(error.statusCode || 500).json({ message: error.message || 'Bundle checkout failed' });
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

        if (wasConfirmed) {
            emitSeatUpdate(req, booking.eventId, { delta: booking.quantity || 1, action: 'cancelled' });
        }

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

        const wasConfirmed = booking.status === 'confirmed';
        const restoredEventId = booking.eventId;
        const restoredQty = booking.quantity || 1;
        await Booking.findByIdAndDelete(req.params.id);
        if (wasConfirmed) {
            emitSeatUpdate(req, restoredEventId, { delta: restoredQty, action: 'deleted' });
        }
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

exports.getDemandInsights = async (req, res) => {
    try {
        const [events, bookings] = await Promise.all([
            Event.find({ status: { $ne: 'cancelled' } }).select('title category totalSeats availableSeats ticketPrice'),
            Booking.find({}).populate('userId', 'name email').populate('eventId', 'title category')
        ]);

        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const dayCounts = dayNames.map((day) => ({ day, bookings: 0 }));
        const hourCounts = Array.from({ length: 24 }, (_, h) => ({
            hour: `${String(h).padStart(2, '0')}:00`,
            bookings: 0
        }));

        const attendeeMap = {};
        let cancelledCount = 0;

        bookings.forEach((b) => {
            if (b.status === 'cancelled') {
                cancelledCount += 1;
                return;
            }
            const dt = new Date(b.bookedAt || b.createdAt || Date.now());
            dayCounts[dt.getDay()].bookings += 1;
            hourCounts[dt.getHours()].bookings += 1;

            if (b.userId?._id) {
                const uid = String(b.userId._id);
                if (!attendeeMap[uid]) {
                    attendeeMap[uid] = {
                        userId: uid,
                        name: b.userId.name || 'User',
                        email: b.userId.email || '',
                        bookingsCount: 0,
                        totalPasses: 0,
                        totalSpent: 0
                    };
                }
                attendeeMap[uid].bookingsCount += 1;
                attendeeMap[uid].totalPasses += Number(b.quantity || 1);
                if (['paid', 'successful'].includes(b.paymentStatus)) {
                    attendeeMap[uid].totalSpent += Number(b.amount || 0);
                }
            }
        });

        const occupancy = events
            .map((e) => {
                const total = Math.max(1, Number(e.totalSeats || 1));
                const booked = Math.max(0, total - Number(e.availableSeats || 0));
                return {
                    eventId: e._id,
                    title: e.title,
                    category: e.category,
                    booked,
                    totalSeats: total,
                    occupancyPct: Math.min(100, Math.round((booked / total) * 100))
                };
            })
            .sort((a, b) => b.occupancyPct - a.occupancyPct || b.booked - a.booked)
            .slice(0, 8);

        const topAttendees = Object.values(attendeeMap)
            .sort((a, b) => b.totalPasses - a.totalPasses || b.totalSpent - a.totalSpent)
            .slice(0, 8);

        const cancellationRate = bookings.length > 0 ? Math.round((cancelledCount / bookings.length) * 100) : 0;

        res.json({
            occupancy,
            peakDays: dayCounts,
            peakHours: hourCounts.filter((h) => h.bookings > 0 || ['09:00', '12:00', '15:00', '18:00', '21:00'].includes(h.hour)),
            topAttendees,
            cancellationRate
        });
    } catch (error) {
        res.status(500).json({ message: 'Unable to load insights', error: error.message });
    }
};
