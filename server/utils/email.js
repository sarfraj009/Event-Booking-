const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

dotenv.config();

const isSmtpConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
const isBrevoConfigured = () => Boolean(process.env.BREVO_API_KEY && (process.env.EMAIL_FROM || process.env.EMAIL_USER));
const isResendConfigured = () => Boolean(process.env.RESEND_API_KEY);

const createTransporter = () => {
    if (!isSmtpConfigured()) return null;

    if (process.env.EMAIL_HOST) {
        const port = Number(process.env.EMAIL_PORT || 587);
        return nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port,
            secure: port === 465,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000
        });
    }

    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000
    });
};

const transporter = createTransporter();

const sendViaBrevo = async ({ to, subject, html }) => {
    const senderEmail = process.env.EMAIL_FROM || process.env.EMAIL_USER;
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': process.env.BREVO_API_KEY,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify({
            sender: { name: 'Eventora', email: senderEmail },
            to: [{ email: to }],
            subject,
            htmlContent: html
        }),
        signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Brevo API error (${response.status}): ${errText.slice(0, 200)}`);
    }
    return { sent: true, provider: 'brevo' };
};

const sendViaResend = async ({ to, subject, html }) => {
    const from = process.env.EMAIL_FROM || 'Eventora <onboarding@resend.dev>';
    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ from, to: [to], subject, html }),
        signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Resend API error (${response.status}): ${errText.slice(0, 200)}`);
    }
    return { sent: true, provider: 'resend' };
};

const deliverEmail = async ({ to, subject, html }) => {
    if (isBrevoConfigured()) {
        return sendViaBrevo({ to, subject, html });
    }
    if (isResendConfigured()) {
        return sendViaResend({ to, subject, html });
    }
    if (transporter) {
        await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            to,
            subject,
            html
        });
        return { sent: true, provider: 'smtp' };
    }
    return { sent: false, reason: 'email_not_configured' };
};

const sendBookingEmail = async (userEmail, userName, eventTitle) => {
    try {
        const result = await deliverEmail({
            to: userEmail,
            subject: `Booking Confirmed: ${eventTitle}`,
            html: `
        <h2>Hi ${userName}!</h2>
        <p>Your booking for the event <strong>${eventTitle}</strong> is successfully confirmed.</p>
        <p>Thank you for choosing Eventora.</p>
      `
        });
        if (!result.sent) {
            console.warn('Email provider not configured; skipping booking email to', userEmail);
        } else {
            console.log(`Booking email sent to ${userEmail} via ${result.provider}`);
        }
        return result;
    } catch (error) {
        console.error('Error sending email:', error);
        return { sent: false, reason: error.message };
    }
};

const sendOTPEmail = async (userEmail, otp, type) => {
    try {
        const title = type === 'account_verification' ? 'Verify your Eventora Account' : 'Eventora Booking Verification';
        const msg = type === 'account_verification'
            ? 'Please use the following OTP to verify your new Eventora account.'
            : 'Please use the following OTP to verify and confirm your event booking.';

        const result = await deliverEmail({
            to: userEmail,
            subject: title,
            html: `
                <div style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
                    <h2 style="color: #111;">${title}</h2>
                    <p style="color: #555; font-size: 16px;">${msg}</p>
                    <div style="margin: 20px auto; padding: 15px; font-size: 24px; font-weight: bold; background: #f4f4f4; width: max-content; letter-spacing: 5px;">
                        ${otp}
                    </div>
                    <p style="color: #999; font-size: 12px;">This code expires in 5 minutes. If you didn't request this, please ignore this email.</p>
                </div>
            `
        });
        if (!result.sent) {
            console.warn(`Email provider not configured; skipping OTP email (${type}) to ${userEmail}`);
        } else {
            console.log(`OTP sent to ${userEmail} for ${type} via ${result.provider}`);
        }
        return result;
    } catch (error) {
        console.error('Error sending OTP email:', error);
        return { sent: false, reason: error.message };
    }
};

module.exports = { sendBookingEmail, sendOTPEmail };
