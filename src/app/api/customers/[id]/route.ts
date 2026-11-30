import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getCustomerDetail, updateCustomer } from "@/services/customer.service";
import { customerUpdateSchema } from "@/validations";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth("customers.view");
    const { id } = await params;

    const data = await getCustomerDetail(id);
    if (!data) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth("customers.update");
    const { id } = await params;
    const body = await req.json();

    const parsed = customerUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateCustomer(id, parsed.data, {
      userId: auth.user._id,
      name: auth.user.name,
      email: auth.user.email,
    });

    if (!updated) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, customer: updated });
  } catch (err: any) {
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
      ? 401
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
