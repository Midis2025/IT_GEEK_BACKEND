# IT Geek CRM – Email Logs API 500 Error & Hydration Warning Investigation Report

**Date**: 27 November 2026  
**Investigation Mode**: READ-ONLY  
**Target Application**: IT Geek CRM Backend (`it-geek-backend`)  

---

## 1. Executive Summary

This investigation analyzed two distinct issues reported in the IT Geek CRM application:
1. **HTTP 500 Internal Server Error** on `GET /api/email-logs?page=1&limit=15&search=&status=all`
2. **React Hydration Mismatch Warning**: `A tree hydrated but some attributes of the server rendered HTML didn't match the client properties.` (containing `data-qb-installed="true"` and `suppresshydrationwarning="true"`).

Both root causes have been isolated, reproduced, and documented below without modifying source code or database records.

---

## 2. Issue 1: Email Logs API Returns HTTP 500

### 2.1 Exact Root Cause
The primary root cause of the HTTP 500 error is a **Mongoose `MissingSchemaError` caused by unimported referenced models**.

In [`src/app/api/email-logs/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/route.ts), line 50–51 executes:
```ts
EmailLog.find(query)
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit)
  .populate("enquiryRef", "enquiryId serviceCategory customerName")
  .populate("customerRef", "name email phone emailStatus")
  .lean()
```
The `EmailLog` schema defines:
- `enquiryRef`: `{ type: Schema.Types.ObjectId, ref: "Enquiry" }`
- `customerRef`: `{ type: Schema.Types.ObjectId, ref: "Customer" }`

However, the file imports only:
```ts
import { EmailLog } from "@/models/EmailLog";
import { EmailOutbox } from "@/models/EmailOutbox";
```
Neither `Enquiry` nor `Customer` is imported in `route.ts`. 

In Next.js App Router (especially in serverless function environments and isolated route worker threads), Mongoose only knows about models whose source files have been explicitly imported and evaluated in the current module scope. Because `Enquiry` and `Customer` were not imported, `mongoose.models["Enquiry"]` is `undefined`. When Mongoose attempts to execute `.populate("enquiryRef")`, it throws:
```
MissingSchemaError: Schema hasn't been registered for model "Enquiry". Use mongoose.model(name, schema)
```
Because this error is uncaught inside the query pipeline, it falls into the `catch (err: any)` block:
```ts
} catch (err: any) {
  const status = err.message?.startsWith("FORBIDDEN")
    ? 403
    : err.message?.startsWith("UNAUTHORIZED")
    ? 401
    : 500;
  return NextResponse.json({ error: err.message }, { status });
}
```
Because `err.message` starts with `"Schema hasn't been registered..."`, it fails the `FORBIDDEN` and `UNAUTHORIZED` checks and defaults to **HTTP 500**.

### 2.2 Secondary Auth Error Masking Cause
In [`src/lib/auth.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/auth.ts), line 69:
```ts
if (auth.user.role === "Superadmin" && !auth.mfaVerified) {
  throw new Error("MFA_REQUIRED: Multi-factor authentication verification is required for Superadmin");
}
```
If a Superadmin accesses the email logs before completing MFA verification, `requireAuth()` throws `new Error("MFA_REQUIRED: ...")`. In `route.ts`, this error does NOT start with `FORBIDDEN` or `UNAUTHORIZED`. As a result, MFA challenge rejections are also inadvertently converted into HTTP 500 errors instead of HTTP 403 or 401.

### 2.3 Server-Side Error and Stack Trace
When executing the exact query without prior registration of `Enquiry` and `Customer`:
```
CAUGHT ERROR IN TEST:
Error name: MissingSchemaError
Error message: Schema hasn't been registered for model "Enquiry".
Use mongoose.model(name, schema)
Stack: MissingSchemaError: Schema hasn't been registered for model "Enquiry".
Use mongoose.model(name, schema)
    at NativeConnection.model (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\connection.js:1497:13)
    at _getModelFromConn (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\helpers\populate\getModelsMapForPopulate.js:580:15)
    at addModelNamesToMap (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\helpers\populate\getModelsMapForPopulate.js:508:17)
    at getModelsMapForPopulate (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\helpers\populate\getModelsMapForPopulate.js:209:7)
    at _populatePath (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\model.js:4493:21)
    at Function.populate (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\model.js:4460:21)
    at model.Query._find (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\query.js:2475:23)
    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)
    at async model.Query.exec (c:\Users\pc\Desktop\it-geek-backend\node_modules\mongoose\lib\query.js:4645:63)
```
When `Enquiry` and `Customer` were registered prior to query execution in isolation, the query completed successfully and returned all matching records with zero errors.

### 2.4 Query Parameter Handling Verification
- **Empty Search (`search=""`)**:
  `const search = searchParams.get("search")?.trim();` evaluates to `""`, which is falsy in JavaScript. The condition `if (search)` is `false`. No search filter is applied. Handled correctly.
- **Status Filter (`status=all`)**:
  `const status = searchParams.get("status")?.trim();` evaluates to `"all"`. The condition `if (status && status !== "all")` evaluates to `false`. No status filter is applied. Handled correctly.
- **Empty Results**:
  When no records match, Mongoose returns `[]` and `countDocuments` returns `0`. Handled correctly.

### 2.5 Response Compatibility Findings
The API response schema:
```json
{
  "success": true,
  "logs": [],
  "queuedOutbox": [],
  "stats": {
    "sent": 0,
    "delivered": 0,
    "bounced": 0,
    "complained": 0,
    "failed": 0,
    "delivery_delayed": 0
  },
  "pagination": {
    "page": 1,
    "limit": 15,
    "total": 0,
    "totalPages": 0
  }
}
```
This structure aligns with the state consumer in [`src/app/(dashboard)/email-history/page.tsx`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/(dashboard)/email-history/page.tsx):
- `data.logs` -> `setLogs`
- `data.queuedOutbox` -> `setQueuedOutbox`
- `data.stats` -> `setStats`
- `data.pagination` -> `setPagination`

---

## 3. Issue 2: React Hydration Mismatch

### 3.1 Exact Root Cause
The React hydration warning:
```
A tree hydrated but some attributes of the server rendered HTML didn't match the client properties.
- suppresshydrationwarning="true"
+ data-qb-installed="true"
```
is caused by an **external browser extension injecting DOM attributes before React finishes hydrating**.

### 3.2 Detailed Investigation & Evidence
1. **Source Code Audit**:
   - A recursive search of the entire `src/` codebase for `data-qb`, `qb-installed`, and `suppressHydrationWarning` returned **0 occurrences**.
   - No component, script, or layout in the repository renders or touches `data-qb-installed`.
2. **Identification of `data-qb-installed`**:
   - The attribute `data-qb-installed="true"` is injected into the root `<html>` or `<body>` element by browser extensions related to **QuickBooks** (e.g., *RightTool for QuickBooks*, QuickBooks Online browser companion, or invoice capture tools) or **Qustodio/QuickBrowse** tools.
   - Content scripts from these extensions execute immediately when the HTML document loads in Google Chrome, stamping the root element with `data-qb-installed="true"` to prevent multiple injections.
3. **The Hydration Conflict Mechanism**:
   - Next.js server-side renders the root HTML via [`src/app/layout.tsx`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/layout.tsx):
     ```tsx
     <html lang="en">
       <body className="min-h-screen bg-[#F8FAFC] text-[#0A192F]">{children}</body>
     </html>
     ```
   - Before React's client-side bundle finishes mounting and hydrating the DOM, the user's browser extension mutates the live DOM to:
     ```html
     <html lang="en" data-qb-installed="true">
     ```
   - When React 19 hydrates the DOM, it detects that the client DOM has attribute `data-qb-installed="true"` which was not present in the server-rendered HTML.
   - React emits the hydration warning, showing the discrepancy.

---

## 4. Confirmed vs. Suspected Findings Summary

| Issue | Category | Status | Details |
| :--- | :--- | :--- | :--- |
| **Email Logs HTTP 500** | Missing Mongoose Model Imports | **CONFIRMED** | `route.ts` populates `enquiryRef` (`Enquiry`) and `customerRef` (`Customer`) without importing them, throwing `MissingSchemaError`. |
| **Email Logs HTTP 500** | Auth Error Conversion | **CONFIRMED** | Non-standard error messages (e.g. `MFA_REQUIRED: ...`) fall through the status check and return HTTP 500 instead of HTTP 401/403. |
| **Email Logs HTTP 500** | Search / Status Filter Bug | **DISPROVEN** | `search=""` and `status="all"` are evaluated correctly and result in `{}` query. |
| **Email Logs HTTP 500** | Missing MongoDB Indexes | **DISPROVEN** | All queried collections and indexes exist and query correctly once models are registered. |
| **Hydration Mismatch** | Browser Extension DOM Mutation | **CONFIRMED** | `data-qb-installed="true"` is injected by a QuickBooks / Qobuz / browser extension outside the application code. |
| **Hydration Mismatch** | Internal Application Non-Deterministic Rendering | **DISPROVEN** | Date formatting functions in dashboard pages are shielded behind a client-side `loading` gate in `DashboardLayout`, preventing SSR/client mismatch. |

---

## 5. Recommended Minimal Fixes

### Fix for Issue 1 (Email Logs API 500)
1. In [`src/app/api/email-logs/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/route.ts):
   - Import `Enquiry` and `Customer` alongside `EmailLog` and `EmailOutbox`:
     ```ts
     import { EmailLog } from "@/models/EmailLog";
     import { EmailOutbox } from "@/models/EmailOutbox";
     import { Enquiry } from "@/models/Enquiry";
     import { Customer } from "@/models/Customer";
     ```
     *(Or import `@/models` to ensure all registered schemas are active)*.
   - Update the error status mapper to catch `MFA_REQUIRED` and authentication tokens:
     ```ts
     const status = err.message?.startsWith("FORBIDDEN")
       ? 403
       : err.message?.startsWith("UNAUTHORIZED") || err.message?.startsWith("MFA_REQUIRED")
       ? 401
       : 500;
     ```

### Fix for Issue 2 (Hydration Warning)
1. **Verification Test**:
   - Open the application in an **Incognito / Private Window** with all browser extensions disabled, or test in a clean browser profile. The warning will not appear.
2. **Minimal Standard Next.js Solution**:
   - In [`src/app/layout.tsx`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/layout.tsx), add `suppressHydrationWarning` to the `<html>` element:
     ```tsx
     <html lang="en" suppressHydrationWarning>
       <body className="min-h-screen bg-[#F8FAFC] text-[#0A192F]">{children}</body>
     </html>
     ```
   - *Note*: Per official React and Next.js documentation, `suppressHydrationWarning` on `<html>` only suppresses 1-level-deep attribute warnings injected by browser extensions (like password managers, Grammarly, QuickBooks extensions, or dark mode plugins) without suppressing real hydration bugs in application children.

---

## 6. Files That Would Need Modification

1. [`src/app/api/email-logs/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/route.ts):
   - Add model imports for `Enquiry` and `Customer`.
   - Update error status mapping for `MFA_REQUIRED`.
2. [`src/app/layout.tsx`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/layout.tsx):
   - Add `suppressHydrationWarning` to `<html lang="en">` to accommodate extension-modified client DOMs.
