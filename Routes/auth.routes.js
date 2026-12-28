import express from 'express';
// FIX: Updated `verifiyOtp` -> `verifyOtp` and imported `forgotPass` & `resetPassword`
import {
    loginPost,
    logout,
    registerPost,
    verifyOtp,
    resendOtp,
    forgotPass,
    resetPassword
} from '../controller/auth.controller.js';

// Imported all rate limiters to protect auth, OTP, and password-reset endpoints
import {
    loginLimiter,
    registerLimiter,
    otpVerifyLimiter,
    emailLimiter
} from '../middleware/limiters.middleware.js';

const router = express.Router();

// Registration & Login routes
router.post('/register', registerLimiter, registerPost);
router.post('/login', loginLimiter, loginPost);

// Account OTP verification routes
router.post('/verify-otp', otpVerifyLimiter, verifyOtp);
router.post('/resend-otp', emailLimiter, resendOtp);

// Password reset flow routes (previously missing)
router.post('/forgot-password', emailLimiter, forgotPass);
router.post('/reset-password', otpVerifyLimiter, resetPassword);

// Logout route (supports POST for standard API calls; keep GET if your frontend uses a direct link)
router.post('/logout', logout);

export default router;
