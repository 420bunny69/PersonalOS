export function hasSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function readJsonBody(
  request: Request,
  maxBytes = 12_000
): Promise<{ data: unknown } | { response: Response }> {
  const reader = request.body?.getReader();
  if (!reader) {
    return {
      response: Response.json(
        { error: "Request body is required." },
        { status: 400 }
      ),
    };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return {
        response: Response.json(
          { error: "Request body is too large." },
          { status: 413 }
        ),
      };
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const body = new TextDecoder().decode(bytes);

  try {
    return { data: JSON.parse(body) as unknown };
  } catch {
    return {
      response: Response.json(
        { error: "Request body must be valid JSON." },
        { status: 400 }
      ),
    };
  }
}
