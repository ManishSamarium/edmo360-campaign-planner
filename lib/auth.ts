import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { compare } from "bcryptjs";
import { z } from "zod";
import { canPlan, isDemoAccount } from "./accounts";
import { db } from "./db";
import { Failure } from "./failure";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const token = (r: NextRequest) => digest(r.cookies.get("session")?.value ?? "");
export async function authorize(r: NextRequest) {
  const session = await db.session.findUnique({
    where: { digest: token(r) },
    include: { user: { select: { id: true, email: true, role: true } } },
  });
  if (!session || session.expires <= new Date())
    throw new Failure("Sign in to continue", 401);
  if (!canPlan(session.user))
    throw new Failure("Only Marketing can access the planner.", 403);
  return { ...session.user, digest: session.digest };
}
export async function logout(r: NextRequest) {
  await db.session.deleteMany({ where: { digest: token(r) } });
  const out = NextResponse.json({ ok: true });
  out.cookies.delete("session");
  return out;
}
export async function login(body: unknown) {
  const { email, password } = z
    .strictObject({
      email: z.email().max(128),
      password: z
        .string()
        .min(1)
        .refine((p) => Buffer.byteLength(p) <= 72),
    })
    .parse(body);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !isDemoAccount(user) || !(await compare(password, user.hash)))
    throw new Failure("Invalid email or password", 401);
  const value = randomBytes(32).toString("hex"),
    expires = new Date(Date.now() + 8 * 3600000);
  await db.session.create({
    data: { digest: digest(value), expires, userId: user.id },
  });
  const out = NextResponse.json({ ok: true });
  out.cookies.set("session", value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires,
    path: "/",
  });
  return out;
}
