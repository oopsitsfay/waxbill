import { answer } from "@/agent/answer";
import { enterDemo, isDemoReady, useUp } from "@/lib/demo";

export const maxDuration = 300;

// Open to everyone, about the demo shop only.
export async function POST(request: Request) {
  if (!isDemoReady()) return Response.json({ error: "The demo isn't switched on." }, { status: 404 });
  const { shop, visitor } = await enterDemo();
  return answer(request, shop, () => useUp("ask", visitor));
}
