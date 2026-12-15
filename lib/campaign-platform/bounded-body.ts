export async function boundedBody(req: Request, limit: number): Promise<string> {
  if (Number(req.headers.get("content-length")) > limit) throw Error("body-too-large");
  const reader = req.body?.getReader(); if (!reader) throw Error("body-required");
  const chunks: Uint8Array[] = []; let bytes = 0, reads = 0;
  const deadline = Date.now() + 3000;
  try {
    for (;;) {
      if (++reads > 256 || Date.now() >= deadline) throw Error("body-bound");
      let timer: ReturnType<typeof setTimeout> | undefined;
      const value = await Promise.race([reader.read(), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("body-timeout")), Math.max(1, deadline - Date.now()));
      })]).finally(() => clearTimeout(timer));
      if (value.done) break;
      bytes += value.value.byteLength;
      if (bytes > limit) throw Error("body-too-large");
      chunks.push(value.value);
    }
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks));
  } finally { void reader.cancel().catch(() => {}); }
}
