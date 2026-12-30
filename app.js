// FIX: Load .env FIRST before any other module imports
import 'dotenv/config';

import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';

import AuthRoute from './Routes/auth.routes.js';
import ContactRoute from './Routes/contact.routes.js';
import AuthorRoutes from './Routes/author.routes.js';
import CategoryRoutes from './Routes/category.routes.js';
import BooksRoute from './Routes/book.routes.js';
import CartRoute from './Routes/cart.routes.js';
import OrderRoute from './Routes/order.routes.js';

import { tokenVerify } from './middleware/auth.middleware.js';

const app = express();

// Enable CORS with credentials so React frontend can send/receive HTTP-only auth cookies
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static('public'));
app.set('view engine', 'ejs');

// Serverless-safe MongoDB connection caching
let cached = global.mongoose;
if (!cached) {
    cached = global.mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
    if (cached.conn && mongoose.connection.readyState === 1) {
        return cached.conn;
    }

    // Support common MongoDB env variable names automatically
    const mongoUri = process.env.MONGODBURI || process.env.MONGODB_URI || process.env.MONGO_URI;

    if (!mongoUri) {
        throw new Error('MongoDB URI is missing in Environment Variables (expected MONGODBURI, MONGODB_URI, or MONGO_URI)');
    }

    if (!cached.promise) {
        cached.promise = mongoose.connect(mongoUri, {
            bufferCommands: false,
            serverSelectionTimeoutMS: 10000
        }).then((mongooseInstance) => {
            console.log('Connected to MongoDB database');
            return mongooseInstance;
        });
    }

    try {
        cached.conn = await cached.promise;
    } catch (err) {
        cached.promise = null;
        throw err;
    }

    return cached.conn;
};

// Ensure DB is connected before handling API requests
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error('MongoDB connection error:', err.message);
        res.status(500).json({
            success: false,
            message: 'Database connection failed',
            error: err.message
        });
    }
});

// Health check route
app.get('/', (req, res) => {
    res.status(200).json({
        success: mongoose.connection.readyState === 1,
        message: 'Welcome to Library API',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting'
    });
});

app.get('/healthz', (req, res) => {
    res.status(200).json({
        status: 'ok',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting'
    });
});

app.get('/api/v1/me', tokenVerify, (req, res) => {
    return res.status(200).json({ success: true, user: req.user });
});

// API Routes
app.use('/api/v1/auth', AuthRoute);
app.use('/api/v1/book', BooksRoute);
app.use('/api/v1/author', AuthorRoutes);
app.use('/api/v1/category', CategoryRoutes);
app.use('/api/v1/contact', ContactRoute);
app.use('/api/v1/cart', CartRoute);
app.use('/api/v1/order', OrderRoute);

// Only run app.listen locally (Vercel handles the server automatically)
if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 5000;
    const HOST = '0.0.0.0';
    app.listen(PORT, HOST, () => {
        console.log(`Server is listening on ${HOST}:${PORT}`);
    });
}

// Required by Vercel
export default app;
