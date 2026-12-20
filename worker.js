// Mey Society on Cloudflare Workers. Static files are served straight from the asset store; this script only
// runs for the video folders (see run_worker_first in wrangler.jsonc). iPhone Safari plays a video only when the
// server answers its byte-range requests with "206 Partial Content", which the asset store does not do on its own.
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const range = request.headers.get("Range");
    if (!/\.(mp4|m4v|webm|mov)$/i.test(url.pathname) || request.method !== "GET" && request.method !== "HEAD") {
      return env.ASSETS.fetch(request);
    }
    const cache = caches.default;
    const key = new Request(url.toString(), { method: "GET" });
    let full = await cache.match(key);
    const fromCache = !!full;
    if (!full) full = await env.ASSETS.fetch(key);
    if (!full.ok || !full.body) return full;
    let size = Number(full.headers.get("Content-Length")) || null;
    if (size === null) { // asset store streamed it without a length: read it once so it can be sliced and cached
      const buf = await full.arrayBuffer();
      size = buf.byteLength;
      full = new Response(buf, { status: 200, headers: full.headers });
    }
    const headers = new Headers(full.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=2592000");
    headers.delete("Content-Range");
    if (!fromCache && size !== null) ctx.waitUntil(cache.put(key, new Response(full.clone().body, { status: 200, headers })));
    if (!range || size === null) return new Response(request.method === "HEAD" ? null : full.body, { status: 200, headers });

    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!m || (m[1] === "" && m[2] === "")) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    let start, end;
    if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; }
    else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });

    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    if (request.method === "HEAD") return new Response(null, { status: 206, headers });
    return new Response(slice(full.body, start, end), { status: 206, headers });
  },
};

// pass through only bytes start..end (inclusive) of a stream, then stop reading
function slice(body, start, end) {
  const reader = body.getReader();
  let pos = 0;
  return new ReadableStream({
    async pull(ctrl) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) { ctrl.close(); return; }
        const a = pos, b = pos + value.length; pos = b;
        if (b <= start) continue;
        const from = Math.max(0, start - a), to = Math.min(value.length, end + 1 - a);
        if (to > from) ctrl.enqueue(value.subarray(from, to));
        if (pos > end) { ctrl.close(); reader.cancel().catch(() => {}); }
        return;
      }
    },
    cancel() { reader.cancel().catch(() => {}); },
  });
}
