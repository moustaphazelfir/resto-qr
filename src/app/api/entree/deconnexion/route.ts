import { deconnecter } from "@/lib/entree";

export async function POST() {
  await deconnecter();
  return Response.json({ ok: true });
}
