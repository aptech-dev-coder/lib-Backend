import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

// Create the transporter once when the server starts
export const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false, // true for port 465, false for 587
  auth: {
    user: process.env.EMAIL,
    pass: process.env.PASS, // Must be a 16-character Google App Password
  },
});


export const sendMail = async (email, subject, message) =>{
    await transporter.sendMail({
        from:`Library app <${process.env.EMAIL}>`,
        to: `${email} `,
        subject:`${subject}`,
        html:`${message}`
    })
}