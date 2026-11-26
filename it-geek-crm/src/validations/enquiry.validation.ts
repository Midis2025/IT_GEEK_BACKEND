import { z } from "zod";
import {
  SERVICE_CATEGORIES,
  ENQUIRY_STATUSES,
  ENQUIRY_PRIORITIES,
} from "../types/constants";

/**
 * Public enquiry submission schema matching the frontend modal exactly
 */
export const publicEnquirySubmissionSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name cannot exceed 100 characters")
    .trim(),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => {
        if (!val) return true;
        // Allows Australian mobile format (04xx xxx xxx or +614...) or international digits
        return /^[+]?[\d\s\-()]{8,20}$/.test(val);
      },
      { message: "Please provide a valid phone number" }
    ),
  email: z
    .string()
    .email("Please provide a valid email address")
    .max(150, "Email cannot exceed 150 characters")
    .trim()
    .toLowerCase(),
  serviceCategory: z.enum(SERVICE_CATEGORIES, {
    errorMap: () => ({ message: "Please select a valid service category" }),
  }),
  issueDescription: z
    .string()
    .min(5, "Please describe your issue (at least 5 characters)")
    .max(5000, "Description cannot exceed 5000 characters")
    .trim(),
  idempotencyKey: z.string().optional(),
  turnstileToken: z.string().optional(),
});

export type PublicEnquirySubmissionInput = z.infer<
  typeof publicEnquirySubmissionSchema
>;

export const enquiryUpdateSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  priority: z.enum(ENQUIRY_PRIORITIES).optional(),
  assignedTo: z.string().nullable().optional(),
});

export const internalNoteSchema = z.object({
  note: z
    .string()
    .min(2, "Note must be at least 2 characters")
    .max(3000, "Note cannot exceed 3000 characters")
    .trim(),
});
