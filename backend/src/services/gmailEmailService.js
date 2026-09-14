import nodemailer from 'nodemailer';
import logger from '../config/logger.js';

// Gmail SMTP configuration - completely free and reliable
let transporter = null;

const initializeGmailService = () => {
  if (transporter) return transporter;
  
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    logger.error('⚠️ Gmail credentials not found in environment variables');
    logger.info('📋 Required: GMAIL_USER and GMAIL_APP_PASSWORD');
    throw new Error('Gmail credentials required for email service');
  }
  
  try {
    transporter = nodemailer.createTransporter({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD
      }
    });
    
    logger.info(`📧 Gmail SMTP service initialized with: ${process.env.GMAIL_USER}`);
    return transporter;
  } catch (error) {
    logger.error('Failed to initialize Gmail SMTP:', error.message);
    throw error;
  }
};

// Send email using Gmail SMTP
const sendEmail = async (emailOptions) => {
  try {
    const gmailTransporter = initializeGmailService();
    
    const emailData = {
      from: `"Trivana Mental Health" <${process.env.GMAIL_USER}>`,
      ...emailOptions
    };
    
    logger.info(`📧 Sending email to: ${emailOptions.to}`);
    logger.info(`📧 Subject: ${emailOptions.subject}`);
    
    const info = await gmailTransporter.sendMail(emailData);
    
    logger.info(`✅ Email sent successfully! Message ID: ${info.messageId}`);
    return { id: info.messageId, accepted: info.accepted };
  } catch (error) {
    logger.error(`❌ Failed to send email: ${error.message}`);
    throw error;
  }
};

// Send verification email
const sendVerificationEmail = async (email, verificationCode, firstName) => {
  try {
    logger.info(`📧 Preparing verification email for: ${email}`);
    
    const emailOptions = {
      to: email,
      subject: 'Your Verification Code - Trivana',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Email Verification - Trivana</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #6366F1, #8B5CF6, #EC4899); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .code-container { background: #fff; border: 2px dashed #6366F1; border-radius: 10px; padding: 25px; margin: 25px 0; text-align: center; }
            .verification-code { font-size: 32px; font-weight: bold; color: #6366F1; letter-spacing: 8px; margin: 10px 0; font-family: 'Courier New', monospace; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
            .warning { background: #fff3cd; border: 1px solid #ffeaa7; color: #856404; padding: 15px; border-radius: 5px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>🌟 Welcome to Trivana!</h1>
            <p>Your Mental Wellness Journey Starts Here</p>
          </div>
          <div class="content">
            <h2>Hi ${firstName}! 👋</h2>
            <p>Thank you for joining Trivana, the mental health support platform designed specifically for college students.</p>
            <p>To complete your registration, please enter this verification code in the app:</p>
            
            <div class="code-container">
              <p style="margin: 0; color: #666; font-size: 14px;">Your Verification Code</p>
              <div class="verification-code">${verificationCode}</div>
              <p style="margin: 0; color: #666; font-size: 12px;">Enter this code in the Trivana app</p>
            </div>
            
            <div class="warning">
              <strong>⚠️ Important:</strong>
              <ul style="margin: 10px 0 0 0;">
                <li>This code expires in <strong>10 minutes</strong></li>
                <li>Never share this code with anyone</li>
                <li>If you didn't request this, please ignore this email</li>
              </ul>
            </div>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Trivana Mental Health. All rights reserved.</p>
          </div>
        </body>
        </html>
      `
    };

    const result = await sendEmail(emailOptions);
    logger.info(`📧 Verification email sent successfully to ${email}`);
    return result;
  } catch (error) {
    logger.error(`❌ Failed to send verification email to ${email}: ${error.message}`);
    throw error;
  }
};

// Send password reset code email
const sendPasswordResetCodeEmail = async (email, resetCode, firstName) => {
  try {
    logger.info(`📧 Preparing password reset email for: ${email}`);
    
    const emailOptions = {
      to: email,
      subject: 'Password Reset Code - Trivana',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Password Reset Code - Trivana</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #6366F1, #8B5CF6); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .code-container { background: #fff; border: 2px dashed #6366F1; border-radius: 10px; padding: 25px; margin: 25px 0; text-align: center; }
            .reset-code { font-size: 32px; font-weight: bold; color: #6366F1; letter-spacing: 8px; margin: 10px 0; font-family: 'Courier New', monospace; }
            .alert { background: #fff3cd; border: 1px solid #ffeaa7; color: #856404; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>🔒 Password Reset Request</h1>
            <p>Trivana Mental Health</p>
          </div>
          <div class="content">
            <h2>Hi ${firstName},</h2>
            <p>We received a request to reset your password for your Trivana account. Enter this code in the app to create a new password:</p>
            
            <div class="code-container">
              <p style="margin: 0; color: #666; font-size: 14px;">Your Password Reset Code</p>
              <div class="reset-code">${resetCode}</div>
              <p style="margin: 0; color: #666; font-size: 12px;">Enter this code in the Trivana app</p>
            </div>
            
            <div class="alert">
              <strong>⚠️ Important Security Notice:</strong>
              <ul style="margin: 10px 0 0 0;">
                <li>This code expires in <strong>10 minutes</strong></li>
                <li>Never share this code with anyone</li>
                <li>If you didn't request this reset, please ignore this email</li>
              </ul>
            </div>
            
            <p>If you didn't request a password reset, your account is still secure and no action is needed.</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Trivana Mental Health. All rights reserved.</p>
          </div>
        </body>
        </html>
      `
    };

    const result = await sendEmail(emailOptions);
    logger.info(`📧 Password reset email sent successfully to ${email}`);
    return result;
  } catch (error) {
    logger.error(`❌ Failed to send password reset email to ${email}: ${error.message}`);
    throw error;
  }
};

// Send welcome email after profile completion
const sendWelcomeEmail = async (email, firstName, stressLevel = 'moderate') => {
  try {
    logger.info(`📧 Preparing welcome email for: ${email}`);
    
    const getStressLevelMessage = (level) => {
      switch(level) {
        case 'low':
          return 'Great news! Your stress levels look well-managed. Keep up the good work!';
        case 'moderate':
          return 'You\'re doing okay, but we have some great resources to help you feel even better.';
        case 'high':
          return 'We understand you\'re going through a challenging time. We\'re here to support you.';
        case 'critical':
          return 'Your wellbeing is our priority. We strongly encourage you to reach out for professional support.';
        default:
          return 'We\'re here to support your mental health journey.';
      }
    };

    const emailOptions = {
      to: email,
      subject: 'Welcome to Your Wellness Journey! - Trivana',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome to Trivana - Your Journey Begins!</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #6366F1, #8B5CF6, #EC4899); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .highlight-box { background: #e8f3ff; border-left: 4px solid #6366F1; padding: 20px; margin: 20px 0; border-radius: 0 5px 5px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>🎉 Welcome to Trivana, ${firstName}!</h1>
            <p>Your Personalized Mental Wellness Journey Starts Now</p>
          </div>
          <div class="content">
            <h2>Congratulations on completing your profile! 🌟</h2>
            <p>You've taken an important step towards better mental health and we're excited to support you on this journey.</p>
            
            <div class="highlight-box">
              <h3 style="margin-top: 0; color: #6366F1;">Your Assessment Results</h3>
              <p style="margin-bottom: 0;">${getStressLevelMessage(stressLevel)}</p>
            </div>

            <h3>What's Available to You:</h3>
            <ul>
              <li><strong>🎯 Personalized Resources:</strong> Content tailored to your specific needs</li>
              <li><strong>📊 Progress Tracking:</strong> Monitor your wellness journey over time</li>
              <li><strong>🤝 Community Support:</strong> Connect with other students</li>
              <li><strong>🚨 Crisis Resources:</strong> 24/7 access to emergency mental health support</li>
            </ul>

            <div style="background: #f0f9ff; padding: 20px; border-radius: 5px; margin: 20px 0;">
              <h3 style="color: #0369a1; margin-top: 0;">Remember: You're Not Alone 💙</h3>
              <p style="margin-bottom: 0;">Mental health is a journey, not a destination. Every step you take towards self-care is worth celebrating.</p>
            </div>
          </div>
          <div class="footer">
            <p><strong>Crisis Support:</strong> If you're in immediate danger, call 911</p>
            <p><strong>24/7 Support:</strong> National Suicide Prevention Lifeline: 988</p>
            <p>&copy; ${new Date().getFullYear()} Trivana Mental Health. All rights reserved.</p>
          </div>
        </body>
        </html>
      `
    };

    const result = await sendEmail(emailOptions);
    logger.info(`📧 Welcome email sent successfully to ${email}`);
    return result;
  } catch (error) {
    logger.error(`❌ Failed to send welcome email to ${email}: ${error.message}`);
    throw error;
  }
};

export default {
  sendVerificationEmail,
  sendPasswordResetCodeEmail,
  sendWelcomeEmail
};