import mongoose from "mongoose";

export type EmailDeliveryStatus =
  | "queued"
  | "processing"
  | "sent"
  | "delivered"
  | "delivery_delayed"
  | "bounced"
  | "complained"
  | "failed"
  | "suppressed";

export type EmailType =
  | "customer_confirmation"
  | "admin_notification"
  | "enquiry_status_update"
  | "followup_reminder"
  | "employee_invitation"
  | "custom_email";

export type ResendWebhookEventType =
  | "email.sent"
  | "email.delivered"
  | "email.delivery_delayed"
  | "email.bounced"
  | "email.complained"
  | "email.opened"
  | "email.clicked"
  | "email.failed";

export interface SendEmailOptions {
  to: string | string[];
  from?: string;
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
  type: EmailType;
  enquiryId?: mongoose.Types.ObjectId | string;
  customerId?: mongoose.Types.ObjectId | string;
  tags?: Record<string, string>;
  metadata?: Record<string, any>;
  idempotencyKey?: string;
}

export interface SendEmailResult {
  success: boolean;
  resendEmailId?: string;
  status: EmailDeliveryStatus;
  error?: string;
  simulated?: boolean;
}

export interface ResendWebhookPayload {
  type: ResendWebhookEventType;
  created_at: string;
  data: {
    email_id: string;
    from?: string;
    to?: string[];
    subject?: string;
    created_at?: string;
    status?: string;
    broadcast_id?: string;
    bounce?: {
      message?: string;
      type?: "hard" | "soft" | string;
    };
    click?: {
      link?: string;
      ipAddress?: string;
      userAgent?: string;
    };
    [key: string]: any;
  };
}
