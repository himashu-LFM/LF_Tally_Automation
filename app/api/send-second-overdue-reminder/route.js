import { NextResponse } from "next/server";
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
    auth: { user: smtpUser, pass: smtpPass },
  });
  return { transporter, smtpUser };
}

function isAtLeast7DaysOverdue(dueDate) {
  if (!dueDate) return false;
  const d = new Date(dueDate);
  if (Number.isNaN(d.getTime())) return false;
  const today = new Date();
  d.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 7;
}

function formatAmountINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { to, customerName, amount, dueDate } = body || {};

    if (!to || typeof to !== "string" || !to.trim()) {
      return NextResponse.json(
        { success: false, error: "Customer email (to) is required." },
        { status: 400 }
      );
    }

    if (!isAtLeast7DaysOverdue(dueDate)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Second follow-up can only be sent 7 or more days after the due date.",
        },
        { status: 400 }
      );
    }

    const { transporter, smtpUser } = createTransporter();
    const fromEmail = process.env.EMAIL_FROM?.trim() || smtpUser;
    const toEmail = to.trim();
    const displayName = customerName || "Customer";
    const amountDisplay = formatAmountINR(amount);
    const dueDateDisplay = dueDate || "the due date mentioned in your invoice";

    const subject = "Reminder: Overdue Invoices | Quintype";

    const baseDir = process.cwd();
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
  <p style="margin: 0 0 16px 0;">Our records indicate that you have an overdue invoice for <strong>${displayName}</strong> amounting to <strong>${amountDisplay}</strong>.</p>
  <p style="margin: 0 0 16px 0;">Please settle the overdue balance by <strong>${dueDateDisplay}</strong>.</p>
  <p style="margin: 0 0 16px 0;">We appreciate your prompt attention to this matter. Should you have any queries, please contact our billing department at <a href="mailto:${FINANCE_EMAIL}" style="color: #2563eb;">${FINANCE_EMAIL}</a>.</p>
  <p style="margin: 0 0 16px 0;">Thank you for your prompt attention to this matter.</p>
  <p style="margin: 24px 0 0 0;">Best regards,</p>
  <p style="margin: 4px 0 0 0; font-weight: 600;">Finance Team</p>
  <p style="margin: 4px 0 0 0;">Quintype</p>
  <p style="margin-top: 32px; font-size: 12px; color: #666; text-align: center;">This is a system generated email. Contact <a href="mailto:${FINANCE_EMAIL}" style="color: #2563eb;">${FINANCE_EMAIL}</a> for your billing assistance</p>
</body>
</html>`;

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
      to: toEmail,
      subject,
      html: htmlBody,
      attachments,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("send-second-overdue-reminder error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to send second follow-up." },
      { status: 500 }
    );
  }
}

