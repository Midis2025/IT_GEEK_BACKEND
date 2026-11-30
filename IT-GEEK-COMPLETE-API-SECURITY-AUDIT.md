# IT GEEK CRM – COMPLETE BACKEND API SECURITY AUDIT & VULNERABILITY REMEDIATION REPORT

**Target System:** IT Geek CRM Backend  
**Production Domain:** `https://it-geek-backend.vercel.app`  
**Audit Type:** Comprehensive Read-Only Security Architecture & Codebase Vulnerability Audit  
**Technology Stack:** Next.js 15 (App Router), TypeScript, MongoDB Atlas, Mongoose 8, Argon2id, Session-based Authentication, Role & Permission-based Access Control (RBAC/PBAC), Resend Email API & Svix Webhooks  
**Audit Date:** November 30, 2026  
**Auditor:** Antigravity AI Security Auditor  

---

## 1. Executive Summary

A comprehensive, read-only security audit was performed across the complete IT Geek CRM backend codebase (`c:\Users\pc\Desktop\it-geek-backend`). The audit evaluated all 27 API route files (comprising 34 distinct HTTP endpoint handlers), authentication and session mechanisms, role-based and permission-based authorization models, database schemas and queries, rate-limiting systems, input validation layers, HTTP and CORS headers, error-handling mechanisms, and external integrations with the Resend email service.

### Overall Security Posture
The backend demonstrates strong security engineering foundations in several key areas:
- Passwords are encrypted using modern **Argon2id** (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`) with fallback to `bcrypt` (12 rounds).
- MFA secrets are encrypted at rest using **AES-256-GCM** with authenticated checksum tags (`encryptSecret`/`decryptSecret`).
- Session tokens and invitation tokens are stored as **SHA-256 hashes** in the database rather than plain text.
- Session cookies use `httpOnly: true`, `sameSite: "lax"`, and conditional `secure: true` in production.
- Resend webhooks enforce **Svix HMAC-SHA256 signature verification** with constant-time equality checks (`crypto.timingSafeEqual`) and a 300-second replay attack tolerance window.
- Outgoing transactional email templates implement rigorous HTML entity escaping to mitigate HTML injection in email clients.

### Key Vulnerabilities Identified
Despite these strong foundations, the audit uncovered **3 CRITICAL**, **5 HIGH**, **4 MEDIUM**, and **2 LOW/INFORMATIONAL** vulnerabilities that present immediate operational and security risks in a production environment:

1. **CRITICAL – Unauthenticated & Unrestricted Outbox Email Worker Endpoint** (`POST /api/email-logs/worker`): The worker endpoint has zero authentication or cron secret checks, allowing any external party to trigger batch email transmissions and exhaust Resend quotas.
2. **CRITICAL – Vertical Privilege Escalation to Superadmin via Employee Invitation** (`POST /api/invitations`): Non-superadmins with `users.invite` (e.g. Admins) can invite an arbitrary email address with the `Superadmin` role, and the endpoint returns the raw activation link in the JSON response, enabling immediate account takeover without inbox access.
3. **CRITICAL – Broken MFA Enforcement for Non-Superadmin Accounts** (`src/lib/auth.ts`): `requireAuth` enforces `mfaVerified` strictly for `Superadmin`. If any other role (Admin, Support Manager, Support Agent) has MFA enabled, an attacker with valid credentials can access all protected endpoints without completing the 2FA challenge.
4. **HIGH – Unescaped Regex Injection (ReDoS) Across Search Endpoints**: User input in search queries on enquiries, customers, and email logs is fed directly into `new RegExp(search, "i")`, opening the server to Regular Expression Denial of Service.
5. **HIGH – Broken Function Level Authorization (BFLA) on Full Customer Data CSV Export** (`GET /api/enquiries?format=csv`): Any user with read-only enquiry permissions can dump the entire customer database because the check for `enquiries.export` is missing.
6. **HIGH – Mass Assignment on Global System Settings** (`PATCH /api/settings`): Unvalidated body parameters allow administrators to reset `security.initialSetupCompleted` to `false`, reopening first-time Superadmin registration.
7. **HIGH – Zero Rate Limiting on MFA TOTP Code and Recovery Code Verification**: Brute-force attacks against 6-digit TOTP codes and recovery codes are unrestricted.
8. **HIGH – Ineffective In-Memory Rate Limiting in Serverless Architecture**: In-memory `Map` counters are isolated per serverless instance and wiped on cold starts, failing to protect the application on Vercel.

---

## 2. Complete API Endpoint Inventory

The backend defines 27 route files under `src/app/api/` representing 34 distinct HTTP endpoint handlers.

| # | Method | Path | Classification | Required Permission / Role | Input Validation | Rate Limited | Database Operations | Identified Vulnerabilities / Risks |
|---|---|---|---|---|---|---|---|---|
| 1 | `POST` | `/api/auth/initial-setup` | Public (1-time) | None (Locked once Superadmin exists) | `initialSetupSchema` (Zod) | No | `Setting.findById`, `User.findOne`, `User.create`, `Session.create`, `Activity.create` | No rate limiting; potential race condition on registration flood |
| 2 | `GET` | `/api/auth/setup-status` | Public | None | None | No | `Setting.findById`, `User.findOne` | Information disclosure regarding system setup state |
| 3 | `POST` | `/api/auth/setup-mfa` | Public (Temp Auth) | Active Setup Session Token | `initialSetupMfaVerifySchema` (Zod) | No | `Session.findOne`, `User.findById`, `User.updateOne`, `Setting.findOneAndUpdate`, `Session.updateOne`, `Activity.create` | **Zero rate limiting on 6-digit TOTP brute force** |
| 4 | `POST` | `/api/auth/login` | Public | None | `loginSchema` (Zod) | In-Memory (5 / 15m) | `User.findOne`, `Session.create`, `User.updateOne` | In-memory limiter fails on serverless; does not key on email |
| 5 | `POST` | `/api/auth/logout` | Protected | None (Revokes current session) | None | No | `Session.updateOne` | None (proper cookie deletion and DB revocation) |
| 6 | `GET` | `/api/auth/me` | Protected | Active Session | None | No | `Session.findOne`, `User.findById` | None |
| 7 | `POST` | `/api/auth/mfa/verify` | Public (Temp Auth) | Active Login Session Token | `mfaVerifySchema` (Zod) | No | `Session.findOne`, `User.findById`, `Session.updateOne`, `User.updateOne` | **Zero rate limiting on TOTP brute force** |
| 8 | `POST` | `/api/auth/mfa/recovery` | Public (Temp Auth) | Active Login Session Token | `mfaRecoverySchema` (Zod) | No | `Session.findOne`, `User.findById`, `User.save`, `Session.updateOne`, `User.updateOne` | **Zero rate limiting on recovery codes** |
| 9 | `GET` | `/api/auth/invitation` | Public | Token query param | None (Token string) | No | `Invitation.findOne` | No rate limiting; leaks internal `err.message` on 500 |
| 10 | `POST` | `/api/auth/invitation` | Public | Valid Invitation Token | `acceptInvitationSchema` (Zod) | No | `Invitation.findOne`, `User.create`, `Invitation.save` | Non-atomic invitation status claim; no rate limiting |
| 11 | `GET` | `/api/invitations` | Protected | `users.view` | None | No | `Invitation.find`, `.populate("invitedBy")` | None |
| 12 | `POST` | `/api/invitations` | Protected | `users.invite` | `inviteEmployeeSchema` (Zod) | No | `User.findOne`, `Invitation.findOne`, `Invitation.create`, `EmailOutbox.create` | **CRITICAL: Non-superadmin can invite Superadmin role; plain invitation link leaked in JSON response** |
| 13 | `DELETE` | `/api/invitations/[id]` | Protected | `users.invite` | None | No | `Invitation.findById`, `invitation.save` | Missing ObjectId validation (CastError 500) |
| 14 | `GET` | `/api/users` | Protected | `users.view` | None | No | `User.find` (excludes sensitive hashes) | None |
| 15 | `PATCH` | `/api/users/[id]` | Protected | `users.update` | None (Destructured body) | No | `User.findById`, `targetUser.save` | Missing Zod schema; custom permissions not validated against enum; missing ObjectId validation |
| 16 | `OPTIONS` | `/api/public/enquiries` | Public | None | None | No | None | CORS preflight handler |
| 17 | `POST` | `/api/public/enquiries` | Public | None | `publicEnquirySubmissionSchema` (Zod) | In-Memory (10 / 10m) | `Enquiry.findOne`, `Customer.findOne`, `Customer.create`, `Counter.findOneAndUpdate`, `Enquiry.create`, `Activity.create`, `EmailOutbox.create` | In-memory limiter serverless bypass; turnstile token unverified; email bombing / spam vector |
| 18 | `GET` | `/api/enquiries` | Protected | `enquiries.view` | Query parameters | No | `Enquiry.find`, `Enquiry.countDocuments`, `Enquiry.distinct` | **BFLA on ?format=csv (missing enquiries.export); ReDoS on search regex** |
| 19 | `GET` | `/api/enquiries/[id]` | Protected | `enquiries.view` | None | No | `Enquiry.findById`, `Activity.find`, `Followup.find`, `EmailLog.find` | Missing ObjectId validation (CastError 500) |
| 20 | `PATCH` | `/api/enquiries/[id]` | Protected | `enquiries.update` | `enquiryUpdateSchema` (Zod) | No | `Enquiry.findById`, `Activity.create`, `enquiry.save` | **BFLA: Allows setting assignedTo without enquiries.assign permission**; missing ObjectId validation |
| 21 | `POST` | `/api/enquiries/[id]/notes` | Protected | `enquiries.update` | `internalNoteSchema` (Zod) | No | `Enquiry.findById`, `enquiry.save`, `Activity.create` | Missing ObjectId validation (CastError 500) |
| 22 | `GET` | `/api/customers` | Protected | `customers.view` | Query parameters | No | `Customer.find`, `Customer.countDocuments` | **ReDoS on search regex**; unbounded string length |
| 23 | `GET` | `/api/customers/[id]` | Protected | `customers.view` | None | No | `Customer.findById`, `Enquiry.find`, `Activity.find`, `EmailLog.find` | Missing ObjectId validation (CastError 500) |
| 24 | `PATCH` | `/api/customers/[id]` | Protected | `customers.update` | `customerUpdateSchema` (Zod) | No | `Customer.findById`, `customer.save`, `Activity.create` | Missing ObjectId validation (CastError 500) |
| 25 | `GET` | `/api/followups` | Protected | `followups.view` | Query parameters | No | `Followup.find`, `Followup.countDocuments` | None |
| 26 | `POST` | `/api/followups` | Protected | `followups.create` | `followupCreateSchema` (Zod) | No | `Followup.create`, `Activity.create` | References not checked for existence |
| 27 | `PATCH` | `/api/followups/[id]` | Protected | `followups.update` | `followupUpdateSchema` (Zod) | No | `Followup.findById`, `followup.save`, `Activity.create` | Missing ObjectId validation (CastError 500) |
| 28 | `GET` | `/api/dashboard/stats` | Protected | `enquiries.view` | Query parameters | No | `Enquiry.find`, `Enquiry.countDocuments`, `Activity.find` | None |
| 29 | `GET` | `/api/settings` | Protected | `enquiries.view` | None | No | `Setting.findById`, `Setting.create` | BFLA: requires `enquiries.view` instead of `settings.manage` |
| 30 | `PATCH` | `/api/settings` | Protected | `settings.manage` | None (Destructured body) | No | `Setting.findById`, `settings.save` | **Mass assignment vulnerability on security settings** |
| 31 | `GET` | `/api/email-logs` | Protected | `emails.view` | Query parameters | No | `EmailLog.find`, `EmailLog.countDocuments`, `EmailOutbox.find`, `EmailLog.aggregate` | **ReDoS on search regex**; query `$or` overwrite bug |
| 32 | `POST` | `/api/email-logs/retry` | Protected | `emails.retry` | None (Destructured body) | No | `EmailOutbox.findById`, `outbox.save`, `processEmailOutbox` | Missing ObjectId validation (CastError 500) |
| 33 | `POST` | `/api/email-logs/worker` | Public (Unprotected) | **NONE** | None | No | `EmailOutbox.find`, `sendEmail`, `EmailLog.create` | **CRITICAL: Zero authentication, authorization, or cron secret validation** |
| 34 | `POST` | `/api/webhooks/resend` | Public (Webhook) | Valid Svix HMAC-SHA256 Signature | Svix Signature Check | No | `WebhookEvent.findOne`, `WebhookEvent.create`, `EmailLog.updateOne`, `Customer.updateOne` | Solid signature verification; missing rate limiting / payload size limit |

---

## 3. Authentication Audit

### Session Architecture & Verification
- **Creation:** `createSession` generates a 32-byte cryptographic random token (`crypto.randomBytes(32)`).
- **Storage:** Only the SHA-256 hash (`hashToken(token)`) is saved in MongoDB. The plain token is never stored in the database.
- **Cookies:** Cookie is set with `httpOnly: true`, `sameSite: "lax"`, and `path: "/"`. It dynamically sets `secure: true` when `process.env.NODE_ENV === "production"`.
- **Expiration:** Sessions expire after 24 hours (`SESSION_MAX_AGE_SECONDS = 86400`). MongoDB utilizes a native TTL index on `expiresAt` (`{ expires: "0s" }`) for automated cleanup.
- **Revocation:** `revokeCurrentSession` updates `revoked: true` in MongoDB and calls `cookieStore.delete(SESSION_COOKIE_NAME)`.

### Authentication Flaws Identified

#### 1. CRITICAL: Incomplete MFA Enforcement in `requireAuth`
- **Location:** [`src/lib/auth.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/auth.ts#L68-L70)
```typescript
// Superadmin must have verified MFA to access protected dashboard routes
if (auth.user.role === "Superadmin" && !auth.mfaVerified) {
  throw new Error("MFA_REQUIRED: Multi-factor authentication verification is required for Superadmin");
}
```
- **Finding:** In [`src/app/api/auth/login/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/login/route.ts#L61-L66), `requiresMfa` is evaluated as:
  ```typescript
  const requiresMfa = user.mfaEnabled || user.role === "Superadmin";
  ```
  If `requiresMfa` is true, the server issues a session with `mfaVerified = false`.
  However, `requireAuth` **only** blocks the request if `auth.user.role === "Superadmin"`. If a user with role `Admin`, `Support Manager`, or `Support Agent` has enabled MFA, `auth.user.role !== "Superadmin"`. As a result, `requireAuth` passes, allowing that user to perform all authenticated operations without ever verifying the TOTP code!
- **Severity:** **CRITICAL**

#### 2. HIGH: Missing Brute-Force Throttling on MFA Verification & Recovery
- **Locations:**
  - [`src/app/api/auth/mfa/verify/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/mfa/verify/route.ts)
  - [`src/app/api/auth/mfa/recovery/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/mfa/recovery/route.ts)
  - [`src/app/api/auth/setup-mfa/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/setup-mfa/route.ts)
- **Finding:** None of these endpoints implement attempt tracking or rate limiting. An attacker who has stolen or brute-forced a user password can execute automated dictionary attacks against the 6-digit TOTP code ($10^6$ combinations) or the recovery codes. Because the TOTP window accepts $\pm 1$ time step, 3 codes are simultaneously valid, reducing the search space to $\sim 333,333$ attempts.
- **Severity:** **HIGH**

---

## 4. Authorization Audit (RBAC / PBAC & Privilege Escalation)

The application implements a hybrid Role-Based and Permission-Based Access Control model defined in [`src/types/constants.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/types/constants.ts). `Superadmin` is treated as a root administrator possessing all permissions, while other roles (`Admin`, `Support Manager`, `Support Agent`, `Viewer`) inherit a default permission array and optional `customPermissions`.

### Authorization Flaws Identified

#### 1. CRITICAL: Vertical Privilege Escalation via Employee Invitation
- **Location:** [`src/app/api/invitations/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/invitations/route.ts#L34-L115)
- **Code Trace:**
  ```typescript
  // Line 34: Checked with "users.invite" (possessed by Admin by default)
  const auth = await requireAuth("users.invite");
  ...
  // Line 38: Validated with Zod
  const { email, role, permissions = [] } = parsed.data;
  ...
  // Line 77: Any role in ROLES can be created!
  const invitation = await Invitation.create({
    email,
    role, // <- Can be "Superadmin"!
    permissions,
    tokenHash,
    expiresAt,
    invitedBy: auth.user._id,
    status: "pending",
  });
  ...
  // Line 113: The plain activation link is returned directly in JSON!
  return NextResponse.json({
    success: true,
    invitation: {
      id: invitation._id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      invitationLink, // <- Leaks plainToken!
    },
  });
  ```
- **Exploitation Path:**
  1. An attacker gains access to any account with `users.invite` (such as any `Admin`).
  2. The attacker calls `POST /api/invitations` with `{"email": "attacker@evil.com", "role": "Superadmin"}`.
  3. The server creates the invitation with `role: "Superadmin"`.
  4. The server responds with `invitationLink` containing the plain token in the HTTP response body.
  5. The attacker opens the link, calls `POST /api/auth/invitation`, sets a password, and obtains a fully active Superadmin account.
- **Severity:** **CRITICAL**

#### 2. HIGH: Broken Function Level Authorization on Full Customer Data CSV Export
- **Location:** [`src/app/api/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/route.ts#L9-L51)
- **Code Trace:**
  ```typescript
  // Line 9: Only checks "enquiries.view"
  await requireAuth("enquiries.view");
  ...
  const format = searchParams.get("format"); // "csv" for export
  ...
  if (format === "csv") {
    const allEnquiries = await Enquiry.find(query)...
    // Generates CSV of entire customer dataset
    return new NextResponse(csvRows.join("\n"), ...);
  }
  ```
- **Finding:** The system defines a specific permission `"enquiries.export"`, but the endpoint never verifies it. Any user with read-only view rights (such as `Support Agent` or `Viewer`) can dump all customer emails, full names, phone numbers, and enquiry notes by simply appending `?format=csv`.
- **Severity:** **HIGH**

#### 3. MEDIUM: Broken Authorization on Ticket Assignment
- **Location:** [`src/app/api/enquiries/[id]/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/[id]/route.ts#L61,L120-L139)
- **Finding:** The endpoint checks `requireAuth("enquiries.update")`. It allows assigning or unassigning tickets (`assignedTo`) without checking whether the user possesses the `"enquiries.assign"` permission. Support Agents (who lack `"enquiries.assign"`) can alter ticket technician assignments.
- **Severity:** **MEDIUM**

#### 4. MEDIUM: Broken Authorization on Settings Retrieval
- **Location:** [`src/app/api/settings/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/settings/route.ts#L8)
- **Finding:** `GET /api/settings` requires `"enquiries.view"` instead of `"settings.manage"`. This allows users without administrative settings rights to read internal business configuration and security parameters.
- **Severity:** **MEDIUM**

---

## 5. Input Validation and Injection Audit

### Input Validation Architecture
The backend uses **Zod** (`zod@^3.24.2`) for request schema validation across key public endpoints (`/api/public/enquiries`, `/api/auth/login`, `/api/auth/initial-setup`, `/api/auth/invitation`).

### Injection & Validation Flaws Identified

#### 1. HIGH: Regular Expression Denial of Service (ReDoS) via Unsanitized Regex
- **Locations:**
  - [`src/app/api/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/route.ts#L27)
  - [`src/app/api/email-logs/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/route.ts#L27)
  - [`src/services/customer.service.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/services/customer.service.ts#L22)
- **Code:**
  ```typescript
  if (search) {
    const searchRegex = new RegExp(search, "i");
    query.$or = [
      { enquiryId: searchRegex },
      { customerName: searchRegex },
      ...
    ];
  }
  ```
- **Vulnerability:** The `search` string provided by the user is passed directly to the `RegExp` constructor without escaping special characters (`.*+?^${}()|[]\`). A malicious user can provide regex payloads like `((a+)+)+$` or nested repetition operators, causing catastrophic backtracking in the Node.js event loop or high CPU consumption in MongoDB Atlas.
- **Severity:** **HIGH**

#### 2. HIGH: Mass Assignment on Global System Settings
- **Location:** [`src/app/api/settings/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/settings/route.ts#L38-L46)
- **Code:**
  ```typescript
  const body = await req.json();
  ...
  if (body.security) {
    settings.security = { ...settings.security, ...body.security };
  }
  ```
- **Vulnerability:** `PATCH /api/settings` does not validate `body` with a Zod schema. It allows shallow merging of `body.security`. A caller with `settings.manage` can overwrite `security.initialSetupCompleted: false` or `security.mfaRequiredForSuperadmin: false`. If `initialSetupCompleted` is flipped to `false`, the initial setup route (`POST /api/auth/initial-setup`) can be re-accessed.
- **Severity:** **HIGH**

#### 3. MEDIUM: Unhandled Mongoose `CastError` on Route Parameters
- **Locations:**
  - `src/app/api/enquiries/[id]/route.ts`
  - `src/app/api/customers/[id]/route.ts`
  - `src/app/api/followups/[id]/route.ts`
  - `src/app/api/invitations/[id]/route.ts`
  - `src/app/api/users/[id]/route.ts`
  - `src/app/api/email-logs/retry/route.ts`
- **Vulnerability:** When dynamic `id` route parameters are passed to `findById(id)`, there is no preceding `mongoose.isValidObjectId(id)` check. Any request containing an invalid hex string throws a Mongoose `CastError`, resulting in an unhandled 500 error that returns `{"error": "Cast to ObjectId failed..."}`.
- **Severity:** **MEDIUM**

---

## 6. Rate Limiting and Abuse Prevention

### Current Implementation
Rate limiting is centralized in [`src/lib/rate-limit.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/rate-limit.ts) using an in-memory `Map<string, RateLimitEntry>`.

```typescript
const memoryStore = new Map<string, RateLimitEntry>();
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.resetAt <= now) memoryStore.delete(key);
  }
}, 60 * 1000);
```

### Serverless Architecture Incompatibility & Vulnerabilities

1. **Failure Across Vercel Serverless Instances:**  
   Vercel deploys Next.js App Router routes as isolated AWS Lambda containers. Each container maintains its own private memory heap. Requests routed across different Lambda instances do not share the `memoryStore`. An attacker can fan out concurrent requests or rotate connections to completely bypass the 5-login attempt or 10-enquiry attempt limits.
2. **Cold Start Erasure:**  
   Whenever a serverless container scales to zero or initializes a new instance, `memoryStore` starts completely empty, resetting all attacker counters.
3. **Frozen Timer Problem:**  
   In serverless execution environments, background timers (`setInterval`) are frozen as soon as the HTTP response completes, preventing proper garbage collection of expired keys within long-lived warm containers.
4. **Missing Rate Limits on Sensitive Flows:**  
   - `POST /api/auth/initial-setup` (0 rate limit)
   - `POST /api/auth/setup-mfa` (0 rate limit)
   - `POST /api/auth/mfa/verify` (0 rate limit)
   - `POST /api/auth/mfa/recovery` (0 rate limit)
   - `POST /api/auth/invitation` (0 rate limit)
   - `POST /api/invitations` (0 rate limit)
   - `POST /api/email-logs/worker` (0 rate limit)

---

## 7. CORS, CSRF, and HTTP Security

### 1. CORS Configuration
In [`src/app/api/public/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/public/enquiries/route.ts#L7-L35):
- Validates origins against a whitelist (`https://itgeek.com.au`, `http://localhost:3000`, etc.).
- Wildcard fallback:
  ```typescript
  "Access-Control-Allow-Origin": allowed ? origin : ALLOWED_ORIGINS[0] || "*"
  ```
  If `origin` is disallowed, the code falls back to `ALLOWED_ORIGINS[0] || "*"`. While `Access-Control-Allow-Credentials` is not enabled on this route, unapproved origins should receive no `Access-Control-Allow-Origin` header at all.

### 2. Missing Anti-CSRF Defense on State-Changing API Endpoints
The CRM uses cookie-based authentication (`itgeek_session`). While `sameSite: "lax"` protects against top-level cross-site GET navigations:
- No CSRF tokens or custom verification headers (`X-Requested-With`, `X-CSRF-Token`, or strict Origin/Referer matching) are enforced on `POST`, `PATCH`, or `DELETE` endpoints under `/api/`.
- If a subdomain takeover or cross-site scripting vulnerability exists on another service sharing the parent domain, cross-origin state mutations can be triggered.

### 3. Missing HTTP Security Headers
Inspection of [`next.config.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/next.config.ts) revealed that **no HTTP security headers** are configured. The response lacks:
- `Content-Security-Policy` (CSP)
- `X-Frame-Options: DENY` (Clickjacking protection)
- `X-Content-Type-Options: nosniff` (MIME sniffing prevention)
- `Strict-Transport-Security` (HSTS)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`

---

## 8. Database and Sensitive Data Security

### Schema Definitions & Data Exposure
1. **Mongoose Document Field Selection:**  
   In [`src/models/User.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/models/User.ts), sensitive attributes (`passwordHash`, `mfaSecretEncrypted`, `mfaRecoveryCodes`) do not declare `{ select: false }`. While existing endpoints (`GET /api/users`, `GET /api/auth/me`) manually exclude these fields using `.select(...)` or object picking, any future query that omits explicit projection risks serializing password hashes and encrypted MFA secrets to client responses.
2. **MongoDB Connection Masking:**  
   [`src/lib/mongodb.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/mongodb.ts#L22-L28) correctly masks credentials via `maskMongoUri` before writing cluster hosts to server logs (`//***:***@`).
3. **Database Query Object Safety:**  
   MongoDB queries throughout the services are constructed using explicit property assignment rather than directly passing unfiltered `req.body` into Mongoose queries, protecting against direct NoSQL operator injection (`$gt`, `$ne`).

---

## 9. Resend and Email API Security

### 1. CRITICAL: Publicly Exposed Email Worker Endpoint
- **Location:** [`src/app/api/email-logs/worker/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/worker/route.ts#L8-L15)
- **Code:**
  ```typescript
  export async function POST(req: NextRequest) {
    try {
      const result = await processEmailOutbox(20);
      return NextResponse.json({ success: true, ...result });
    } catch (err: any) {
      console.error("[Email Worker Error]:", err);
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
  }
  ```
- **Vulnerability:** This endpoint is accessible to any unauthenticated client on the internet. There is no verification of an authorization header, cron secret (`CRON_SECRET`), or administrative session. Anyone can issue continuous POST requests to force outbox batch execution, triggering external Resend API calls and depleting quota.
- **Severity:** **CRITICAL**

### 2. Webhook Signature Verification & Idempotency
- **Location:** [`src/lib/resend/webhook.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/resend/webhook.ts) & [`src/app/api/webhooks/resend/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/webhooks/resend/route.ts)
- **Audit Result:** **SECURE**.
  - Enforces required Svix headers: `svix-id`, `svix-timestamp`, `svix-signature`.
  - Enforces 300-second tolerance window to prevent replay attacks.
  - Computes HMAC-SHA256 of `${svixId}.${svixTimestamp}.${rawBody}`.
  - Compares signatures using `crypto.timingSafeEqual` with buffer length verification to mitigate timing attacks.
  - Enforces durable idempotency in MongoDB via the `WebhookEvent` model with a unique compound index `{ provider: 1, eventId: 1 }`. Duplicate events return HTTP 200 immediately without reprocessing.

### 3. Public Enquiry Email Bombing / Spam Vector
- **Location:** [`src/app/api/public/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/public/enquiries/route.ts) & [`src/services/enquiry.service.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/services/enquiry.service.ts#L181-L209)
- **Vulnerability:** When a public enquiry is submitted, the backend immediately queues a confirmation email to the recipient email specified in the form payload and flushes the outbox. While `turnstileToken` is listed in `publicEnquirySubmissionSchema`, **no server-side Cloudflare Turnstile or CAPTCHA verification is executed**. An automated bot can submit arbitrary victim email addresses, causing the IT Geek CRM to act as an email bomb vector.
- **Severity:** **MEDIUM**

---

## 10. OWASP API Security Top 10 (2023) Assessment

| OWASP Category | Status | Codebase Evidence & Findings |
|---|---|---|
| **API1:2023 - Broken Object Level Authorization (BOLA)** | PASS (with recommendations) | Endpoints verify object existence. Internal notes and activities are correctly tied to parent enquiries. However, missing ObjectId validation causes CastErrors. |
| **API2:2023 - Broken Authentication** | **FAIL (HIGH)** | Broken MFA enforcement on non-superadmin accounts in `src/lib/auth.ts` (L68); zero rate limiting on TOTP verification and MFA recovery code submission. |
| **API3:2023 - Broken Object Property Level Authorization** | **FAIL (HIGH)** | Mass assignment in `PATCH /api/settings` (L38-46) allowing modification of `security.initialSetupCompleted`; destructuring without enum validation in `PATCH /api/users/[id]`. |
| **API4:2023 - Unrestricted Resource Consumption** | **FAIL (CRITICAL)** | `POST /api/email-logs/worker` has no rate limiting or authentication; in-memory rate limiting fails across Vercel serverless instances; ReDoS via unescaped regex in search endpoints. |
| **API5:2023 - Broken Function Level Authorization (BFLA)** | **FAIL (CRITICAL)** | `POST /api/invitations` allows Admins to invite `Superadmin` users; `GET /api/enquiries?format=csv` allows any user with `enquiries.view` to export all records without `enquiries.export`; `PATCH /api/enquiries/[id]` allows ticket assignment without `enquiries.assign`. |
| **API6:2023 - Unrestricted Access to Sensitive Business Flows** | **FAIL (MEDIUM)** | Public enquiry submission lacks server-side CAPTCHA / Turnstile verification, enabling automated bots to spam enquiries and trigger outgoing customer emails. |
| **API7:2023 - Server Side Request Forgery (SSRF)** | PASS | The API does not accept arbitrary external URLs for fetching server-side resources. |
| **API8:2023 - Security Misconfiguration** | **FAIL (MEDIUM)** | Missing HTTP security headers in `next.config.ts` (no CSP, no HSTS, no X-Frame-Options); CORS fallback defaults to wildcard if allowed list is empty. |
| **API9:2023 - Improper Inventory Management** | PASS | All 27 route files are accounted for and documented; deprecated debug routes are absent. |
| **API10:2023 - Unsafe Consumption of APIs** | PASS | Resend API client handles errors gracefully and verifies Svix webhook signatures using constant-time comparison and replay attack windows. |

---

## 11. Detailed Vulnerability Classification

### CRITICAL Vulnerabilities

#### VULN-01: Publicly Exposed Email Worker Endpoint
- **Severity:** **CRITICAL** (CVSS: 9.1 / CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:H/A:H)
- **Affected File:** [`src/app/api/email-logs/worker/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/worker/route.ts#L8-L16)
- **Description:** `POST /api/email-logs/worker` processes up to 20 queued outbox emails per invocation. It performs zero authentication, zero permission checking, and zero token validation.
- **Remediation:** Enforce a secret bearer token (`CRON_SECRET`) matching `process.env.CRON_SECRET` or require an authenticated administrator session.

#### VULN-02: Vertical Privilege Escalation to Superadmin via Employee Invitation
- **Severity:** **CRITICAL** (CVSS: 8.8 / CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H)
- **Affected File:** [`src/app/api/invitations/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/invitations/route.ts#L34-L115)
- **Description:** An Admin possessing `users.invite` can issue invitations with `role: "Superadmin"`. Furthermore, line 113 returns `invitationLink` in the JSON response, enabling immediate account takeover without receiving an email.
- **Remediation:** Restrict the creation of invitations with `role === "Superadmin"` exclusively to Superadmins (`auth.user.role === "Superadmin"`). Stop returning `invitationLink` in the JSON response in production.

#### VULN-03: Broken MFA Enforcement on Non-Superadmin Accounts
- **Severity:** **CRITICAL** (CVSS: 8.1 / CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N)
- **Affected File:** [`src/lib/auth.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/auth.ts#L68-L70)
- **Description:** `requireAuth` only checks `auth.user.role === "Superadmin" && !auth.mfaVerified`. Any user in roles `Admin`, `Support Manager`, or `Support Agent` who has enabled MFA can bypass MFA verification completely because `requireAuth` allows requests where `mfaVerified === false`.
- **Remediation:** Enforce `mfaVerified` whenever `auth.user.mfaEnabled || auth.user.role === "Superadmin"`.

---

### HIGH Vulnerabilities

#### VULN-04: Regular Expression Denial of Service (ReDoS) in Search Queries
- **Severity:** **HIGH** (CVSS: 7.5 / CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H)
- **Affected Files:**
  - [`src/app/api/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/route.ts#L27)
  - [`src/app/api/email-logs/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/route.ts#L27)
  - [`src/services/customer.service.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/services/customer.service.ts#L22)
- **Description:** Direct construction of `new RegExp(search, "i")` without escaping regex meta-characters enables catastrophic backtracking attacks.
- **Remediation:** Sanitize user input before creating regular expressions using `search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")` and limit search string length.

#### VULN-05: Missing Permission Enforcement on Full Customer CSV Export
- **Severity:** **HIGH** (CVSS: 6.5 / CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N)
- **Affected File:** [`src/app/api/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/route.ts#L9,L51)
- **Description:** `GET /api/enquiries` permits CSV export to any user with `enquiries.view`, bypassing the dedicated `"enquiries.export"` permission.
- **Remediation:** Enforce `await requireAuth("enquiries.export")` when `format === "csv"`.

#### VULN-06: Mass Assignment on Global System Settings
- **Severity:** **HIGH** (CVSS: 6.5 / CVSS:3.1/AV:N/AC:L/PR:H/UI:N/S:U/C:N/I:H/A:N)
- **Affected File:** [`src/app/api/settings/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/settings/route.ts#L38-L46)
- **Description:** Shallow merging of raw body objects into `settings.security` allows tampering with `initialSetupCompleted` and `mfaRequiredForSuperadmin`.
- **Remediation:** Introduce strict Zod validation schema for settings updates that explicitly excludes `security.initialSetupCompleted` and `security.setupCompletedAt`.

#### VULN-07: Missing Rate Limiting on MFA TOTP and Recovery Code Verification
- **Severity:** **HIGH** (CVSS: 7.4 / CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N)
- **Affected Files:**
  - [`src/app/api/auth/mfa/verify/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/mfa/verify/route.ts)
  - [`src/app/api/auth/mfa/recovery/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/mfa/recovery/route.ts)
  - [`src/app/api/auth/setup-mfa/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/setup-mfa/route.ts)
- **Description:** Verification of 6-digit TOTP codes and recovery codes has no attempt limiting or brute force protection.
- **Remediation:** Limit attempts to 5 per temporary session. Invalidate the session upon 5 consecutive failed attempts.

#### VULN-08: In-Memory Rate Limiting Ineffective on Serverless Infrastructure
- **Severity:** **HIGH** (CVSS: 7.3 / CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:L)
- **Affected File:** [`src/lib/rate-limit.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/rate-limit.ts#L6-L16)
- **Description:** In-memory `Map` counters are not shared across Vercel Lambda instances and reset on cold starts.
- **Remediation:** Replace in-memory storage with distributed Redis rate limiting (Upstash Redis).

---

### MEDIUM Vulnerabilities

#### VULN-09: Broken Authorization on Ticket Assignment
- **Severity:** **MEDIUM** (CVSS: 4.3 / CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:L/A:N)
- **Affected File:** [`src/app/api/enquiries/[id]/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/[id]/route.ts#L120-L139)
- **Description:** Allows setting `assignedTo` without verifying `"enquiries.assign"`.
- **Remediation:** Enforce `userHasPermission(auth.user.role, auth.user.customPermissions, "enquiries.assign")` when `assignedTo` is updated.

#### VULN-10: Unhandled Mongoose `CastError` on Route Parameters
- **Severity:** **MEDIUM** (CVSS: 5.3 / CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L)
- **Affected Files:** Multiple `[id]/route.ts` handlers.
- **Description:** Passing malformed ID strings causes unhandled Mongoose `CastError`, returning 500 status and internal error strings.
- **Remediation:** Add `if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: "Invalid ID format" }, { status: 400 });`.

#### VULN-11: Missing HTTP Security Headers & Clickjacking Protection
- **Severity:** **MEDIUM** (CVSS: 5.4 / CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:L/I:L/A:N)
- **Affected File:** [`next.config.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/next.config.ts)
- **Description:** Missing `X-Frame-Options`, `Content-Security-Policy`, `X-Content-Type-Options`, and `Strict-Transport-Security`.
- **Remediation:** Configure `headers()` in `next.config.ts`.

#### VULN-12: Public Enquiry Email Bombing Vector (Missing Turnstile Validation)
- **Severity:** **MEDIUM** (CVSS: 5.3 / CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:N)
- **Affected File:** [`src/app/api/public/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/public/enquiries/route.ts)
- **Description:** Automatically queues outgoing confirmation emails to any address submitted via the public form without validating CAPTCHA / Cloudflare Turnstile.
- **Remediation:** Verify `turnstileToken` against Cloudflare Turnstile API before processing enquiry.

---

### LOW / INFORMATIONAL Findings

#### VULN-13: Sensitive Mongoose Fields Default Projection
- **Severity:** **LOW**
- **Affected File:** [`src/models/User.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/models/User.ts#L34,L46,L47)
- **Description:** `passwordHash`, `mfaSecretEncrypted`, and `mfaRecoveryCodes` do not specify `{ select: false }`.
- **Remediation:** Add `select: false` to these schema properties.

#### VULN-14: Internal Database Error Leakage in Error Responses
- **Severity:** **LOW**
- **Affected Files:** [`src/app/api/auth/invitation/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/auth/invitation/route.ts#L38), [`src/app/api/email-logs/worker/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/worker/route.ts#L14)
- **Description:** Catch blocks return `{ error: err.message }` directly to the client on 500 errors.
- **Remediation:** Log the error message server-side and return generic error descriptions to the client.

---

## 12. Recommended Code Remediation Guidance

### 1. Remediate Unauthenticated Email Worker (`VULN-01`)
In [`src/app/api/email-logs/worker/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/email-logs/worker/route.ts):

```typescript
import { NextRequest, NextResponse } from "next/server";
import { processEmailOutbox } from "@/services/email.service";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { error: "UNAUTHORIZED: Invalid or missing worker secret" },
        { status: 401 }
      );
    }

    const result = await processEmailOutbox(20);
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    console.error("[Email Worker Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

---

### 2. Remediate Vertical Privilege Escalation in Invitations (`VULN-02`)
In [`src/app/api/invitations/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/invitations/route.ts):

```typescript
// 1. Prevent non-superadmins from inviting Superadmins
if (role === "Superadmin" && auth.user.role !== "Superadmin") {
  return NextResponse.json(
    { error: "FORBIDDEN: Only Superadmins can invite Superadmin accounts." },
    { status: 403 }
  );
}

// 2. Prevent leaking invitationLink in production response
const responsePayload: any = {
  id: invitation._id,
  email: invitation.email,
  role: invitation.role,
  expiresAt: invitation.expiresAt,
};

if (process.env.NODE_ENV !== "production") {
  responsePayload.invitationLink = invitationLink;
}

return NextResponse.json({
  success: true,
  message: `Invitation sent to ${email}`,
  invitation: responsePayload,
});
```

---

### 3. Remediate Broken MFA Enforcement (`VULN-03`)
In [`src/lib/auth.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/lib/auth.ts#L68-L70):

```typescript
// Enforce MFA verification for Superadmin OR any user who has MFA enabled
const requiresMfa = auth.user.role === "Superadmin" || auth.user.mfaEnabled;
if (requiresMfa && !auth.mfaVerified) {
  throw new Error("MFA_REQUIRED: Multi-factor authentication verification is required");
}
```

---

### 4. Remediate ReDoS Vulnerabilities (`VULN-04`)
Create a utility function `src/lib/sanitize.ts`:

```typescript
export function escapeRegex(text: string): string {
  return text.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
```

Apply in `src/app/api/enquiries/route.ts`, `src/app/api/email-logs/route.ts`, and `src/services/customer.service.ts`:

```typescript
if (search) {
  const safePattern = escapeRegex(search);
  const searchRegex = new RegExp(safePattern, "i");
  query.$or = [
    { enquiryId: searchRegex },
    { customerName: searchRegex },
    { email: searchRegex },
    { phone: searchRegex },
    { issueDescription: searchRegex },
  ];
}
```

---

### 5. Remediate BFLA on CSV Export (`VULN-05`)
In [`src/app/api/enquiries/route.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/src/app/api/enquiries/route.ts#L51):

```typescript
if (format === "csv") {
  await requireAuth("enquiries.export");
  // Proceed with CSV export logic
}
```

---

### 6. Remediate Mass Assignment in Settings (`VULN-06`)
In `src/validations/settings.validation.ts`:

```typescript
import { z } from "zod";

export const updateSettingsSchema = z.object({
  businessInfo: z.object({
    name: z.string().min(1).max(100).optional(),
    phone: z.string().max(50).optional(),
    email: z.string().email().optional(),
    address: z.string().max(200).optional(),
    websiteUrl: z.string().url().optional(),
    supportHours: z.string().max(100).optional(),
  }).optional(),
  emailSettings: z.object({
    senderName: z.string().min(1).max(100).optional(),
    senderEmail: z.string().email().optional(),
    adminNotificationEmail: z.string().email().optional(),
  }).optional(),
  security: z.object({
    mfaRequiredForSuperadmin: z.boolean().optional(),
    maxLoginAttempts: z.number().int().min(3).max(10).optional(),
    lockoutDurationMinutes: z.number().int().min(5).max(60).optional(),
    sessionExpiryHours: z.number().int().min(1).max(72).optional(),
  }).strict().optional(), // Disallows initialSetupCompleted
});
```

---

### 7. Remediate Missing HTTP Security Headers (`VULN-11`)
In [`next.config.ts`](file:///c:/Users/pc/Desktop/it-geek-backend/next.config.ts):

```typescript
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@node-rs/argon2", "mongoose", "bcryptjs"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
```

---

## 13. Prioritized Implementation Roadmap

```
┌────────────────────────────────────────────────────────────────────────┐
│ PHASE 1: IMMEDIATE CRITICAL PATCHES (Day 1)                            │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Protect POST /api/email-logs/worker with CRON_SECRET authorization. │
│ 2. Enforce Superadmin-only role assignment in POST /api/invitations.   │
│ 3. Fix MFA enforcement check in src/lib/auth.ts for non-superadmins.   │
│ 4. Hide plain invitationLink from POST /api/invitations response.      │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│ PHASE 2: HIGH-SEVERITY ACCESS & INJECTION DEFENSES (Days 2 - 3)        │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Implement regex sanitization (ReDoS) across enquiries & customers. │
│ 2. Enforce "enquiries.export" permission check on CSV export.          │
│ 3. Create Zod validation schema for PATCH /api/settings.               │
│ 4. Add attempt tracking on MFA verification & recovery endpoints.      │
│ 5. Add mongoose.isValidObjectId check on all [id] dynamic routes.      │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│ PHASE 3: INFRASTRUCTURE & ABUSE MITIGATION (Days 4 - 5)                │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Migrate in-memory rate limiting to Upstash Redis for serverless.    │
│ 2. Add Cloudflare Turnstile verification on POST /api/public/enquiries.│
│ 3. Add HTTP security headers in next.config.ts (HSTS, CSP, etc.).      │
│ 4. Add select: false on sensitive fields in User model schema.         │
│ 5. Enforce "enquiries.assign" permission in PATCH /api/enquiries/[id]. │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 14. Required Post-Remediation Regression Tests

Upon deploying the recommended remediations, execute the following regression tests to verify that security controls are active without disrupting existing functionality:

| Test Case | Method & Endpoint | Test Steps | Expected Outcome |
|---|---|---|---|
| **T-01: Worker Secret Enforcement** | `POST /api/email-logs/worker` | Call endpoint without `Authorization` header | **HTTP 401 Unauthorized** |
| **T-02: Worker Authorized Execution** | `POST /api/email-logs/worker` | Call endpoint with `Bearer <CRON_SECRET>` | **HTTP 200 OK**, processes outbox |
| **T-03: Invitation Privilege Escalation** | `POST /api/invitations` | As `Admin`, attempt to invite `role: "Superadmin"` | **HTTP 403 Forbidden** |
| **T-04: Invitation Link Secrecy** | `POST /api/invitations` | As `Superadmin`, invite valid employee in production | **HTTP 200 OK**, `invitationLink` NOT in response |
| **T-05: Non-Superadmin MFA Enforcement**| `GET /api/enquiries` | Login as Admin with MFA enabled, but do not verify TOTP | **HTTP 401 Unauthorized (`MFA_REQUIRED`)** |
| **T-06: CSV Export Permission Check** | `GET /api/enquiries?format=csv` | Authenticate as `Support Agent` (lacks `enquiries.export`) | **HTTP 403 Forbidden** |
| **T-07: Settings Mass Assignment** | `PATCH /api/settings` | Attempt to patch `{ security: { initialSetupCompleted: false } }` | **HTTP 400 Bad Request** (rejected by Zod) |
| **T-08: ReDoS Immunity** | `GET /api/enquiries?search=((a+)+)+$` | Send malicious exponential regex string | Sanitized query executes in <50ms without error |
| **T-09: Malformed ObjectId Safety** | `GET /api/enquiries/invalid-id` | Send non-hex 24 char ID | **HTTP 400 Bad Request** ("Invalid ID format") |
| **T-10: Public Website Enquiry Flow** | `POST /api/public/enquiries` | Submit valid public website enquiry with Turnstile token | **HTTP 201 Created**, confirmation email queued |

---

*End of IT Geek CRM Backend API Security Audit Report.*  
*Generated on November 30, 2026.*
