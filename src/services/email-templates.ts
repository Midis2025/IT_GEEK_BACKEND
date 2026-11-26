/**
 * Professional HTML Email Templates for IT Geek CRM
 */

export function getCustomerConfirmationEmailHtml(params: {
  customerName: string;
  enquiryId: string;
  serviceCategory: string;
  supportHours?: string;
  supportEmail?: string;
  supportPhone?: string;
}): string {
  const {
    customerName,
    enquiryId,
    serviceCategory,
    supportHours = "Mon–Fri, 9am–6pm AEST",
    supportEmail = "support@itgeek.com.au",
    supportPhone = "1300 000 000",
  } = params;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>We have received your enquiry</title>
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
    .footer { background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px 40px; font-size: 13px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>IT <span>GEEK</span></h1>
    </div>
    <div class="content">
      <div class="badge">Reference: ${enquiryId}</div>
      <h2 style="margin-top: 0; color: #0A192F;">Hi ${customerName},</h2>
      <p>Thank you for reaching out to IT Geek. We have received your support enquiry and an IT Geek specialist is currently reviewing your details.</p>
      
      <div class="details-box">
        <div class="details-row"><span class="details-label">Enquiry Reference:</span> <span class="details-val">${enquiryId}</span></div>
        <div class="details-row"><span class="details-label">Service Requested:</span> <span class="details-val">${serviceCategory}</span></div>
        <div class="details-row"><span class="details-label">Support Hours:</span> <span class="details-val">${supportHours}</span></div>
      </div>

      <p>One of our Microsoft 365 or security technicians will contact you shortly during our business support hours.</p>
      
      <p style="margin-top: 30px;">Kind regards,<br><strong>The IT Geek Support Team</strong></p>
    </div>
    <div class="footer">
      <p>IT Geek &bull; ${supportPhone} &bull; ${supportEmail}</p>
      <p style="margin: 0;">We protect your privacy. Nothing is accessed on your device without your explicit permission.</p>
    </div>
  </div>
</body>
</html>
`;
}

export function getAdminNotificationEmailHtml(params: {
  customerName: string;
  email: string;
  phone?: string;
  serviceCategory: string;
  issueDescription: string;
  enquiryId: string;
  crmLink: string;
}): string {
  const { customerName, email, phone, serviceCategory, issueDescription, enquiryId, crmLink } = params;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>New Enquiry: ${enquiryId}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
    .header { background-color: #0A192F; padding: 24px 32px; border-bottom: 3px solid #0066FF; }
    .header h1 { color: #ffffff; margin: 0; font-size: 18px; }
    .content { padding: 32px; color: #1E293B; line-height: 1.6; }
    .field { margin-bottom: 16px; }
    .label { font-size: 12px; text-transform: uppercase; color: #64748B; font-weight: 700; margin-bottom: 4px; }
    .value { font-size: 15px; color: #0A192F; font-weight: 500; }
    .issue-box { background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 20px 0; white-space: pre-wrap; font-size: 14px; }
    .btn { display: inline-block; background-color: #0066FF; color: #ffffff !important; padding: 12px 24px; border-radius: 8px; font-weight: 600; text-decoration: none; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>New Customer Enquiry: ${enquiryId}</h1>
    </div>
    <div class="content">
      <div class="field">
        <div class="label">Customer Name</div>
        <div class="value">${customerName}</div>
      </div>
      <div class="field">
        <div class="label">Email Address</div>
        <div class="value">${email}</div>
      </div>
      <div class="field">
        <div class="label">Phone</div>
        <div class="value">${phone || "Not provided"}</div>
      </div>
      <div class="field">
        <div class="label">Service Category</div>
        <div class="value" style="color: #0066FF; font-weight: 700;">${serviceCategory}</div>
      </div>
      <div class="field">
        <div class="label">Issue Description</div>
        <div class="issue-box">${issueDescription}</div>
      </div>

      <a href="${crmLink}" class="btn">Open in IT Geek CRM &rarr;</a>
    </div>
  </div>
</body>
</html>
`;
}

export function getEmployeeInvitationEmailHtml(params: {
  employeeEmail: string;
  role: string;
  invitationLink: string;
  inviterName: string;
}): string {
  const { role, invitationLink, inviterName } = params;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>You're invited to IT Geek CRM</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
    .header { background-color: #0A192F; padding: 32px 40px; }
    .header h1 { color: #ffffff; margin: 0; font-size: 22px; }
    .header span { color: #0066FF; }
    .content { padding: 40px; color: #1E293B; line-height: 1.6; }
    .btn { display: inline-block; background-color: #0066FF; color: #ffffff !important; padding: 14px 28px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 24px 0; }
    .footer { background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px 40px; font-size: 13px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>IT <span>GEEK</span> CRM</h1>
    </div>
    <div class="content">
      <h2 style="margin-top: 0; color: #0A192F;">You've been invited to join the team</h2>
      <p><strong>${inviterName}</strong> has invited you to access the IT Geek CRM as a <strong>${role}</strong>.</p>
      <p>Click the button below to accept your invitation and set up your secure account password:</p>
      
      <a href="${invitationLink}" class="btn">Accept Invitation & Set Password &rarr;</a>

      <p style="font-size: 13px; color: #64748B;">This invitation link is single-use and will expire in 48 hours. If you did not expect this invitation, please disregard this email.</p>
    </div>
    <div class="footer">
      <p>&copy; ${new Date().getFullYear()} IT Geek Australia. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;
}
