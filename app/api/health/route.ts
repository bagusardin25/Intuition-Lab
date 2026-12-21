import { connection } from "next/server";
import { modelStatus } from "@/lib/coach/model";
import pkg from "@/package.json";

export async function GET() {
  // Read the environment at request time, not at build time.
  await connection();
  return Response.json({
    ok: true,
    coach: modelStatus(),
    version: pkg.version,
  });
}
