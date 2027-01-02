import { recordActivity } from "./activity.ts";
import { createAdmin, listAdmins, resetAdminPassword, setAdminStatus } from "./admins.ts";
import { forUsers, isAdmin, refuse, reply } from "./http.ts";
import type { Routes } from "./http.ts";
import { refuseWrongPassword } from "./own-password.ts";
import { isId, readEmail, readFields, readName } from "./request.ts";

const NOT_CHANGED = "Not saved. Your own login cannot be changed here, or someone changed this one meanwhile.";

const showAdmins = forUsers(isAdmin, async ({ sql }, user) => {
  const admins = await listAdmins(sql);
  return reply(200, { admins: admins.map((admin) => ({ ...admin, isYou: admin.id === user.id })) });
});

const addAdmin = forUsers(isAdmin, async ({ request, sql }, user) => {
  const fields = await readFields(request);
  const fullName = readName(fields.fullName);
  const email = readEmail(fields.email);
  if (!fullName || !email) return refuse(400, "Fill in the name and a valid email.");
  const refusal = await refuseWrongPassword(sql, user, fields.current);
  if (refusal) return refusal;

  const created = await createAdmin(sql, fullName, email);
  if (!created) return refuse(409, "This email already has an account. Use another email for the admin login.");
  await recordActivity(sql, user, "Created admin login", fullName, created.id);
  return reply(200, { password: created.password });
});

const changeAdminAccess = forUsers(isAdmin, async ({ request, sql }, user) => {
  const { userId, status, current } = await readFields(request);
  if (!isId(userId) || (status !== "active" && status !== "suspended")) {
    return refuse(400, "Request not understood.");
  }
  const refusal = await refuseWrongPassword(sql, user, current);
  if (refusal) return refusal;

  const fullName = await setAdminStatus(sql, user.id, userId, status);
  if (!fullName) return refuse(409, NOT_CHANGED);
  const action = status === "active" ? "Gave back admin access" : "Removed admin access";
  await recordActivity(sql, user, action, fullName, userId);
  return reply(200, { ok: true });
});

const giveAdminPassword = forUsers(isAdmin, async ({ request, sql }, user) => {
  const { userId, current } = await readFields(request);
  if (!isId(userId)) return refuse(400, "Request not understood.");
  const refusal = await refuseWrongPassword(sql, user, current);
  if (refusal) return refusal;

  const given = await resetAdminPassword(sql, user.id, userId);
  if (!given) return refuse(409, NOT_CHANGED);
  await recordActivity(sql, user, "Reset admin password", given.fullName, userId);
  return reply(200, { password: given.password });
});

export const adminRoutes: Routes = {
  "GET /api/admins": showAdmins,
  "POST /api/admins": addAdmin,
  "POST /api/admins/access": changeAdminAccess,
  "POST /api/admins/password": giveAdminPassword,
};
