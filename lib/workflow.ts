import { z } from "zod";
import { Prisma, type Stage, type Role } from "@prisma/client";
import { canPlan } from "./accounts";
import { db } from "./db";
import {
  brief,
  allocation,
  check,
  planError,
  totals,
  landing,
  form,
  fields,
  type Copy,
} from "./domain";
import { provider } from "./provider";
import { generate } from "./generator";
import { Failure } from "./failure";
const key = { id: z.string().max(40), version: z.int().positive() };
const asset = { ...key, name: z.string().max(50) };
export const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), brief }),
  z.strictObject({ ...key, action: z.literal("edit brief"), brief }),
  z.strictObject({
    ...key,
    action: z.enum(["recommend", "revise plan", "generate"]),
  }),
  z.strictObject({
    ...key,
    action: z.enum(["save plan", "approve plan"]),
    plan: allocation,
  }),
  z.strictObject({ ...asset, action: z.enum(["approve", "regenerate"]) }),
  z.strictObject({
    ...asset,
    action: z.literal("edit"),
    content: z.record(
      z.string(),
      z
        .string()
        .max(2000)
        .refine((s) => !s.includes("\0")),
    ),
  }),
  z.strictObject({
    ...key,
    action: z.literal("launch"),
    confirm: z.literal(true),
  }),
]);
const include = {
  plan: { orderBy: { channel: "asc" } },
  assets: { orderBy: { name: "asc" } },
  logs: { orderBy: { createdAt: "desc" } },
  launch: true,
} satisfies Prisma.CampaignInclude;
export const list = () =>
  db.$transaction(
    (tx) => tx.campaign.findMany({ include, orderBy: { updatedAt: "desc" } }),
    { isolationLevel: "RepeatableRead" },
  );
type Actor = { digest: string; id: string; email: string; role: Role };
export async function perform(user: Actor, input: unknown) {
  if (!canPlan(user)) throw new Failure("Marketing access required", 403);
  const cmd = command.parse(input);
  const generator = await provider(cmd);
  return db.$transaction(
    async (tx) => {
      // Recheck after any provider latency. Logout and role changes serialize with this write.
      const actor = await tx.$queryRaw<
        { role: Role; email: string }[]
      >`SELECT u.role,u.email FROM "User" u JOIN "Session" s ON s."userId"=u.id WHERE s.digest=${user.digest} AND u.id=${user.id} AND s.expires > clock_timestamp() AT TIME ZONE 'UTC' FOR SHARE OF u,s`;
      if (!actor.length) throw new Failure("Session expired", 401);
      if (!canPlan(actor[0])) throw new Failure("Access denied", 403);
      // Lock before loading relations. Rejections append only an audit entry.
      if (cmd.action !== "create")
        await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id=${cmd.id} FOR UPDATE`;
      const c =
        cmd.action === "create"
          ? await tx.campaign.create({ data: { brief: cmd.brief }, include })
          : await tx.campaign.findUnique({ where: { id: cmd.id }, include });
      if (!c) throw new Failure("Campaign not found", 404);
      const campaignId = c.id;
      const audit = (action: string, detail: string) =>
        tx.auditLog.create({
          data: {
            action,
            detail,
            target:
              "name" in cmd && c.assets.some((a) => a.name === cmd.name)
                ? cmd.name
                : "Campaign",
            campaignId,
            userId: user.id,
            email: actor[0].email,
            role: user.role,
          },
        });
      const reject = async (message: string) => {
        await audit("Rejected " + cmd.action, message);
        return { error: message };
      };
      if (cmd.action !== "create") {
        if (c.stage === "LAUNCHED" || c.version !== cmd.version)
          throw new Failure(
            "Locked or modified campaign. Refresh to continue.",
          );
      }
      let stage: Stage = c.stage;
      const b = brief.parse(c.brief);
      const { chosen, budget, estimate } = totals(c.plan);
      const required = [...chosen.map((r) => r.channel), landing, form];
      const complete = () =>
        !planError(b, c.plan) &&
        c.assets.length === required.length &&
        required.every((name) =>
          c.assets.some(
            (a) =>
              a.name === name &&
              a.status === "APPROVED" &&
              !check(name, a.content as Copy).length,
          ),
        );
      let detail = "Version " + (cmd.action === "create" ? 1 : c.version + 1);
      switch (cmd.action) {
        case "create":
          break;
        case "edit brief":
          await tx.asset.deleteMany({ where: { campaignId } });
          await tx.recommendation.deleteMany({ where: { campaignId } });
          await tx.campaign.update({
            where: { id: c.id },
            data: { brief: cmd.brief },
          });
          stage = "DRAFT";
          detail = "Plan and assets reset";
          break;
        case "recommend":
          if (stage !== "DRAFT") return reject("Start from a draft");
          await tx.recommendation.createMany({
            data: generator
              .generateRecommendations(b)
              .map((r) => ({ ...r, campaignId })),
          });
          stage = "RECOMMENDATIONS_READY";
          break;
        case "revise plan":
          if (
            !["PLAN_APPROVED", "ASSETS_IN_REVIEW", "READY_TO_LAUNCH"].includes(
              stage,
            )
          )
            return reject("Approve a plan first");
          await tx.asset.deleteMany({ where: { campaignId } });
          stage = "RECOMMENDATIONS_READY";
          detail = "Removed assets and approvals";
          break;
        case "save plan":
        case "approve plan": {
          if (stage !== "RECOMMENDATIONS_READY")
            return reject("Generate recommendations first");
          const rows = c.plan.map((r) => ({
            ...r,
            ...cmd.plan.find((p) => p.channel === r.channel)!,
          }));
          const error = planError(b, rows);
          if (error) return reject(error);
          for (const { channel, budget, selected } of rows)
            await tx.recommendation.update({
              where: { campaignId_channel: { campaignId, channel } },
              data: { budget, selected },
            });
          if (cmd.action === "approve plan") stage = "PLAN_APPROVED";
          detail =
            "$" +
            totals(rows).budget +
            " across " +
            totals(rows).chosen.length +
            " channels";
          break;
        }
        case "generate":
          if (stage !== "PLAN_APPROVED")
            return reject("Approve the plan first");
          if (planError(b, c.plan) || c.assets.length)
            return reject("Invalid stored plan");
          await tx.asset.createMany({
            data: required.map((name) => ({
              campaignId,
              name,
              content: generate(b, name, 0, generator),
            })),
          });
          stage = "ASSETS_IN_REVIEW";
          break;
        case "launch":
          if (
            stage !== "READY_TO_LAUNCH" ||
            !complete() ||
            planError(b, c.plan)
          )
            return reject("Every required asset must pass review");
          await tx.launch.create({ data: { campaignId, budget, estimate } });
          stage = "LAUNCHED";
          detail = "Simulation · " + estimate + " projected registrations";
          break;
        default: {
          const a = c.assets.find((a) => a.name === cmd.name);
          if (!a || !["ASSETS_IN_REVIEW", "READY_TO_LAUNCH"].includes(stage))
            return reject("Asset unavailable");
          const where = { campaignId_name: { campaignId, name: a.name } };
          if (cmd.action === "approve") {
            if (a.status === "APPROVED") return reject("Already approved");
            const issues = check(a.name, a.content as Copy);
            if (issues.length) return reject(issues.join(". "));
            a.status = "APPROVED";
            await tx.asset.update({ where, data: { status: "APPROVED" } });
            if (complete()) stage = "READY_TO_LAUNCH";
          } else {
            const revision = a.revision + 1;
            const content =
              cmd.action === "edit"
                ? cmd.content
                : generate(b, a.name, revision, generator);
            const allowed = [
              ...Object.keys(fields(a.name)),
              ...(a.name === form ? ["Consent"] : []),
            ];
            if (
              Object.keys(content).some((k) => !allowed.includes(k)) ||
              Object.keys(fields(a.name)).some(
                (k) => !Object.hasOwn(content, k),
              )
            )
              return reject("Unexpected asset fields");
            if (a.name === form) {
              await tx.asset.updateMany({
                where: { campaignId, name: landing },
                data: { status: "DRAFT" },
              });
            }
            await tx.asset.update({
              where,
              data: { content, status: "DRAFT", revision },
            });
            stage = "ASSETS_IN_REVIEW";
            detail = "Revision " + revision + " · approval reset";
          }
        }
      }
      await tx.campaign.update({
        where: { id: c.id },
        data: {
          stage,
          version: { increment: cmd.action === "create" ? 0 : 1 },
        },
      });
      await audit(cmd.action, detail);
      return tx.campaign.findUniqueOrThrow({ where: { id: c.id }, include });
    },
    { timeout: 15000 },
  );
}
