import { escapeHtml } from "./utils";

export interface AdminNotificationEmailParams {
  customerName: string;
  email: string;
  phone?: string;
  serviceCategory: string;
  issueDescription: string;
  enquiryId: string;
  crmLink: string;
  submittedAt?: Date;
}

export function renderAdminNotificationEmail(params: AdminNotificationEmailParams): {
  html: string;
  text: string;
} {
  const {
    customerName,
    email,
    phone,
    serviceCategory,
    issueDescription,
    enquiryId,
    crmLink,
    submittedAt = new Date(),
  } = params;

  const safeCustomerName = escapeHtml(customerName);
  const safeEmail = escapeHtml(email);
  const safePhone = phone ? escapeHtml(phone) : "Not provided";
  const safeServiceCategory = escapeHtml(serviceCategory);
  const safeIssueDescription = escapeHtml(issueDescription);
  const safeEnquiryId = escapeHtml(enquiryId);
  const safeTimestamp = submittedAt.toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>New Customer Enquiry: ${safeEnquiryId}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
    .header { background-color: #0A192F; padding: 24px 32px; border-bottom: 3px solid #0066FF; }
    .header h1 { color: #ffffff; margin: 0; font-size: 18px; }
    .content { padding: 32px; color: #1E293B; line-height: 1.6; }
    .field { margin-bottom: 16px; }
    .label { font-size: 12px; text-transform: uppercase; color: #64748B; font-weight: 700; margin-bottom: 4px; }
    .value { font-size: 15px; color: #0A192F; font-weight: 500; }
    .issue-box { background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 20px 0; white-space: pre-wrap; font-size: 14px; color: #334155; }
    .btn { display: inline-block; background-color: #0066FF; color: #ffffff !important; padding: 12px 24px; border-radius: 8px; font-weight: 600; text-decoration: none; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>New Customer Enquiry: ${safeEnquiryId}</h1>
    </div>
    <div class="content">
      <div class="field">
        <div class="label">Customer Name</div>
        <div class="value">${safeCustomerName}</div>
      </div>
      <div class="field">
        <div class="label">Email Address</div>
        <div class="value"><a href="mailto:${safeEmail}" style="color: #0066FF; text-decoration: none;">${safeEmail}</a></div>
      </div>
      <div class="field">
        <div class="label">Phone</div>
        <div class="value">${safePhone}</div>
      </div>
      <div class="field">
        <div class="label">Service Category</div>
        <div class="value" style="color: #0066FF; font-weight: 700;">${safeServiceCategory}</div>
      </div>
      <div class="field">
        <div class="label">Submission Timestamp</div>
        <div class="value">${escapeHtml(safeTimestamp)} (AEST)</div>
      </div>
      <div class="field">
        <div class="label">Issue Description</div>
        <div class="issue-box">${safeIssueDescription}</div>
      </div>

      <a href="${escapeHtml(crmLink)}" class="btn">Open in IT Geek CRM &rarr;</a>
    </div>
  </div>
</body>
</html>`;

  const text = `New Customer Enquiry: ${enquiryId}

Customer Name: ${customerName}
Email: ${email}
Phone: ${phone || "Not provided"}
Service Category: ${serviceCategory}
Submitted: ${safeTimestamp} (AEST)

Issue Description:
${issueDescription}

CRM Enquiry Link:
${crmLink}
`;

  return { html, text };
}
