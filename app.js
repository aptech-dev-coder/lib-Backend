// Sab se pehle .env file load kar rahe hain taake baaki files ko environment variables (jaise JWT, Cloudinary, DB URL) khali na milein
import 'dotenv/config';

// Zaroori packages import kar rahe hain
import express from 'express'; // Server aur API routes banane ke liye
import mongoose from 'mongoose'; // MongoDB database se connect karne ke liye
import cookieParser from 'cookie-parser'; // Browser se aane wali cookies ko read karne ke liye
import cors from 'cors'; // Frontend (React) ko backend API use karne ki ijazat dene ke liye

// Apne project ke saare route files import kar rahe hain
import AuthRoute from './Routes/auth.routes.js'; // Login, Register, OTP, Password reset ke routes
import ContactRoute from './Routes/contact.routes.js'; // Contact form ke routes
import AuthorRoutes from './Routes/author.routes.js'; // Authors ke routes
import CategoryRoutes from './Routes/category.routes.js'; // Book categories ke routes
import BooksRoute from './Routes/book.routes.js'; // Books ke routes
import CartRoute from './Routes/cart.routes.js'; // Shopping cart ke routes
import OrderRoute from './Routes/order.routes.js'; // Orders aur checkout ke routes

// User ka login token verify karne wala middleware import kar rahe hain
import { tokenVerify } from './middleware/auth.middleware.js';

// Express app initialize kar rahe hain
const app = express();

// CORS setting: Live frontend aur local development frontend ko allow karta hai
const allowedOrigins = [
    process.env.CLIENT_URL,
    'https://lib-frontend-pi.vercel.app',
    'http://localhost:5173'
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true
}));

// Built-in middlewares
app.use(express.json()); // Frontend se aane wale JSON data ko samajhne ke liye
app.use(express.urlencoded({ extended: true })); // Form data ko samajhne ke liye
app.use(cookieParser()); // Cookies ko req.cookies mein accessible banane ke liye
app.use(express.static('public')); // Public folder ki static files serve karne ke liye
app.set('view engine', 'ejs'); // EJS templates render karne ke liye

// Vercel (Serverless) ke liye MongoDB connection cache kar rahe hain
// Taake har request par naya connection na bane aur server slow ya timeout na ho
let cached = global.mongoose;
if (!cached) {
    cached = global.mongoose = { conn: null, promise: null };
}

// Database connect karne wala function
const connectDB = async () => {
    // Agar pehle se connection bana hua hai to wahi return kar do
    if (cached.conn && mongoose.connection.readyState === 1) {
        return cached.conn;
    }

    // Environment variables mein se MongoDB ka link dhoond rahe hain
    const mongoUri = process.env.MONGODBURI || process.env.MONGODB_URI || process.env.MONGO_URI;

    // Agar MongoDB URI nahi mili to foran error throw karein taake timeout na ho
    if (!mongoUri) {
        throw new Error('MongoDB URI is missing in Environment Variables (expected MONGODBURI, MONGODB_URI, or MONGO_URI)');
    }

    // Agar connection process abhi start nahi hua to naya connection start karein
    if (!cached.promise) {
        cached.promise = mongoose.connect(mongoUri, {
            bufferCommands: false, // Connection se pehle queries ko queue mein rokne se bachata hai
            serverSelectionTimeoutMS: 10000 // 10 seconds tak database ka intezar karega
        }).then((mongooseInstance) => {
            console.log('Connected to MongoDB database');
            return mongooseInstance;
        });
    }

    // Connection complete hone ka intezar karein
    try {
        cached.conn = await cached.promise;
    } catch (err) {
        cached.promise = null; // Agar fail ho jaye to cache reset karein taake agli request dobara try kar sake
        throw err;
    }

    return cached.conn;
};

// Ye middleware har API request se pehle chalega aur check karega ke DB connected hai ya nahi
app.use(async (req, res, next) => {
    try {
        await connectDB(); // Pehle database connect karein
        next(); // Phir request ko aage route par bhej dein
    } catch (err) {
        console.error('MongoDB connection error:', err.message);
        // Agar DB connect na ho to saaf error message bhej dein
        res.status(500).json({
            success: false,
            message: 'Database connection failed',
            error: err.message
        });
    }
});

// Home / Health check route: Check karne ke liye ke API aur database chal rahe hain ya nahi
app.get('/', (req, res) => {
    res.status(200).json({
        success: mongoose.connection.readyState === 1,
        message: 'Welcome to Library API',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting'
    });
});

// Server status check karne ka doosra route
app.get('/healthz', (req, res) => {
    res.status(200).json({
        status: 'ok',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting'
    });
});

// Logged-in user ki details check karne ka route (pehle tokenVerify middleware token check karega)
app.get('/api/v1/me', tokenVerify, (req, res) => {
    return res.status(200).json({ success: true, user: req.user });
});

// Saare API routes ko unke URL paths ke saath connect kar rahe hain
app.use('/api/v1/auth', AuthRoute);         // e.g. /api/v1/auth/login
app.use('/api/v1/book', BooksRoute);        // e.g. /api/v1/book
app.use('/api/v1/author', AuthorRoutes);    // e.g. /api/v1/author
app.use('/api/v1/category', CategoryRoutes);// e.g. /api/v1/category
app.use('/api/v1/contact', ContactRoute);   // e.g. /api/v1/contact
app.use('/api/v1/cart', CartRoute);         // e.g. /api/v1/cart
app.use('/api/v1/order', OrderRoute);       // e.g. /api/v1/order

// Ye code sirf aapke local computer par server start karega
// Vercel par deploy hone ke baad Vercel khud server handle karta hai, is liye wahan app.listen nahi chalega
if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 5000;
    const HOST = '0.0.0.0';
    app.listen(PORT, HOST, () => {
        console.log(`Server is listening on ${HOST}:${PORT}`);
    });
}

// Vercel ko serverless function chalane ke liye app export karna zaroori hai
export default app;
    