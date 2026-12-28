const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const Booking = require('../models/Booking');

exports.downloadTicket = async (req, res) => {
    try {
        const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.id })
            .populate('eventId')
            .populate('userId', 'name email');
        if (!booking || !booking.eventId) {
            return res.status(404).json({ message: 'Ticket not found' });
        }

        const ticketCode = `EVT-${booking.ticketNumber || String(booking._id).slice(-6).toUpperCase()}`;
        const qrPayload = JSON.stringify({
            ticket: ticketCode,
            bookingId: String(booking._id),
            event: booking.eventId.title,
            attendee: booking.userId?.name || 'Guest',
            qty: booking.quantity || 1,
            status: booking.status
        });
        const qrBuffer = await QRCode.toBuffer(qrPayload, {
            type: 'png',
            width: 240,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' }
        });

        const doc = new PDFDocument({ size: 'A5', margin: 0 });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=${ticketCode}.pdf`);
        doc.pipe(res);

        // Dark luxury header band
        doc.rect(0, 0, doc.page.width, 108).fill('#0b0f19');
        doc.rect(0, 105, doc.page.width, 3).fill('#d4af37');

        doc.fillColor('#d4af37').fontSize(9).text('OFFICIAL E-TICKET', 32, 24, { characterSpacing: 2 });
        doc.fillColor('#ffffff').fontSize(24).text('EVENTORA', 32, 40);
        doc.fillColor('#9ca3af').fontSize(10).text(ticketCode, 32, 74);

        // Status pill
        const statusText = String(booking.status || 'confirmed').toUpperCase();
        const badgeColor = booking.status === 'confirmed' ? '#10b981' : booking.status === 'cancelled' ? '#ef4444' : '#f59e0b';
        doc.roundedRect(doc.page.width - 122, 40, 90, 24, 12).fill(badgeColor);
        doc.fillColor('#ffffff').fontSize(9).text(statusText, doc.page.width - 122, 48, { width: 90, align: 'center' });

        // Event details
        doc.fillColor('#111827').fontSize(18).text(booking.eventId.title, 32, 130, { width: doc.page.width - 64 });
        doc.fillColor('#6b7280').fontSize(10).text(String(booking.eventId.category || 'EVENT').toUpperCase(), 32, doc.y + 4, { characterSpacing: 1 });

        const infoTop = doc.y + 18;
        const leftX = 32;
        const rightX = doc.page.width / 2 + 8;

        const drawField = (label, value, x, y, width = 165) => {
            doc.fillColor('#9ca3af').fontSize(8).text(label.toUpperCase(), x, y, { width, characterSpacing: 1 });
            doc.fillColor('#111827').fontSize(10.5).text(value, x, y + 11, { width, ellipsis: true, lineBreak: false });
        };

        drawField('Date & Time', new Date(booking.eventId.date).toLocaleString(), leftX, infoTop);
        drawField('Venue', booking.eventId.location || 'TBA', rightX, infoTop);
        drawField('Attendee', booking.userId?.name || 'Guest', leftX, infoTop + 38);
        drawField('Tickets', `${booking.quantity || 1} Pass${(booking.quantity || 1) > 1 ? 'es' : ''}`, rightX, infoTop + 38);
        drawField('Amount', booking.amount === 0 ? 'FREE' : `INR ${booking.amount}${booking.discountPercent ? ` (${booking.discountPercent}% off)` : ''}`, leftX, infoTop + 76);
        drawField('Payment', String(booking.paymentStatus || 'successful').toUpperCase().replace('_', ' '), rightX, infoTop + 76);

        let extraY = infoTop + 114;
        if (Array.isArray(booking.selectedSeats) && booking.selectedSeats.length > 0) {
            drawField('Selected Seats', booking.selectedSeats.join(', '), leftX, extraY, doc.page.width - 64);
            extraY += 34;
        }
        if (booking.teamName) {
            const membersText = Array.isArray(booking.teamMembers) && booking.teamMembers.length > 0
                ? `${booking.teamName} (${booking.teamMembers.join(', ')})`
                : booking.teamName;
            drawField('Team / Group', membersText, leftX, extraY, doc.page.width - 64);
            extraY += 34;
        }

        // Perforated divider
        const dividerY = Math.min(extraY + 8, doc.page.height - 190);
        doc.save()
            .moveTo(24, dividerY)
            .lineTo(doc.page.width - 24, dividerY)
            .dash(5, { space: 4 })
            .strokeColor('#d1d5db')
            .lineWidth(1)
            .stroke()
            .restore();

        // Semi-circle cutouts
        doc.circle(0, dividerY, 10).fill('#f3f4f6');
        doc.circle(doc.page.width, dividerY, 10).fill('#f3f4f6');

        // QR Code section
        const qrSize = 104;
        const qrX = (doc.page.width - qrSize) / 2;
        const qrY = dividerY + 18;
        doc.roundedRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 12).lineWidth(1).strokeColor('#e5e7eb').stroke();
        doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

        doc.fillColor('#374151').fontSize(9).text('Scan this QR code at the venue entrance for quick check-in.', 32, qrY + qrSize + 20, {
            width: doc.page.width - 64,
            align: 'center'
        });
        doc.fillColor('#9ca3af').fontSize(8).text(`Booking ID: ${booking._id}`, 32, qrY + qrSize + 36, {
            width: doc.page.width - 64,
            align: 'center'
        });

        doc.end();
    } catch (error) {
        console.error('Error generating ticket PDF:', error);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Unable to generate ticket PDF' });
        }
    }
};

exports.downloadCertificate = async (req, res) => {
    try {
        const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.id })
            .populate('eventId')
            .populate('userId', 'name email');

        if (!booking || !booking.eventId) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        if (!['confirmed', 'completed'].includes(booking.status)) {
            return res.status(400).json({ message: 'Certificates are available only for confirmed or completed bookings.' });
        }

        const ticketCode = `EVT-${booking.ticketNumber || String(booking._id).slice(-6).toUpperCase()}`;
        const certId = `CERT-${ticketCode}`;
        const publicBase = (process.env.CLIENT_URL || 'https://eventora-frontend-production-a45fb21c.up.railway.app').split(',')[0].trim().replace(/\/+$/, '');
        const verifyUrl = `${publicBase}/verify/${certId}`;

        const qrBuffer = await QRCode.toBuffer(verifyUrl, {
            type: 'png',
            width: 180,
            margin: 1,
            color: { dark: '#0b0f19', light: '#ffffff' }
        });

        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=${certId}.pdf`);
        doc.pipe(res);

        const W = doc.page.width;   // 841.89
        const H = doc.page.height;  // 595.28

        // Cream background + deep obsidian border + double gold frame
        doc.rect(0, 0, W, H).fill('#fbfaf7');
        doc.rect(18, 18, W - 36, H - 36).lineWidth(12).strokeColor('#0b0f19').stroke();
        doc.rect(34, 34, W - 68, H - 68).lineWidth(2).strokeColor('#d4af37').stroke();
        doc.rect(42, 42, W - 84, H - 84).lineWidth(0.75).strokeColor('#d4af37').stroke();

        // Corner accents
        const cornerSize = 18;
        [[42, 42], [W - 42 - cornerSize, 42], [42, H - 42 - cornerSize], [W - 42 - cornerSize, H - 42 - cornerSize]].forEach(([cx, cy]) => {
            doc.rect(cx, cy, cornerSize, cornerSize).fill('#0b0f19');
        });

        // Header crest
        doc.fillColor('#b8921c').fontSize(11).text('EVENTORA  ·  OFFICIAL RECOGNITION', 0, 78, { width: W, align: 'center', characterSpacing: 3 });
        doc.fillColor('#0b0f19').fontSize(42).text('Certificate of Participation', 0, 108, { width: W, align: 'center' });

        // Gold divider line
        doc.moveTo(W / 2 - 120, 168).lineTo(W / 2 + 120, 168).lineWidth(2).strokeColor('#d4af37').stroke();

        doc.fillColor('#6b7280').fontSize(14).text('This certificate is proudly presented to', 0, 198, { width: W, align: 'center' });

        // Attendee name
        const attendeeName = booking.userId?.name || 'Participant';
        doc.fillColor('#0b0f19').fontSize(38).text(attendeeName, 70, 232, { width: W - 140, align: 'center' });
        doc.moveTo(W / 2 - 190, 282).lineTo(W / 2 + 190, 282).lineWidth(1).strokeColor('#d1d5db').stroke();

        // Description
        doc.fillColor('#4b5563').fontSize(14).text('for participating in', 0, 304, { width: W, align: 'center' });
        doc.fillColor('#0b0f19').fontSize(24).text(booking.eventId.title, 70, 330, { width: W - 140, align: 'center' });

        const eventDateStr = new Date(booking.eventId.date).toLocaleDateString(undefined, {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
        doc.fillColor('#6b7280').fontSize(12).text(
            `${eventDateStr}   •   ${booking.eventId.location || 'Venue'}   •   ${String(booking.eventId.category || 'Event').toUpperCase()}`,
            70,
            372,
            { width: W - 140, align: 'center' }
        );

        // Footer verification strip
        const footerY = 432;

        // Left: Signature
        doc.moveTo(95, footerY + 46).lineTo(275, footerY + 46).lineWidth(1).strokeColor('#0b0f19').stroke();
        doc.fillColor('#0b0f19').fontSize(12).text('Eventora Organizing Team', 95, footerY + 54, { width: 180, align: 'center' });
        doc.fillColor('#9ca3af').fontSize(9).text('Authorized Signatory', 95, footerY + 70, { width: 180, align: 'center' });

        // Center: Certificate metadata
        doc.fillColor('#b8921c').fontSize(9).text('CERTIFICATE ID', W / 2 - 100, footerY + 26, { width: 200, align: 'center', characterSpacing: 1.5 });
        doc.fillColor('#0b0f19').fontSize(13).text(certId, W / 2 - 100, footerY + 42, { width: 200, align: 'center' });
        doc.fillColor('#6b7280').fontSize(9).text(
            booking.checkedIn ? 'Attendance Verified at Venue' : 'Confirmed Registration',
            W / 2 - 100,
            footerY + 62,
            { width: 200, align: 'center' }
        );

        // Right: QR Verification
        const qrSize = 72;
        const qrX = W - 95 - qrSize - 18;
        doc.roundedRect(qrX - 6, footerY - 2, qrSize + 12, qrSize + 12, 8).lineWidth(1).strokeColor('#d4af37').stroke();
        doc.image(qrBuffer, qrX, footerY + 4, { width: qrSize, height: qrSize });
        doc.fillColor('#9ca3af').fontSize(8).text('Scan to verify', qrX - 10, footerY + qrSize + 12, { width: qrSize + 20, align: 'center' });

        doc.end();
    } catch (error) {
        console.error('Error generating certificate PDF:', error);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Unable to generate certificate PDF' });
        }
    }
};

exports.verifyCertificate = async (req, res) => {
    try {
        const raw = String(req.params.certId || '').trim();
        if (!raw) {
            return res.status(400).json({ valid: false, message: 'Certificate ID is required.' });
        }

        const cleaned = raw.replace(/^CERT-/i, '').trim();
        let booking = null;

        if (mongoose.Types.ObjectId.isValid(cleaned) && /^[0-9a-fA-F]{24}$/.test(cleaned)) {
            booking = await Booking.findById(cleaned).populate('eventId', 'title category date location').populate('userId', 'name');
        } else {
            const evtMatch = cleaned.match(/^EVT-([0-9a-zA-Z]+)$/i);
            const suffix = evtMatch ? evtMatch[1] : cleaned;
            if (/^\d+$/.test(suffix)) {
                booking = await Booking.findOne({ ticketNumber: Number(suffix) })
                    .populate('eventId', 'title category date location')
                    .populate('userId', 'name');
            }
            if (!booking && suffix.length >= 6) {
                const candidates = await Booking.find({ status: { $in: ['confirmed', 'completed'] } })
                    .populate('eventId', 'title category date location')
                    .populate('userId', 'name');
                booking = candidates.find((b) => String(b._id).toLowerCase().endsWith(suffix.toLowerCase())) || null;
            }
        }

        if (!booking || !booking.eventId || !['confirmed', 'completed'].includes(booking.status)) {
            return res.status(404).json({
                valid: false,
                message: 'Certificate could not be verified. It may be invalid or cancelled.'
            });
        }

        const ticketCode = `EVT-${booking.ticketNumber || String(booking._id).slice(-6).toUpperCase()}`;
        const certId = `CERT-${ticketCode}`;

        res.json({
            valid: true,
            certificateId: certId,
            ticketCode,
            attendeeName: booking.userId?.name || 'Participant',
            eventTitle: booking.eventId.title,
            eventCategory: booking.eventId.category,
            eventDate: booking.eventId.date,
            eventLocation: booking.eventId.location,
            quantity: booking.quantity || 1,
            checkedIn: Boolean(booking.checkedIn),
            checkedInAt: booking.checkedInAt || null,
            teamName: booking.teamName || '',
            selectedSeats: booking.selectedSeats || [],
            issuedAt: booking.bookedAt || booking.createdAt
        });
    } catch (error) {
        res.status(500).json({ valid: false, message: 'Unable to verify certificate.' });
    }
};
