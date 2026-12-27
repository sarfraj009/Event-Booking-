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

        const infoTop = doc.y + 22;
        const leftX = 32;
        const rightX = doc.page.width / 2 + 8;

        const drawField = (label, value, x, y, width = 165) => {
            doc.fillColor('#9ca3af').fontSize(8).text(label.toUpperCase(), x, y, { width, characterSpacing: 1 });
            doc.fillColor('#111827').fontSize(11).text(value, x, y + 12, { width });
        };

        drawField('Date & Time', new Date(booking.eventId.date).toLocaleString(), leftX, infoTop);
        drawField('Venue', booking.eventId.location || 'TBA', rightX, infoTop);
        drawField('Attendee', booking.userId?.name || 'Guest', leftX, infoTop + 48);
        drawField('Tickets', `${booking.quantity || 1} Pass${(booking.quantity || 1) > 1 ? 'es' : ''}`, rightX, infoTop + 48);
        drawField('Amount', booking.amount === 0 ? 'FREE' : `INR ${booking.amount}`, leftX, infoTop + 96);
        drawField('Payment', String(booking.paymentStatus || 'successful').toUpperCase().replace('_', ' '), rightX, infoTop + 96);

        // Perforated divider
        const dividerY = infoTop + 150;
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
        const qrSize = 116;
        const qrX = (doc.page.width - qrSize) / 2;
        const qrY = dividerY + 22;
        doc.roundedRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 12).lineWidth(1).strokeColor('#e5e7eb').stroke();
        doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

        doc.fillColor('#374151').fontSize(9).text('Scan this QR code at the venue entrance for quick check-in.', 32, qrY + qrSize + 22, {
            width: doc.page.width - 64,
            align: 'center'
        });
        doc.fillColor('#9ca3af').fontSize(8).text(`Booking ID: ${booking._id}`, 32, qrY + qrSize + 40, {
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
