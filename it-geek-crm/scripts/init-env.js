const fs = require('fs');
const crypto = require('crypto');
const mtcEnvPath = 'C:\\Users\\pc\\Desktop\\mtc-admin\\mobiletyre-admin\\.env.local';
let mongoUri = '';
let resendKey = '';
if (fs.existsSync(mtcEnvPath)) {
  const content = fs.readFileSync(mtcEnvPath, 'utf8');
  const mUri = content.match(/MONGODB_URI=(.+)/);
  if (mUri) mongoUri = mUri[1].trim();
  const mResend = content.match(/RESEND_API_KEY=(.+)/);
  if (mResend) resendKey = mResend[1].trim();
}

const authSecret = crypto.randomBytes(32).toString('hex');
const sessionSecret = crypto.randomBytes(32).toString('hex');
const mfaKey = crypto.randomBytes(32).toString('hex');

const lines = [
  'MONGODB_URI=' + (mongoUri || 'mongodb://127.0.0.1:27017/it_geek_crm'),
  'MONGODB_DB_NAME=it_geek_crm',
  'NEXT_PUBLIC_APP_URL=http://localhost:3001',
  'NEXT_PUBLIC_WEBSITE_URL=http://localhost:3000',
  'AUTH_SECRET=' + authSecret,
  'SESSION_SECRET=' + sessionSecret,
  'MFA_ENCRYPTION_KEY=' + mfaKey,
  'RESEND_API_KEY=' + (resendKey || 're_mock_test_key'),
  'RESEND_WEBHOOK_SECRET=whsec_test_' + crypto.randomBytes(16).toString('hex'),
  'EMAIL_FROM="IT Geek <onboarding@resend.dev>"',
  'ADMIN_NOTIFICATION_EMAIL=support@itgeek.com.au',
  'TURNSTILE_SECRET_KEY=',
  'NODE_ENV=development'
];

fs.writeFileSync('C:\\Users\\pc\\Desktop\\it-geek-backend\\it-geek-crm\\.env.local', lines.join('\n') + '\n', 'utf8');
console.log('Successfully written .env.local. Atlas URI present:', !!mongoUri, 'Resend key present:', !!resendKey);
