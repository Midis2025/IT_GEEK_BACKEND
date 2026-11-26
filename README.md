# IT Geek – Backend & CRM Admin Dashboard

Production-ready Customer Enquiry Management System (CRM) and Admin Dashboard for [IT Geek](https://itgeek.com.au).

## Tech Stack
- **Framework**: Next.js 15 (App Router) with TypeScript (Strict mode)
- **Database**: MongoDB Atlas with Mongoose
- **Styling**: Tailwind CSS & Lucide Icons
- **Authentication**: Database-backed sessions with Argon2id password hashing
- **Security**: Mandatory TOTP-based Multi-Factor Authentication (MFA) with encrypted secrets (`AES-256-GCM`) and single-use offline recovery codes
- **Email Infrastructure**: Resend Transactional Email API with retry worker & Svix webhooks
- **Validation**: Zod runtime schema validation

## Project Structure
```
it-geek-backend/
├── it-geek-crm/            # Next.js CRM Application
│   ├── src/
│   │   ├── app/            # App Router pages and API routes
│   │   │   ├── (auth)/     # Authentication views (/login, /signup, /verify-mfa)
│   │   │   ├── (dashboard)/# Admin Dashboard views (/enquiries, /customers, /team, etc.)
│   │   │   └── api/        # REST endpoints (auth, public enquiries, customers, etc.)
│   │   ├── components/     # UI Components (Sidebar, Analytics, Modals)
│   │   ├── lib/            # Utilities (MongoDB cache, auth, rate limiting, encryption)
│   │   ├── models/         # Mongoose Schemas (User, Customer, Enquiry, Setting, etc.)
│   │   ├── services/       # Domain business logic (enquiries, customers, emails)
│   │   └── validations/    # Zod schemas
│   ├── scripts/            # Automated test suites and verification scripts
│   └── package.json
└── package.json            # Monorepo / workspace launcher
```

## Getting Started

### 1. Environment Configuration
Copy `.env.example` in `it-geek-crm` to `.env.local`:
```bash
cp it-geek-crm/.env.example it-geek-crm/.env.local
```
Fill in your credentials:
- `MONGODB_URI`: MongoDB Atlas connection string
- `AUTH_SECRET` & `SESSION_SECRET`: 32+ character random strings
- `MFA_ENCRYPTION_KEY`: 32-byte (64 hex characters) key for AES-256-GCM TOTP secret encryption
- `RESEND_API_KEY`: Resend API key for transactional emails

### 2. Install Dependencies
```bash
npm install --prefix it-geek-crm
```

### 3. Run Development Server
```bash
npm run dev
```
The CRM application will be running at `http://localhost:3001`.

### 4. Run Automated Test Suite
```bash
npm run test
```

## Security Features
- **Database-Level Atomic Superadmin Uniqueness**: MongoDB partial unique index prevents concurrent registration of multiple superadmins.
- **First-Time Superadmin Registration (`/signup`)**: Only available when no superadmin exists in MongoDB. Once created, registration is permanently locked.
- **TOTP MFA**: Mandatory 2FA for Superadmins with Google Authenticator, Microsoft Authenticator, or 1Password.
