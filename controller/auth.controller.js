import { User } from "../model/user.model.js";
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { transporter } from "../utils/email.util.js";

// Helper to generate a 6-digit OTP (100000 to 999999 inclusive) and 5-minute expiry
const generateOtpData = async () => {
    const otp = crypto.randomInt(100000, 1000000).toString();
    const hashOtp = await bcrypt.hash(otp, 10);
    const expiry = new Date(Date.now() + 1000 * 60 * 5); // 5 minutes
    return { otp, hashOtp, expiry };
};

export const registerPost = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // FIX: Inverted condition (!username || !email || !password)
        if (!username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Fields with * are required.',
                requiredFields: "username, email, password"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long.'
            });
        }

        const existingEmail = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingEmail) {
            return res.status(400).json({ success: false, message: 'Email already exists.' });
        }

        const hashPass = await bcrypt.hash(password, 10);
        const { otp, hashOtp, expiry } = await generateOtpData();

        // Create user instance first so if email fails, we don't save an unverified orphaned user
        const newUser = new User({
            username,
            email,
            password: hashPass,
            otp: hashOtp,
            otpExpiry: expiry
        });

        // FIX: Send plain `otp` in email instead of `createdUser.otp` (which was hashed)
        await transporter.sendMail({
            from: `Library App <${process.env.EMAIL}>`,
            to: newUser.email,
            subject: 'OTP Verification',
            text: `Hello ${newUser.username}, your OTP is ${otp}. It expires in 5 minutes.`
        });

        // Save user only after the email is successfully dispatched
        await newUser.save();

        return res.status(201).json({
            success: true,
            message: 'User created successfully. Check your email for verification.'
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

export const verifyOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        // Validate inputs before querying or comparing
        if (!email || !otp) {
            return res.status(400).json({ success: false, message: 'Email and OTP are required.' });
        }

        // Explicitly select hidden otp and otpExpiry fields
        const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+otp +otpExpiry');
        if (!user) {
            return res.status(404).json({ success: false, message: 'No user found with this email.' });
        }

        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'User is already verified.' });
        }

        // Guard against missing OTP fields (prevents bcrypt.compare crash)
        if (!user.otp || !user.otpExpiry) {
            return res.status(400).json({ success: false, message: 'No active OTP found. Please request a new one.' });
        }

        if (Date.now() > user.otpExpiry.getTime()) {
            return res.status(400).json({ success: false, message: 'OTP has expired.' });
        }

        // Ensure otp is converted to string in case JSON sends a number
        const isOtpValid = await bcrypt.compare(otp.toString(), user.otp);
        if (!isOtpValid) {
            return res.status(400).json({ success: false, message: 'Invalid OTP.' });
        }

        user.isVerified = true;
        user.otp = undefined;
        user.otpExpiry = undefined;
        await user.save();

        return res.status(200).json({ success: true, message: 'User verified successfully. Please log in.' });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

export const resendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Please provide your email.' });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ success: false, message: 'No user found with this email.' });
        }

        // Prevent already-verified users from spamming OTP requests
        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'Account is already verified.' });
        }

        const { otp, hashOtp, expiry } = await generateOtpData();
        user.otp = hashOtp;
        user.otpExpiry = expiry;
        await user.save();

        // FIX: Send plain `otp` instead of `user.otp`
        await transporter.sendMail({
            from: `Library App <${process.env.EMAIL}>`,
            to: user.email,
            subject: 'Resend OTP',
            text: `Hello ${user.username}, your new OTP is ${otp}. It expires in 5 minutes.`
        });

        return res.status(200).json({ success: true, message: 'A new OTP has been sent to your email.' });
    } catch (error) {
        // FIX: Added .message to error
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

export const forgotPass = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Please provide your email.' });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ success: false, message: 'No account exists with this email.' });
        }

        const { otp, hashOtp, expiry } = await generateOtpData();
        user.otp = hashOtp;
        user.otpExpiry = expiry;
        await user.save();

        await transporter.sendMail({
            from: `Library App <${process.env.EMAIL}>`,
            to: user.email,
            subject: 'Password Reset OTP',
            text: `Hello ${user.username}, your password reset OTP is ${otp}. It expires in 5 minutes.`
        });

        // FIX: Added missing success response so the request does not hang
        return res.status(200).json({
            success: true,
            message: 'Password reset OTP sent to your email.'
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// NEW: Completed missing resetPassword controller to verify OTP and update password
export const resetPassword = async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;

        if (!email || !otp || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Email, OTP, and new password are required.'
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'New password must be at least 6 characters long.'
            });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+otp +otpExpiry');
        if (!user) {
            return res.status(404).json({ success: false, message: 'No user found with this email.' });
        }

        if (!user.otp || !user.otpExpiry) {
            return res.status(400).json({ success: false, message: 'No password reset request found.' });
        }

        if (Date.now() > user.otpExpiry.getTime()) {
            return res.status(400).json({ success: false, message: 'OTP has expired.' });
        }

        const isOtpValid = await bcrypt.compare(otp.toString(), user.otp);
        if (!isOtpValid) {
            return res.status(400).json({ success: false, message: 'Invalid OTP.' });
        }

        // Hash new password, clear OTP fields, and mark verified (in case they hadn't verified earlier)
        user.password = await bcrypt.hash(newPassword, 10);
        user.otp = undefined;
        user.otpExpiry = undefined;
        user.isVerified = true;
        await user.save();

        return res.status(200).json({
            success: true,
            message: 'Password has been reset successfully. You can now log in.'
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

export const loginPost = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Added input validation
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }

        // Explicitly select password since `select: false` is set in the schema
        const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
        if (!user) {
            return res.status(400).json({ success: false, message: 'Email or password is incorrect.' });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(400).json({ success: false, message: 'Email or password is incorrect.' });
        }

        if (!user.isVerified) {
            return res.status(403).json({ success: false, message: 'Please verify your email first.' });
        }
        const token = jwt.sign(
            { id: user._id, email: user.email, username: user.username, role: user.role },
            process.env.SECRET_KEY,
            { expiresIn: '1h' }
        );
        res.cookie('token', token, {
            maxAge: 3600000, // 1 hour
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production', // True in production (HTTPS), false in local dev
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
        });
        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};
export const logout = (req, res) => {
    try {
        res.clearCookie('token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
        });
        return res.status(200).json({ success: true, message: 'Logout successful' });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};