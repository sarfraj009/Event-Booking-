const User = require('../models/User');
const OTP = require('../models/OTP');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { sendOTPEmail } = require('../utils/email');

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

const generateToken = (id, role) => {
    return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

exports.register = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        const normalizedEmail = normalizeEmail(email);
        if (!name || !normalizedEmail || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }
        const requestedRole = role === 'organizer' ? 'organizer' : 'user';
        let user = await User.findOne({ email: normalizedEmail });
        if (user) return res.status(400).json({ message: 'User already exists' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        user = await User.create({
            name: String(name).trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: requestedRole,
            isVerified: false,
            organizerApproved: requestedRole !== 'organizer'
        });

        const otp = generateOTP();
        await OTP.findOneAndDelete({ email: normalizedEmail, action: 'account_verification' });
        await OTP.create({ email: normalizedEmail, otp, action: 'account_verification' });
        const emailResult = await sendOTPEmail(normalizedEmail, otp, 'account_verification');

        res.status(201).json({
            message: emailResult.sent
                ? 'OTP sent to your email. Please verify.'
                : 'OTP saved in MongoDB (email could not be sent).',
            email: user.email,
            emailSent: emailResult.sent,
            otpStored: true
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = normalizeEmail(email);
        if (!normalizedEmail || !password) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) return res.status(400).json({ message: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

        if (!user.isVerified && user.role !== 'admin') {
            const otp = generateOTP();
            await OTP.findOneAndDelete({ email: user.email, action: 'account_verification' });
            await OTP.create({ email: user.email, otp, action: 'account_verification' });
            const emailResult = await sendOTPEmail(user.email, otp, 'account_verification');
            return res.status(403).json({
                message: emailResult.sent
                    ? 'Account not verified. A new OTP has been sent to your email.'
                    : 'Account not verified. OTP saved in MongoDB (email could not be sent).',
                needsVerification: true,
                email: user.email,
                emailSent: emailResult.sent,
                otpStored: true
            });
        }

        if (user.role === 'organizer' && !user.organizerApproved) {
            return res.status(403).json({ message: 'Organizer account is awaiting admin approval' });
        }

        res.json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            token: generateToken(user.id, user.role)
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const normalizedEmail = normalizeEmail(email);
        if (!normalizedEmail || !otp) {
            return res.status(400).json({ message: 'Email and OTP are required' });
        }
        const validOTP = await OTP.findOne({ email: normalizedEmail, otp: String(otp).trim(), action: 'account_verification' });

        if (!validOTP) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        const user = await User.findOneAndUpdate({ email: normalizedEmail }, { isVerified: true }, { new: true });
        await OTP.deleteOne({ _id: validOTP._id }); // Delete OTP after usage

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            token: generateToken(user.id, user.role)
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};
