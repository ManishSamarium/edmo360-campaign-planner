import type { Role } from "@prisma/client";

export const accounts = {
  MARKETING: "marketing@example.edu",
  ADVISOR: "advisor@example.edu",
} as const satisfies Record<Role, string>;

export function isDemoAccount(user: { email: string; role: Role }) {
  return accounts[user.role] === user.email;
}

export function canPlan(user: { email: string; role: Role }) {
  return isDemoAccount(user) && user.role === "MARKETING";
}
