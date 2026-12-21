const nodemailer = require('nodemailer');
require('dotenv').config();

// Transporter configuration
// USAGE: Add EMAIL_USER and EMAIL_APP_PASSWORD to your .env file
// For Gmail: Use an "App Password", not your main password.
const transporter = nodemailer.createTransport({
    service: 'gmail', // Easy setup for Gmail
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

/**
 * Sends a 6-digit OTP to the specified email
 * @param {string} toEmail 
 * @param {string} otpCode 
 */
async function sendOTPEmail(toEmail, otpCode) {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("WARNING: Email credentials not found in .env. OTP will NOT be sent.");
        console.log(`[MOCK EMAIL] To: ${toEmail}, Code: ${otpCode}`);
        return true; // Return true to allow testing without real email
    }

    const mailOptions = {
        from: `"PrepTalk AI" <${process.env.EMAIL_USER}>`,
        to: toEmail,
        subject: 'Your Verification Code',
        html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #4f46e5;">Verify Your Account</h2>
                <p>Thanks for signing up! Please use the following code to verify your email address:</p>
                <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
                    <span style="font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #111;">${otpCode}</span>
                </div>
                <p>This code will expire in 10 minutes.</p>
                <p style="font-size: 12px; color: #666;">If you didn't request this, please ignore this email.</p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`OTP sent to ${toEmail}`);
        return true;
    } catch (error) {
        console.error('Error sending email:', error);
        return false;
    }
}

module.exports = { sendOTPEmail };
