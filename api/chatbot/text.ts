import { clientKey, generateText, getAllowedOrigin, takeRateLimit, acquireTextRequest, releaseTextRequest } from "./_shared.ts";

function reply(res: any, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

async function readPayload(req: any) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    size += bytes.byteLength;
    if (size > 256_000) throw new Error("PAYLOAD_TOO_LARGE");
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export default async function handler(req: any, res: any) {
  const origin = getAllowedOrigin(req);
  if (!origin) return reply(res, 403, { error: { code: "ORIGIN_NOT_ALLOWED", message: "This website cannot use the assistant." } });
  res.setHeader("access-control-allow-origin", origin);
  res.setHeader("access-control-allow-methods", "POST, OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
  res.setHeader("vary", "origin");
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  if (req.method !== "POST") return reply(res, 405, { error: { code: "METHOD_NOT_ALLOWED", message: "Request could not be completed." } });
  const key = `text:${clientKey(req)}`;
  if (!takeRateLimit(key, 12, 5 * 60_000)) return reply(res, 429, { error: { code: "RATE_LIMITED", message: "Please wait a moment before trying again.", retryable: true } });
  if (Number(req.headers["content-length"] || 0) > 256_000) return reply(res, 413, { error: { code: "PAYLOAD_TOO_LARGE", message: "That message is too long." } });

  let payload: any;
  try { payload = await readPayload(req); }
  catch (error) {
    const tooLarge = error instanceof Error && error.message === "PAYLOAD_TOO_LARGE";
    return reply(res, tooLarge ? 413 : 400, { error: { code: tooLarge ? "PAYLOAD_TOO_LARGE" : "INVALID_INPUT", message: tooLarge ? "That message is too long." : "Please send a valid message." } });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || Object.keys(payload).some((field) => !["requestId", "message", "history"].includes(field))) {
    return reply(res, 400, { error: { code: "INVALID_INPUT", message: "The request could not be processed." } });
  }
  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  const requestId = typeof payload.requestId === "string" ? payload.requestId.slice(0, 80) : "";
  const historyItems = Array.isArray(payload.history) ? payload.history.slice(-20) : [];
  if (!message || message.length > 4000 || !requestId || historyItems.some((item: any) =>
    !item || !["user", "model"].includes(item.role) || typeof item.content !== "string" || item.content.length > 4000)) {
    return reply(res, 400, { requestId, error: { code: "INVALID_INPUT", message: "Please enter a message under 4,000 characters." } });
  }
  if (!acquireTextRequest(key)) return reply(res, 429, { requestId, error: { code: "BUSY", message: "Please wait for your current answer to finish.", retryable: true } });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), 30_000);
  const disconnect = () => { if (!res.writableEnded) controller.abort(new DOMException("Client disconnected", "AbortError")); };
  req.once?.("aborted", disconnect);
  res.once?.("close", disconnect);
  try {
    const history = historyItems.map((item: any) => ({ role: item.role as "user" | "model", content: item.content }));
    const result = await generateText(message, history, controller.signal);
    if (!res.writableEnded) return reply(res, 200, { requestId, text: result.text });
  } catch (error) {
    if (res.writableEnded) return;
    const code = error instanceof Error ? error.message : "PROVIDER_FAILURE";
    if (code === "CONFIG_MISSING") return reply(res, 503, { requestId, error: { code, message: "RK7 Assistant is not configured yet." } });
    if (controller.signal.aborted && controller.signal.reason?.name === "TimeoutError") return reply(res, 504, { requestId, error: { code: "REQUEST_TIMEOUT", message: "RK7 Assistant is taking too long. Please try again.", retryable: true } });
    if (controller.signal.aborted) return;
    return reply(res, 502, { requestId, error: { code: "PROVIDER_UNAVAILABLE", message: "RK7 Assistant could not answer just now. Please try again.", retryable: true } });
  } finally {
    clearTimeout(timeout);
    req.off?.("aborted", disconnect);
    res.off?.("close", disconnect);
    releaseTextRequest(key);
  }
}
