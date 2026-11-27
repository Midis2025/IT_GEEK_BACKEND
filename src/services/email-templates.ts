/**
 * Centralized Reusable Email Templates for IT Geek CRM
 * Provides both HTML markup and plain-text alternatives with dynamic HTML escaping.
 */

export * from "../lib/resend/email-templates/utils";
export * from "../lib/resend/email-templates/customer-enquiry-confirmation";
export * from "../lib/resend/email-templates/admin-enquiry-notification";
export * from "../lib/resend/email-templates/enquiry-status-update";
export * from "../lib/resend/email-templates/follow-up-reminder";
export * from "../lib/resend/email-templates/employee-invitation";

import {
  renderCustomerConfirmationEmail,
  CustomerConfirmationEmailParams,
} from "../lib/resend/email-templates/customer-enquiry-confirmation";
import {
  renderAdminNotificationEmail,
  AdminNotificationEmailParams,
} from "../lib/resend/email-templates/admin-enquiry-notification";
import {
  renderEmployeeInvitationEmail,
  EmployeeInvitationEmailParams,
} from "../lib/resend/email-templates/employee-invitation";

// Backward compatibility helpers for existing callers
export function getCustomerConfirmationEmailHtml(
  params: CustomerConfirmationEmailParams
): string {
  return renderCustomerConfirmationEmail(params).html;
}

export function getAdminNotificationEmailHtml(
  params: AdminNotificationEmailParams
): string {
  return renderAdminNotificationEmail(params).html;
}

export function getEmployeeInvitationEmailHtml(
  params: EmployeeInvitationEmailParams
): string {
  return renderEmployeeInvitationEmail(params).html;
}
