import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

const COMPANY_NAME = "Quintype Technologies India Limited";
const FINANCE_EMAIL = "finance@quintype.com";

function createTransporter() {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    throw new Error(
      "Email not configured. Add SMTP_USER and SMTP_PASS to .env.local (use a Gmail App Password if using Gmail) and restart the dev server."
    );
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  return { transporter, smtpUser };
}

function parseDueDate(dueDate) {
  if (!dueDate) return null;
  const d = new Date(dueDate);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isDueToday(dueDate) {
  const d = parseDueDate(dueDate);
  if (!d) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d.getTime() === today.getTime();
}

function formatAmountINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export async function POST() {
  try {
    const baseDir = process.cwd();
    const indexPath = path.join(baseDir, "public", "invoices", "invoices_index.json");

    if (!fs.existsSync(indexPath)) {
      return NextResponse.json(
        { success: false, error: "invoices_index.json not found." },
        { status: 404 }
      );
    }

    const raw = fs.readFileSync(indexPath, "utf8");
    let invoices = [];
    try {
      invoices = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { success: false, error: "Failed to parse invoices_index.json." },
        { status: 500 }
      );
    }

    const { transporter, smtpUser } = createTransporter();
    const fromEmail = process.env.EMAIL_FROM?.trim() || smtpUser;

    const dueTodayInvoices = [];
    invoices.forEach((inv, idx) => {
      const alreadySent = inv.reminderSent === true;
      const hasEmail = !!inv.email;
      const notRejected = inv.status !== "Rejected";
      if (hasEmail && notRejected && !alreadySent && isDueToday(inv.dueDate)) {
        dueTodayInvoices.push({ inv, idx });
      }
    });

    if (!dueTodayInvoices.length) {
      return NextResponse.json({
        success: true,
        sent: 0,
        message: "No overdue invoices needing reminders.",
      });
    }

    let sent = 0;
    const failures = [];

    for (const { inv, idx } of dueTodayInvoices) {
      const customerName = inv.customer || "Customer";
      const to = String(inv.email).trim();
      const amountDisplay = formatAmountINR(inv.amount);
      const dueDateDisplay = inv.dueDate || "the due date mentioned in your invoice";

      const subject = "Reminder: Overdue Invoices | Quintype";

      const logoPath = path.join(baseDir, "public", "email_logo.png");
      const logoCid = "quintype-logo";
      const hasLogo = fs.existsSync(logoPath);
      const logoHtml = hasLogo
        ? `<div style="text-align: center; margin-bottom: 24px;">
    <img src="cid:${logoCid}" alt="Quintype" style="max-width: 200px; height: auto;" />
  </div>`
        : `<div style="text-align: center; margin-bottom: 24px;">
    <div style="display: inline-flex; align-items: center; gap: 12px;">
      <span style="display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 50%; background: #000; color: #fff; font-weight: bold; font-size: 22px;">Q</span>
      <span style="width: 1px; height: 32px; background: #d4d4d4;"></span>
      <span style="font-weight: bold; font-size: 24px; color: #000; letter-spacing: 0.02em;">Quintype</span>
    </div>
  </div>`;

      const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 24px; background: #fff;">
  ${logoHtml}
  <h1 style="text-align: center; font-size: 22px; font-weight: bold; color: #6b21a8; margin: 0 0 24px 0;">Reminder: Overdue Invoices</h1>
  <p style="margin: 0 0 16px 0;">This is an automated reminder regarding your outstanding invoices with <em>${COMPANY_NAME}</em>.</p>
  <p style="margin: 0 0 16px 0;">Our records indicate that you have an overdue invoice for <strong>${customerName}</strong> amounting to <strong>${amountDisplay}</strong>.</p>
  <p style="margin: 0 0 16px 0;">Please settle the overdue balance by <strong>${dueDateDisplay}</strong>.</p>
  <p style="margin: 0 0 16px 0;">We appreciate your prompt attention to this matter. Should you have any queries, please contact our billing department at <a href="mailto:${FINANCE_EMAIL}" style="color: #2563eb;">${FINANCE_EMAIL}</a>.</p>
  <p style="margin: 0 0 16px 0;">Thank you for your prompt attention to this matter.</p>
  <p style="margin: 24px 0 0 0;">Best regards,</p>
  <p style="margin: 4px 0 0 0; font-weight: 600;">Finance Team</p>
  <p style="margin: 4px 0 0 0;">Quintype</p>
  <p style="margin-top: 32px; font-size: 12px; color: #666; text-align: center;">This is a system generated email. Contact <a href="mailto:${FINANCE_EMAIL}" style="color: #2563eb;">${FINANCE_EMAIL}</a> for your billing assistance</p>
</body>
</html>`;

      try {
        const attachments = [];
        if (hasLogo) {
          attachments.push({
            filename: "email_logo.png",
            path: logoPath,
            cid: logoCid,
          });
        }
        await transporter.sendMail({
          from: `"${COMPANY_NAME}" <${fromEmail}>`,
          to,
          subject,
          html: htmlBody,
          attachments,
        });
        sent += 1;
        invoices[idx] = {
          ...inv,
          reminderSent: true,
          reminderSentAt: new Date().toISOString(),
        };
      } catch (err) {
        console.error("send-overdue-reminders error for", to, err);
        failures.push({ id: inv.id || idx, to, error: err.message || String(err) });
      }
    }

    try {
      fs.writeFileSync(indexPath, JSON.stringify(invoices, null, 2), "utf8");
    } catch (e) {
      console.error("Failed to update invoices_index.json after reminders:", e);
    }

    return NextResponse.json({
      success: true,
      sent,
      failed: failures.length,
      failures,
    });
  } catch (err) {
    console.error("send-overdue-reminders fatal error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to send overdue reminders." },
      { status: 500 }
    );
  }
}

