import { escapeHtml } from "./utils";

export interface EmployeeInvitationEmailParams {
  employeeEmail: string;
  role: string;
  invitationLink: string;
  inviterName: string;
}

export function renderEmployeeInvitationEmail(params: EmployeeInvitationEmailParams): {
  html: string;
  text: string;
} {
  const { role, invitationLink, inviterName } = params;

  const safeRole = escapeHtml(role);
  const safeInviter = escapeHtml(inviterName);
  const safeLink = escapeHtml(invitationLink);

  const html = `<!DOCTYPE html>
<html lang="en">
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
      <p><strong>${safeInviter}</strong> has invited you to access the IT Geek CRM as a <strong>${safeRole}</strong>.</p>
      <p>Click the button below to accept your invitation and set up your secure account password:</p>
      
      <a href="${safeLink}" class="btn">Accept Invitation & Set Password &rarr;</a>

      <p style="font-size: 13px; color: #64748B;">This invitation link is single-use and will expire in 48 hours. If you did not expect this invitation, please disregard this email.</p>
    </div>
    <div class="footer">
      <p>&copy; ${new Date().getFullYear()} IT Geek Australia. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;

  const text = `You've been invited to IT Geek CRM

${inviterName} has invited you to access the IT Geek CRM as a ${role}.

Accept your invitation and set your password here:
${invitationLink}

This link is single-use and expires in 48 hours.
`;

  return { html, text };
}
