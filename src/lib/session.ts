import { cookies } from "next/headers";
import { generateRandomToken, hashToken } from "./security";
import { Session, ISession } from "../models/Session";
import { connectToDatabase } from "./mongodb";
import mongoose from "mongoose";

export const SESSION_COOKIE_NAME = "itgeek_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 hours

export interface SessionContext {
  token: string;
  session: ISession;
}

/**
 * Creates a new database-backed session and sets HTTP-only cookie
 */
export async function createSession(
  userId: mongoose.Types.ObjectId,
  mfaVerified = false,
  ipAddress?: string,
  userAgent?: string
): Promise<string> {
  await connectToDatabase();

  const token = generateRandomToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await Session.create({
    tokenHash,
    userId,
    ipAddress,
    userAgent,
    expiresAt,
    mfaVerified,
    revoked: false,
    lastActivityAt: new Date(),
  });

  try {
    const cookieStore = await cookies();
    cookieStore.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });
  } catch {
    // Non-request scope (e.g. testing or CLI context)
  }

  return token;
}

/**
 * Validates the current session from request cookies or optional explicit token
 */
export async function getCurrentSession(tokenOverride?: string): Promise<SessionContext | null> {
  await connectToDatabase();

  let token = tokenOverride;
  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    } catch {
      return null;
    }
  }

  if (!token) {
    return null;
  }

  const tokenHash = hashToken(token);
  const session = await Session.findOne({
    tokenHash,
    revoked: false,
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    return null;
  }

  // Update last activity periodically
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  if (session.lastActivityAt < tenMinutesAgo) {
    await Session.updateOne(
      { _id: session._id },
      { $set: { lastActivityAt: new Date() } }
    );
  }

  return { token, session };
}

/**
 * Marks MFA as verified on an active session
 */
export async function markSessionMfaVerified(token: string): Promise<boolean> {
  await connectToDatabase();
  const tokenHash = hashToken(token);
  const result = await Session.updateOne(
    { tokenHash },
    { $set: { mfaVerified: true, lastActivityAt: new Date() } }
  );
  return result.modifiedCount > 0;
}

/**
 * Rotates an existing session to a new token
 */
export async function rotateSession(currentToken: string): Promise<string | null> {
  await connectToDatabase();
  const oldHash = hashToken(currentToken);
  const oldSession = await Session.findOne({ tokenHash: oldHash, revoked: false });

  if (!oldSession) return null;

  const newToken = generateRandomToken(32);
  const newHash = hashToken(newToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  // Revoke old
  await Session.updateOne({ _id: oldSession._id }, { $set: { revoked: true } });

  // Create new
  await Session.create({
    tokenHash: newHash,
    userId: oldSession.userId,
    ipAddress: oldSession.ipAddress,
    userAgent: oldSession.userAgent,
    expiresAt,
    mfaVerified: oldSession.mfaVerified,
    revoked: false,
  });

  const cookieStore = await cookies();
  cookieStore.set({
    name: SESSION_COOKIE_NAME,
    value: newToken,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return newToken;
}

/**
 * Destroys session in DB and clears cookie
 */
export async function revokeCurrentSession(): Promise<void> {
  try {
    await connectToDatabase();
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (token) {
      const tokenHash = hashToken(token);
      await Session.updateOne({ tokenHash }, { $set: { revoked: true } });
    }

    cookieStore.delete(SESSION_COOKIE_NAME);
  } catch (err) {
    console.error("[Session Revocation Error]:", err);
  }
}
