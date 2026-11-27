import { escapeHtml } from "./utils";

export interface FollowUpReminderEmailParams {
  recipientName: string;
  enquiryId?: string;
  customerName?: string;
  dueDate?: Date;
  notes: string;
  crmLink?: string;
}

export function renderFollowUpReminderEmail(params: FollowUpReminderEmailParams): {
  html: string;
  text: string;
} {
  const { recipientName, enquiryId, customerName, dueDate, notes, crmLink } = params;

  const safeName = escapeHtml(recipientName);
  const safeEnquiryId = enquiryId ? escapeHtml(enquiryId) : undefined;
  const safeCustomerName = customerName ? escapeHtml(customerName) : undefined;
  const safeNotes = escapeHtml(notes);
  const safeDueDate = dueDate
    ? dueDate.toLocaleString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium" })
    : "Due soon";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Follow-up Reminder - IT Geek</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
    .header { background-color: #0A192F; padding: 24px 32px; border-bottom: 3px solid #0066FF; }
    .header h1 { color: #ffffff; margin: 0; font-size: 18px; }
    .content { padding: 32px; color: #1E293B; line-height: 1.6; }
    .box { background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 14px; }
    .btn { display: inline-block; background-color: #0066FF; color: #ffffff !important; padding: 12px 24px; border-radius: 8px; font-weight: 600; text-decoration: none; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Follow-up Reminder: ${safeEnquiryId || "Customer Task"}</h1>
    </div>
    <div class="content">
      <h2 style="margin-top: 0; color: #0A192F;">Hi ${safeName},</h2>
      <p>This is a scheduled reminder to follow up on the following task:</p>
      
      <div class="box">
        ${safeEnquiryId ? `<div><strong>Enquiry:</strong> ${safeEnquiryId}</div>` : ""}
        ${safeCustomerName ? `<div><strong>Customer:</strong> ${safeCustomerName}</div>` : ""}
        <div><strong>Scheduled Date:</strong> ${escapeHtml(safeDueDate)}</div>
        <div style="margin-top: 10px;"><strong>Notes:</strong><br>${safeNotes}</div>
      </div>

      ${crmLink ? `<a href="${escapeHtml(crmLink)}" class="btn">View in CRM &rarr;</a>` : ""}
    </div>
  </div>
</body>
</html>`;

  const text = `Hi ${recipientName},

Follow-up Reminder:
${enquiryId ? `Enquiry: ${enquiryId}\n` : ""}${customerName ? `Customer: ${customerName}\n` : ""}Due: ${safeDueDate}

Notes:
${notes}

${crmLink ? `CRM Link: ${crmLink}` : ""}
`;

  return { html, text };
}
