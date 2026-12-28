// FIX: Load .env FIRST before any other module imports (prevents empty process.env in Cloudinary/JWT)
import 'dotenv/config';

import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import multer from 'multer';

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

// Health check route
app.get('/', (req, res) => {
    res.json({ success: true, message: 'Welcome to Library API' });
});

// FIX: Replaced insecure `jwt.decode` with `tokenVerify` middleware (`jwt.verify`)
app.get('/api/v1/me', tokenVerify, (req, res) => {
    return res.status(200).json({ success: true, user: req.user });
});

// API Routes
app.use('/api/v1/auth', AuthRoute);
app.use('/api/v1/book', BooksRoute);
app.use('/api/v1/author', AuthorRoutes);
app.use('/api/v1/category', CategoryRoutes);
app.use('/api/v1/contact', ContactRoute);
app.use('/api/v1/cart', CartRoute); // Mounted newly completed cart routes
app.use('/api/v1/order', OrderRoute);

// Database connection & server startup
const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGODBURI)
    .then(() => {
        console.log('Connected to MongoDB database');
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server is running on 0.0.0.0:${PORT}`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    });
