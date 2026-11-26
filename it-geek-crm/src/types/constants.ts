export const SERVICE_CATEGORIES = [
  "Microsoft 365 help",
  "Antivirus & security help",
  "Free security check",
  "One-off Fix ($99)",
  "Home Protect ($19/month)",
  "Business Care ($39/user/month)",
  "Something else",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const ENQUIRY_STATUSES = [
  "New",
  "Contacted",
  "In Progress",
  "Waiting for Customer",
  "Resolved",
  "Closed",
  "Spam",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;

export type EnquiryPriority = (typeof ENQUIRY_PRIORITIES)[number];

export const ROLES = [
  "Superadmin",
  "Admin",
  "Support Manager",
  "Support Agent",
  "Viewer",
] as const;

export type Role = (typeof ROLES)[number];

export const ALL_PERMISSIONS = [
  "enquiries.view",
  "enquiries.create",
  "enquiries.update",
  "enquiries.delete",
  "enquiries.assign",
  "enquiries.export",
  "customers.view",
  "customers.update",
  "followups.view",
  "followups.create",
  "followups.update",
  "emails.view",
  "emails.send",
  "emails.retry",
  "users.view",
  "users.invite",
  "users.update",
  "users.permissions",
  "reports.view",
  "settings.manage",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  Superadmin: [...ALL_PERMISSIONS],
  Admin: [
    "enquiries.view",
    "enquiries.create",
    "enquiries.update",
    "enquiries.delete",
    "enquiries.assign",
    "enquiries.export",
    "customers.view",
    "customers.update",
    "followups.view",
    "followups.create",
    "followups.update",
    "emails.view",
    "emails.send",
    "emails.retry",
    "users.view",
    "users.invite",
    "reports.view",
    "settings.manage",
  ],
  "Support Manager": [
    "enquiries.view",
    "enquiries.create",
    "enquiries.update",
    "enquiries.assign",
    "enquiries.export",
    "customers.view",
    "customers.update",
    "followups.view",
    "followups.create",
    "followups.update",
    "emails.view",
    "emails.send",
    "emails.retry",
    "users.view",
    "reports.view",
  ],
  "Support Agent": [
    "enquiries.view",
    "enquiries.create",
    "enquiries.update",
    "customers.view",
    "customers.update",
    "followups.view",
    "followups.create",
    "followups.update",
    "emails.view",
    "emails.send",
  ],
  Viewer: [
    "enquiries.view",
    "customers.view",
    "followups.view",
    "emails.view",
    "reports.view",
  ],
};
