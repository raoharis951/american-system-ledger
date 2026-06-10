/**
 * SMTP and Email Dispatch Utility
 * Triggers server-side email transmissions via our secure /api/send-email gateway
 */

import { getApiUrl } from './api';

export async function sendSmtpEmail(to: string, subject: string, bodyText: string): Promise<{ success: boolean; simulated?: boolean; messageId?: string; details?: any; error?: string }> {
  try {
    const response = await fetch(getApiUrl('/api/send-email'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        subject,
        text: bodyText,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #020617; border: 1px solid #1e293b; border-radius: 16px; color: #f1f5f9;">
            <div style="text-align: center; margin-bottom: 24px;">
              <span style="font-size: 24px; font-weight: 800; letter-spacing: 1.5px; color: #10b981;">AMERICAN SYSTEM</span>
              <div style="font-size: 10px; font-family: monospace; color: #64748b; margin-top: 4px;">FOOD EXPENSE SPLITTER</div>
            </div>
            
            <div style="padding: 20px; background-color: #0b1329; border-radius: 12px; border: 1px solid #1e293b; margin-bottom: 20px;">
              <h3 style="color: #ffffff; font-size: 16px; margin-top: 0;">${subject}</h3>
              <p style="font-size: 14px; line-height: 1.6; color: #cbd5e1; margin-bottom: 12px;">
                ${bodyText.replace(/\n/g, '<br />')}
              </p>
            </div>
            
            <hr style="border: none; border-top: 1px solid #1e293b; margin: 24px 0;" />
            
            <div style="text-align: center; font-size: 11px; color: #64748b; font-family: monospace;">
              <p>This is a secure, automated system dispatch. Do not reply directly.</p>
              <p style="margin-top: 6px;">American System Foodsharing Corporation &copy; 2026</p>
            </div>
          </div>
        `
      })
    });
    return await response.json();
  } catch (error) {
    console.error('Failed to dispatch SMTP email via API:', error);
    return { success: false, error: String(error) };
  }
}
