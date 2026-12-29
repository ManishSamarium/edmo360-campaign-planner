import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { authorize, login, logout } from "../../lib/auth";
import { Failure } from "../../lib/failure";
import { list, perform } from "../../lib/workflow";
async function readBody(r: NextRequest) {
  const reader = r.body?.getReader();
  if (!reader) throw new Failure("Request body required", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.byteLength;
    if (size > 64000) {
      await reader.cancel();
      throw new Failure("Request too large", 413);
    }
    chunks.push(next.value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function handle(r: NextRequest) {
  try {
    if (r.method === "POST") {
      const intent = r.nextUrl.searchParams.get("auth");
      const user =
        intent === "login" || intent === "logout"
          ? undefined
          : await authorize(r);
      const origin = r.headers.get("origin");
      if (
        !r.headers.get("content-type")?.startsWith("application/json") ||
        !r.headers.get("x-planner") ||
        (origin && origin !== r.nextUrl.origin)
      )
        throw new Failure("Invalid request origin", 403);
      if (Number(r.headers.get("content-length")) > 64000)
        throw new Failure("Request too large", 413);

      if (intent === "login") return await login(await readBody(r));
      if (intent === "logout") return await logout(r);
      const result = await perform(user!, await readBody(r));
      return NextResponse.json(result, {
        status: "error" in result ? 409 : 200,
      });
    }
    const user = await authorize(r);
    return NextResponse.json(
      { email: user.email, campaigns: await list() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    if (e instanceof Failure)
      return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError || e instanceof SyntaxError)
      return NextResponse.json(
        {
          error: "Invalid input",
          fields: e instanceof ZodError ? e.issues.map((i) => i.path) : [],
        },
        { status: 400 },
      );
    return NextResponse.json(
      { error: "Request failed. Please retry." },
      { status: 500 },
    );
  }
}
export const GET = handle,
  POST = handle;
