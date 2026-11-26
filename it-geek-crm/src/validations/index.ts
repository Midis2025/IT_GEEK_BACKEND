import { z } from "zod";

export const customerUpdateSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").trim().optional(),
  phone: z.string().trim().optional(),
  customerNotes: z.string().max(5000).optional(),
  tags: z.array(z.string().trim()).optional(),
});

export const followupCreateSchema = z.object({
  enquiryId: z.string().min(1, "Enquiry reference is required"),
  customerId: z.string().min(1, "Customer reference is required"),
  assignedTo: z.string().min(1, "Assigned employee is required"),
  dueDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid due date format",
  }),
  notes: z.string().max(1000).optional(),
});

export const followupUpdateSchema = z.object({
  status: z.enum(["pending", "completed", "rescheduled", "cancelled"]).optional(),
  dueDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid due date format",
    })
    .optional(),
  notes: z.string().max(1000).optional(),
  rescheduledReason: z.string().max(500).optional(),
});
