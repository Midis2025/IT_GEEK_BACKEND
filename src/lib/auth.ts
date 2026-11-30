import { getCurrentSession } from "./session";
import { User, IUser } from "../models/User";
import { Permission, ROLE_DEFAULT_PERMISSIONS, Role } from "../types/constants";
import { connectToDatabase } from "./mongodb";

export interface AuthenticatedUserContext {
  user: IUser;
  sessionToken: string;
  mfaVerified: boolean;
  permissions: Permission[];
}

/**
 * Checks if a user has a specific permission
 */
export function userHasPermission(
  role: Role,
  customPermissions: Permission[],
  requiredPermission: Permission
): boolean {
  if (role === "Superadmin") return true;

  const defaultPerms = ROLE_DEFAULT_PERMISSIONS[role] || [];
  if (defaultPerms.includes(requiredPermission)) return true;

  return customPermissions.includes(requiredPermission);
}

/**
 * Get the currently authenticated user from session cookie or explicit token
 */
export async function getAuthenticatedUser(
  tokenOverride?: string
): Promise<AuthenticatedUserContext | null> {
  await connectToDatabase();

  const sessionCtx = await getCurrentSession(tokenOverride);
  if (!sessionCtx) return null;

  const user = await User.findById(sessionCtx.session.userId);
  if (!user || !user.isActive) return null;

  // Compute effective permissions
  const defaultPerms = ROLE_DEFAULT_PERMISSIONS[user.role] || [];
  const effectivePermissions = Array.from(
    new Set([...defaultPerms, ...(user.customPermissions || [])])
  );

  return {
    user,
    sessionToken: sessionCtx.token,
    mfaVerified: sessionCtx.session.mfaVerified,
    permissions: effectivePermissions as Permission[],
  };
}

/**
 * Enforces authentication, universal MFA verification, and permissions
 * for server actions and API route handlers
 */
export async function requireAuth(
  requiredPermission?: Permission,
  tokenOverride?: string
): Promise<AuthenticatedUserContext> {
  const auth = await getAuthenticatedUser(tokenOverride);

  if (!auth) {
    throw new Error("UNAUTHORIZED: Authentication session required");
  }

  // Universal MFA Enforcement: Mandatory for Superadmin OR any user who has MFA enabled
  const requiresMfa = auth.user.role === "Superadmin" || auth.user.mfaEnabled === true;
  if (requiresMfa && !auth.mfaVerified) {
    throw new Error("MFA_REQUIRED: Multi-factor authentication verification is required");
  }

  if (requiredPermission) {
    const hasPerm = userHasPermission(
      auth.user.role,
      auth.user.customPermissions,
      requiredPermission
    );
    if (!hasPerm) {
      throw new Error(`FORBIDDEN: Missing required permission '${requiredPermission}'`);
    }
  }

  return auth;
}
