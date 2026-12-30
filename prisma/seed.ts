import { accounts } from "../lib/accounts";
import { db } from "../lib/db";
import { hash } from "bcryptjs";
async function seed() {
  for (const role of ["MARKETING", "ADVISOR"] as const) {
    const email = accounts[role];
    const password = process.env[role + "_PASSWORD"];
    if (!password || password.length < 12 || Buffer.byteLength(password) > 72)
      throw Error("Set demo passwords (12+ characters, up to 72 UTF-8 bytes)");
    const digest = await hash(password, 12);
    await db.user.upsert({
      where: { email },
      create: { email, role, hash: digest },
      update: { hash: digest, role, sessions: { deleteMany: {} } },
    });
  }
}
seed().finally(() => db.$disconnect());
