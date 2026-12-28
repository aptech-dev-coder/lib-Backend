import express from 'express';
import { sendMail } from '../controller/contact.controller.js';
import { emailLimiter } from '../middleware/limiters.middleware.js';

const router = express.Router();

// Added `emailLimiter` to prevent spam bots from flooding your inbox
router.post('/contact-us', emailLimiter, sendMail);

export default router;
