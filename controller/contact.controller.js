import { transporter } from '../utils/email.util.js';

// Basic email regex & header-injection sanitizer
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const stripNewlines = (str) => str.replace(/[\r\n]+/g, ' ').trim();

export const sendMail = async (req, res) => {
  try {
    const { name, email, message } = req.body;

    // 1. Validate that all required fields exist and aren't just spaces
    if (!name || !name.trim() || !email || !email.trim() || !message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and message are required.'
      });
    }

    const cleanName = stripNewlines(name);
    const cleanEmail = stripNewlines(email).toLowerCase();
    const cleanMessage = message.trim();

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (cleanMessage.length > 3000) {
      return res.status(400).json({
        success: false,
        message: 'Message cannot exceed 3000 characters.'
      });
    }

    // 2. Send the user's message to the admin inbox
    await transporter.sendMail({
      from: `"Library Contact Form" <${process.env.EMAIL}>`,
      to: process.env.EMAIL,
      replyTo: cleanEmail, // Safe sanitized reply-to address
      subject: `New Contact Message from ${cleanName}`,
      text: `Name: ${cleanName}\nEmail: ${cleanEmail}\n\nMessage:\n${cleanMessage}`
    });

    // 3. Return JSON confirmation
    return res.status(200).json({
      success: true,
      message: 'Your query has been sent successfully.'
    });
  } catch (error) {
    console.error('Nodemailer Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error: ' + error.message
    });
  }
};
