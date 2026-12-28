import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, "Username is required"],
        trim: true,
        minLength: [3, "Username must be at least 3 characters long"]
    },
    email: {
        type: String,
        required: [true, "Email is required"],
        unique: true,
        lowercase: true,
        trim: true, // Added trim to prevent trailing spaces from breaking regex validation
        match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, "Please enter a valid email"]
    },
    password: {
        type: String,
        required: [true, "Password is required"],
        select: false // Prevents password hash from being returned in standard queries
    },
    role: {
        type: String,
        enum: ['admin', 'user'],
        default: 'user'
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    otp: {
        type: String,
        select: false // Prevents hashed OTP from being exposed in standard queries
    },
    otpExpiry: {
        type: Date,
        select: false
    }
}, { timestamps: true });

// Standardized capitalized model name ('User')
export const User = mongoose.model('User', userSchema);
