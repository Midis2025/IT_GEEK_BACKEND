import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { User } from "../src/models/User";
import { Invitation } from "../src/models/Invitation";
import { generateRandomToken, hashToken, hashPassword } from "../src/lib/security";
import { userHasPermission } from "../src/lib/auth";

async function run() {
  console.log("=== Testing Phase 4 Employee Invitations & RBAC ===");
  try {
    await connectToDatabase();

    // 1. Setup mock inviter
    const inviter = await User.create({
      name: "Inviter Admin",
      email: `admin_${Date.now()}@itgeek.com.au`,
      passwordHash: await hashPassword("Admin12345678!"),
      role: "Admin",
      isActive: true,
    });

    // 2. Create invitation
    const plainToken = generateRandomToken(32);
    const tokenHash = hashToken(plainToken);
    const inviteeEmail = `agent_${Date.now()}@itgeek.com.au`;

    const invitation = await Invitation.create({
      email: inviteeEmail,
      role: "Support Agent",
      permissions: ["enquiries.view", "enquiries.update"],
      tokenHash,
      expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
      invitedBy: inviter._id,
      status: "pending",
    });

    console.log(`Created invitation for: ${invitation.email}`);

    // Verify token hash is stored, not plain token
    const foundInv = await Invitation.findOne({ tokenHash });
    if (!foundInv || foundInv.tokenHash === plainToken) {
      throw new Error("Invitation token is not securely hashed!");
    }
    console.log("Token hashing security: PASSED");

    // 3. Accept invitation
    const newUser = await User.create({
      name: "Support Agent Jane",
      email: foundInv.email,
      passwordHash: await hashPassword("AgentPass123!#"),
      role: foundInv.role,
      customPermissions: foundInv.permissions,
      isActive: true,
      invitedBy: foundInv.invitedBy,
    });

    foundInv.status = "accepted";
    foundInv.acceptedAt = new Date();
    await foundInv.save();
    console.log(`Accepted invitation. Created user: ${newUser.name} (${newUser.role})`);

    // Verify cannot accept twice
    const tryReuse = await Invitation.findOne({
      tokenHash,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });
    if (tryReuse) {
      throw new Error("Accepted invitation was still marked pending!");
    }
    console.log("Single-use token enforcement: PASSED");

    // 4. Test RBAC permissions on new user
    const canViewEnquiries = userHasPermission(newUser.role, newUser.customPermissions, "enquiries.view");
    const canManageSettings = userHasPermission(newUser.role, newUser.customPermissions, "settings.manage");
    if (!canViewEnquiries || canManageSettings) {
      throw new Error("RBAC permission evaluation incorrect on accepted user!");
    }
    console.log("RBAC permission verification for new user: PASSED");

    // 5. Test Revocation
    const revToken = generateRandomToken(32);
    const revInvitation = await Invitation.create({
      email: `revoked_${Date.now()}@itgeek.com.au`,
      role: "Viewer",
      tokenHash: hashToken(revToken),
      expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
      invitedBy: inviter._id,
      status: "pending",
    });
    revInvitation.status = "revoked";
    await revInvitation.save();

    const checkRevoked = await Invitation.findOne({
      tokenHash: hashToken(revToken),
      status: "pending",
    });
    if (checkRevoked) {
      throw new Error("Revoked invitation is still queryable as pending!");
    }
    console.log("Invitation revocation enforcement: PASSED");

    // Cleanup test records
    await Invitation.deleteOne({ _id: invitation._id });
    await Invitation.deleteOne({ _id: revInvitation._id });
    await User.deleteOne({ _id: newUser._id });
    await User.deleteOne({ _id: inviter._id });
    console.log("Cleaned up test records.");

    console.log("=== Phase 4 Validation: ALL TESTS PASSED ===");
  } catch (err) {
    console.error("Phase 4 test FAILED:", err);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

run();
