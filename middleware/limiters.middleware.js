import { rateLimit } from 'express-rate-limit';

// Helper to keep rate-limit error responses consistent with your controllers
const createRateLimitMessage = (message) => ({
  success: false,
  status: 429,
  message
});

// 1. Login Limiter: Blocks brute-force password guessing (counts only failed attempts)
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15-minute window
  limit: 5, // Allow 5 failed login attempts per IP per window
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Reset/ignore successful logins (2xx)
  message: createRateLimitMessage('Too many failed login attempts. Please try again after 15 minutes.')
});

// 2. Register Limiter: Prevents mass account creation spam
export const registerLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10-minute window
  limit: 3, // Allow max 3 registration attempts per IP in 10 minutes
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // FIX: Removed `skipSuccessfulRequests: true` so bots cannot create unlimited accounts
  message: createRateLimitMessage('Too many registration attempts. Please try again after 10 minutes.')
});

// 3. OTP Verification Limiter: Prevents brute-forcing 6-digit OTPs on verify-otp & reset-password
export const otpVerifyLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5-minute window (matches OTP expiry)
  limit: 5, // Allow max 5 failed OTP attempts per IP within 5 minutes
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Only count wrong/expired OTP attempts
  message: createRateLimitMessage('Too many invalid OTP attempts. Please try again after 5 minutes.')
});

// 4. Email Dispatch Limiter: Prevents spamming SMTP emails via resend-otp & forgot-password
export const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15-minute window
  limit: 3, // Allow max 3 OTP email requests per IP every 15 minutes
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: createRateLimitMessage('Too many OTP email requests. Please try again after 15 minutes.')
});
