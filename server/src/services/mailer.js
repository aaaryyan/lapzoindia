import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

// Sends contact-form messages to the owner through SMTP (Gmail, Zoho, Brevo, Amazon SES, ...).
let transport = null;
const configured = !!(env.SMTP_HOST && env.CONTACT_TO_EMAIL && env.SMTP_FROM);

export const mailConfigured = () => !!transport || configured;
export const setTransportForTests = (t) => { transport = t; };

function getTransport() {
  if (transport) return transport;
  if (!configured) return null;
  transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: env.SMTP_SECURE ? env.SMTP_SECURE === 'true' : env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return transport;
}

const oneLine = (s) => String(s).replace(/[\r\n]+/g, ' ').trim();

export async function sendContactEmail(m) {
  const t = getTransport();
  if (!t) return { status: 'not_configured' };
  try {
    await t.sendMail({
      from: env.SMTP_FROM,
      to: env.CONTACT_TO_EMAIL,
      replyTo: { name: oneLine(m.name), address: m.email },
      subject: `[Lapzo contact] ${oneLine(m.subject)}`.slice(0, 200),
      text: `New message from the Lapzo India website\n\nName:  ${oneLine(m.name)}\nEmail: ${m.email}\nPhone: ${m.phone || '-'}\nSubject: ${oneLine(m.subject)}\n\n${m.message}\n`,
    });
    return { status: 'sent' };
  } catch (e) {
    console.error('Contact email failed:', e.message);
    return { status: 'failed', error: String(e.message).slice(0, 300) };
  }
}
