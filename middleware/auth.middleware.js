import jwt from 'jsonwebtoken';

// Helper to extract JWT from either HTTP-only cookie OR Authorization Bearer header
const extractToken = (req) => {
    if (req.cookies?.token) {
        return req.cookies.token;
    }
    const authHeader = req.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.split(' ')[1];
    }
    return null;
};

export const tokenVerify = (req, res, next) => {
    try {
        const token = extractToken(req);

        if (!token) {
            return res.status(401).json({ status: false, message: 'Unauthorized. Please log in first.' });
        }

        const decoded = jwt.verify(token, process.env.SECRET_KEY);
        req.user = decoded;
        next();
    } catch (error) {
        // FIX: Return 401 instead of 500 when token is expired or invalid
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ status: false, message: 'Session expired. Please log in again.' });
        }
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ status: false, message: 'Invalid token. Please log in again.' });
        }
        return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
    }
};

// Clean role-check middleware (must run AFTER `tokenVerify` in routes)
export const isAdmin = (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({ status: false, message: 'Unauthorized. Please log in first.' });
        }

        if (req.user.role !== 'admin') {
            return res.status(403).json({
                status: false,
                message: 'Access denied. Admin privileges are required for this request.'
            });
        }

        next();
    } catch (error) {
        return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
    }
};
