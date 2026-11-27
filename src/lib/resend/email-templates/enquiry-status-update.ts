import { escapeHtml } from "./utils";

export interface EnquiryStatusUpdateEmailParams {
  customerName: string;
  enquiryId: string;
  serviceCategory: string;
  oldStatus?: string;
  newStatus: string;
  updateNote?: string;
  supportPhone?: string;
  supportEmail?: string;
}

export function renderEnquiryStatusUpdateEmail(params: EnquiryStatusUpdateEmailParams): {
  html: string;
  text: string;
} {
  const {
    customerName,
    enquiryId,
    serviceCategory,
    newStatus,
    updateNote,
    supportPhone = "1300 000 000",
    supportEmail = "support@itgeek.com.au",
  } = params;

  const safeName = escapeHtml(customerName);
  const safeEnquiryId = escapeHtml(enquiryId);
  const safeCategory = escapeHtml(serviceCategory);
  const safeStatus = escapeHtml(newStatus);
  const safeNote = updateNote ? escapeHtml(updateNote) : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Status Update: Enquiry ${safeEnquiryId}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
    .header { background-color: #0A192F; padding: 32px 40px; text-align: left; }
    .header h1 { color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; }
    .header span { color: #0066FF; }
    .content { padding: 40px; color: #1E293B; line-height: 1.6; }
    .status-badge { display: inline-block; background-color: #EBF3FF; color: #0066FF; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 14px; }
    .box { background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin: 24px 0; }
    .note-box { background-color: #FFFFFF; border-left: 4px solid #0066FF; border: 1px solid #E2E8F0; padding: 12px 16px; margin-top: 12px; border-radius: 4px; font-size: 14px; color: #334155; }
    .footer { background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px 40px; font-size: 13px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>IT <span>GEEK</span></h1>
    </div>
    <div class="content">
      <h2 style="margin-top: 0; color: #0A192F;">Hi ${safeName},</h2>
      <p>There is an update on your support enquiry <strong>${safeEnquiryId}</strong>.</p>
      
      <div class="box">
        <div style="margin-bottom: 8px;"><strong>Enquiry Reference:</strong> ${safeEnquiryId}</div>
        <div style="margin-bottom: 8px;"><strong>Service:</strong> ${safeCategory}</div>
        <div style="margin-bottom: 8px;"><strong>New Status:</strong> <span class="status-badge">${safeStatus}</span></div>
        ${safeNote ? `<div style="margin-top: 14px;"><strong>Technician Note:</strong><div class="note-box">${safeNote}</div></div>` : ""}
      </div>

      <p>If you have any questions or additional details to share, simply reply to this email or call us on <strong>${escapeHtml(supportPhone)}</strong>.</p>
      <p style="margin-top: 32px;">Kind regards,<br><strong>The IT Geek Support Team</strong></p>
    </div>
    <div class="footer">
      <p>IT Geek &bull; ${escapeHtml(supportPhone)} &bull; ${escapeHtml(supportEmail)}</p>
    </div>
  </div>
</body>
</html>`;

  const text = `Hi ${customerName},

There is an update on your support enquiry:

Enquiry Reference: ${enquiryId}
Service: ${serviceCategory}
New Status: ${newStatus}
${updateNote ? `\nTechnician Note:\n${updateNote}\n` : ""}

If you have questions, call us on ${supportPhone} or reply to this email.

Kind regards,
The IT Geek Support Team
${supportEmail} | ${supportPhone}
`;

  return { html, text };
}
