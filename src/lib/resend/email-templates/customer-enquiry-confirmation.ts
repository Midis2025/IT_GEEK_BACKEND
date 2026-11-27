import { escapeHtml } from "./utils";

export interface CustomerConfirmationEmailParams {
  customerName: string;
  enquiryId: string;
  serviceCategory: string;
  issueDescription?: string;
  supportHours?: string;
  supportEmail?: string;
  supportPhone?: string;
}

export function renderCustomerConfirmationEmail(params: CustomerConfirmationEmailParams): {
  html: string;
  text: string;
} {
  const {
    customerName,
    enquiryId,
    serviceCategory,
    issueDescription,
    supportHours = "Mon–Fri, 9am–6pm AEST",
    supportEmail = "support@itgeek.com.au",
    supportPhone = "1300 000 000",
  } = params;

  const safeCustomerName = escapeHtml(customerName);
  const safeEnquiryId = escapeHtml(enquiryId);
  const safeServiceCategory = escapeHtml(serviceCategory);
  const safeIssueDescription = issueDescription ? escapeHtml(issueDescription) : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>We have received your enquiry - IT Geek</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
    .header { background-color: #0A192F; padding: 32px 40px; text-align: left; }
    .header h1 { color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
    .header span { color: #0066FF; }
    .content { padding: 40px; color: #1E293B; line-height: 1.6; }
    .badge { display: inline-block; background-color: #EBF3FF; color: #0066FF; padding: 6px 14px; border-radius: 20px; font-weight: 600; font-size: 14px; margin-bottom: 20px; }
    .details-box { background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin: 24px 0; }
    .details-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
    .details-label { color: #64748B; font-weight: 500; }
    .details-val { color: #0A192F; font-weight: 600; }
    .summary-box { background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 6px; padding: 12px; font-size: 13px; color: #334155; margin-top: 8px; white-space: pre-wrap; }
    .footer { background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px 40px; font-size: 13px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>IT <span>GEEK</span></h1>
    </div>
    <div class="content">
      <div class="badge">Reference: ${safeEnquiryId}</div>
      <h2 style="margin-top: 0; color: #0A192F;">Hi ${safeCustomerName},</h2>
      <p>Thank you for reaching out to IT Geek. We have safely received your support enquiry. An IT Geek technician is reviewing your request and will contact you shortly.</p>
      
      <div class="details-box">
        <div class="details-row"><span class="details-label">Enquiry Reference:</span> <span class="details-val">${safeEnquiryId}</span></div>
        <div class="details-row"><span class="details-label">Service Requested:</span> <span class="details-val">${safeServiceCategory}</span></div>
        <div class="details-row"><span class="details-label">Support Hours:</span> <span class="details-val">${escapeHtml(supportHours)}</span></div>
        ${
          safeIssueDescription
            ? `<div style="margin-top: 12px;"><span class="details-label">Request Summary:</span><div class="summary-box">${safeIssueDescription}</div></div>`
            : ""
        }
      </div>

      <h3 style="font-size: 16px; color: #0A192F; margin-top: 24px;">What happens next?</h3>
      <p style="margin-bottom: 8px;">1. A specialist will assess your request.</p>
      <p style="margin-bottom: 8px;">2. We will contact you via email or phone with recommended next steps.</p>
      <p>3. If immediate assistance is needed during support hours, you can reach us on <strong>${escapeHtml(supportPhone)}</strong>.</p>
      
      <p style="margin-top: 32px;">Kind regards,<br><strong>The IT Geek Support Team</strong></p>
    </div>
    <div class="footer">
      <p>IT Geek &bull; ${escapeHtml(supportPhone)} &bull; ${escapeHtml(supportEmail)}</p>
      <p style="margin: 0;">We protect your privacy. Nothing is accessed on your device without your explicit permission.</p>
    </div>
  </div>
</body>
</html>`;

  const text = `Hi ${customerName},

Thank you for reaching out to IT Geek. We have received your support enquiry.

Enquiry Reference: ${enquiryId}
Service Requested: ${serviceCategory}
Support Hours: ${supportHours}
${issueDescription ? `Request Summary: ${issueDescription}\n` : ""}

What happens next:
1. A specialist will assess your request.
2. We will contact you via email or phone with recommended next steps.
3. If immediate assistance is needed, call us on ${supportPhone}.

Kind regards,
The IT Geek Support Team
${supportEmail} | ${supportPhone}
`;

  return { html, text };
}
