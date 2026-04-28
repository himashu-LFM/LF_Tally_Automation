import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import nodemailer from "nodemailer";

const COMPANY_NAME = "Quintype Technologies India Limited";

/**
 * POST /api/send-invoice-email
 * Body: { to: string, customerName: string, pdfPath: string, amount: string, dueDate: string }
 * Sends a fixed-format email with the invoice PDF attached to the customer.
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { to, customerName, pdfPath, amount, dueDate } = body;

    if (!to || typeof to !== "string" || !to.trim()) {
      return NextResponse.json(
        { success: false, error: "Customer email (to) is required." },
        { status: 400 }
      );
    }

    const email = to.trim();

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS;
    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Email not configured. Add SMTP_USER and SMTP_PASS to .env.local (use a Gmail App Password if using Gmail) and restart the dev server.",
        },
        { status: 503 }
      );
    }

    // Resolve PDF path: pdfPath is e.g. "/invoices/INV_xxx.pdf" -> public/invoices/INV_xxx.pdf
    const baseDir = process.cwd();
    const publicPath = path.join(baseDir, "public", pdfPath.replace(/^\//, ""));
    if (!fs.existsSync(publicPath)) {
      return NextResponse.json(
        { success: false, error: "Invoice PDF file not found." },
        { status: 404 }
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

    const fromEmail = process.env.EMAIL_FROM?.trim() || smtpUser;
    const shortToFullMonth = {
      Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June",
      Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December",
    };
    let invoiceTitleMonthYear = "Invoice";
    if (dueDate && typeof dueDate === "string") {
      const match = dueDate.match(/(\w+)\s+(\d{4})/);
      if (match) {
        const month = shortToFullMonth[match[1]] || match[1];
        invoiceTitleMonthYear = `Invoice | ${month} ${match[2]}`;
      }
    }
    const subject = invoiceTitleMonthYear;

    const financeEmail = "finance@quintype.com";

    // Inline logo image from public/email_logo.png if available.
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
  <h1 style="text-align: center; font-size: 22px; font-weight: bold; color: #6b21a8; margin: 0 0 24px 0;">${invoiceTitleMonthYear}</h1>
  <p style="margin: 0 0 16px 0;">Your monthly invoice from <em>${COMPANY_NAME}</em> is now available. Please find the invoice attached to this email, which includes the invoice number, date, and total amount due.</p>
  <p style="margin: 0 0 16px 0;">To ensure uninterrupted access to our services, please ensure payment is made by the due date outlined in your contract.</p>
  <p style="margin: 0 0 16px 0;">If you have any queries or concerns regarding this invoice, please contact our billing department at <a href="mailto:${financeEmail}" style="color: #2563eb;">${financeEmail}</a></p>
  <p style="margin: 0 0 16px 0;">We appreciate your continued partnership and look forward to serving you.</p>
  <div style="margin: 20px 0; padding: 12px 16px; background: #fef9c3; border-radius: 4px;">
    <p style="margin: 0; font-size: 14px;"><strong>Note:</strong> Please deduct the <strong>TDS @ 0.10%</strong> as per the certificate number mentioned in the invoice in remarks section (Please ignore if not applicable)</p>
  </div>
  <p style="margin: 24px 0 0 0;">Best regards,</p>
  <p style="margin: 4px 0 0 0; font-weight: 600;">Finance Team</p>
  <p style="margin: 4px 0 0 0;">Quintype</p>
  <p style="margin-top: 32px; font-size: 12px; color: #666; text-align: center;">This is a system generated email. Contact <a href="mailto:${financeEmail}" style="color: #2563eb;">${financeEmail}</a> for your billing assistance</p>
</body>
</html>`;

    const fileName = path.basename(publicPath);

    const attachments = [
      {
        filename: fileName,
        content: fs.readFileSync(publicPath),
      },
    ];
    if (hasLogo) {
      attachments.push({
        filename: "email_logo.png",
        path: logoPath,
        cid: logoCid,
      });
    }

    const info = await transporter.sendMail({
      from: `"${COMPANY_NAME}" <${fromEmail}>`,
      to: email,
      subject,
      html: htmlBody,
      attachments,
    });

    return NextResponse.json({
      success: true,
      message: "Email sent successfully.",
      messageId: info.messageId,
    });
  } catch (err) {
    console.error("send-invoice-email error:", err);
    const code = err.code || err.responseCode;
    const isAuthError = code === "EAUTH" || code === 535;
    const friendlyMessage = isAuthError
      ? "Gmail login failed. Use a Gmail App Password (not your normal password). Enable 2-Step Verification, then create an App Password at: https://myaccount.google.com/apppasswords"
      : err.message || "Failed to send email.";
    return NextResponse.json(
      { success: false, error: friendlyMessage },
      { status: 500 }
    );
  }
}
