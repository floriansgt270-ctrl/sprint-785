import { isSameOrigin, readJson } from "@/lib/request";
import { getViewer } from "@/lib/session";
import { recordAnswer } from "@/lib/study";
import { answerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return new Response(null, { status: 403 });
  const viewer = await getViewer();
  if (!viewer?.accessUntil) return new Response(null, { status: 401 });
  const parsed = answerSchema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });
  const result = await recordAnswer(viewer.user.id, parsed.data);
  return result ? Response.json(result) : new Response(null, { status: 404 });
}
