import { createServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { acquireSession, buildVoicePrompt, clientKey, getAllowedOrigin, liveModel, liveVoice, releaseSession, GEMINI_API_KEY, takeRateLimit } from "./_shared.ts";

const MAX_SESSION_MS = 4 * 60_000;
const MAX_CLIENT_FRAME = 256_000;
const MAX_INPUT_AUDIO_CHARS = 96_000;
const MAX_SESSION_AUDIO_CHARS = 30 * 1024 * 1024;
const MAX_PROVIDER_FRAME = 1_000_000;
const MAX_SESSION_PROVIDER_CHARS = 64 * 1024 * 1024;
const safeSend = (client: WebSocket, body: unknown) => { if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(body)); };
const server = createServer((_request, response) => { response.writeHead(404).end("Not found"); });

export function attachChatbotLive(server: ReturnType<typeof createServer>, options: { ignoreOtherPaths?: boolean } = {}) {
const gateway = new WebSocketServer({ noServer: true, maxPayload: MAX_CLIENT_FRAME, perMessageDeflate: false });

server.on("upgrade", (request: any, socket, head) => {
  const path = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`).pathname;
  if (path !== "/api/chatbot/live") {
    if (!options.ignoreOtherPaths) { socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n"); socket.destroy(); }
    return;
  }
  const origin = getAllowedOrigin(request);
  const ip = clientKey(request);
  if (!origin || !GEMINI_API_KEY) {
    const status = !origin ? "403 Forbidden" : "503 Service Unavailable";
    console.warn("[RK7 voice] WebSocket upgrade rejected", { status, reason: !origin ? "origin_not_allowed" : "gemini_key_missing" });
    socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    socket.destroy(); return;
  }
  if (!takeRateLimit(`voice:${ip}`, 4, 60 * 60_000) || !acquireSession(ip)) {
    console.warn("[RK7 voice] WebSocket upgrade rejected", { status: "429 Too Many Requests", reason: "rate_or_session_limit" });
    socket.write("HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n");
    socket.destroy(); return;
  }
  gateway.handleUpgrade(request, socket, head, (client) => {
    gateway.emit("connection", client, request, ip);
  });
});

gateway.on("connection", (client: WebSocket, _request: any, ip: string) => {
  console.info("[RK7 voice] browser relay connected");
  let upstream: WebSocket | null = null;
  let started = false;
  let setupReady = false;
  let closed = false;
  let setupTimer: ReturnType<typeof setTimeout> | undefined;
  let sessionTimer: ReturnType<typeof setTimeout> | undefined;
  let sentAudioChars = 0;
  let providerChars = 0;
  const closeBoth = (code = 1000, reason = "Session ended") => {
    if (closed) return;
    closed = true;
    clearTimeout(setupTimer); clearTimeout(sessionTimer);
    console.info("[RK7 voice] session closing", { code, reason });
    if (upstream && upstream.readyState < WebSocket.CLOSING) upstream.close(code, reason);
    if (client.readyState < WebSocket.CLOSING) client.close(code, reason);
    releaseSession(ip);
  };
  sessionTimer = setTimeout(() => {
    safeSend(client, { error: { code: "SESSION_LIMIT", message: "Voice session ended. Start again to continue." } });
    closeBoth(1000, "Session time limit");
  }, MAX_SESSION_MS);

  client.on("message", (frame, isBinary) => {
    if (closed || isBinary) { closeBoth(1003, "Text frames required"); return; }
    const raw = frame.toString("utf8");
    if (!raw || raw.length > MAX_CLIENT_FRAME) { closeBoth(1009, "Frame too large"); return; }
    let message: any;
    try { message = JSON.parse(raw); } catch { closeBoth(1003, "Invalid frame"); return; }
    if (!started) {
      if (message?.type !== "start" || Object.keys(message).some((field) => !["type", "sessionId", "history"].includes(field))) { closeBoth(1008, "Start frame required"); return; }
      const historyItems = Array.isArray(message.history) ? message.history.slice(-20) : [];
      if (historyItems.some((item: any) => !item || !["user", "model"].includes(item.role) || typeof item.content !== "string" || item.content.length > 4000)) { closeBoth(1008, "Invalid history"); return; }
      started = true;
      const endpoint = new URL("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent");
      endpoint.searchParams.set("key", GEMINI_API_KEY);
      try {
        upstream = new WebSocket(endpoint.toString());
        upstream.on("open", () => {
          console.info("[RK7 voice] Gemini Live connected", { model: liveModel });
          setupTimer = setTimeout(() => {
            if (!setupReady) { safeSend(client, { error: { code: "VOICE_SETUP_TIMEOUT", message: "Voice setup took too long. Please try again." } }); closeBoth(1011, "Setup timeout"); }
          }, 15_000);
          upstream?.send(JSON.stringify({ setup: {
            model: `models/${liveModel}`,
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: liveVoice } } } },
            inputAudioTranscription: {}, outputAudioTranscription: {},
            systemInstruction: { parts: [{ text: buildVoicePrompt(historyItems) }] },
          } }));
        });
        upstream.on("message", (providerFrame, binary) => {
          if (closed) return;
          // Gemini Live can send JSON protocol messages in binary WebSocket
          // frames. Decode the bytes as UTF-8 and validate the JSON payload;
          // the frame type alone does not mean the message is audio/binary data.
          const rawProvider = providerFrame.toString("utf8");
          providerChars += rawProvider.length;
          if (rawProvider.length > MAX_PROVIDER_FRAME || providerChars > MAX_SESSION_PROVIDER_CHARS) {
            safeSend(client, { error: { code: "SESSION_LIMIT", message: "Voice session reached its usage limit." } }); closeBoth(1009, "Provider byte limit"); return;
          }
          try {
            const data = JSON.parse(rawProvider);
            if (data.setupComplete) {
              setupReady = true;
              clearTimeout(setupTimer);
              console.info("[RK7 voice] Gemini Live setup complete", { binaryFrame: binary });
            }
            if (data.error) { safeSend(client, { error: { code: "PROVIDER_UNAVAILABLE", message: "Voice is temporarily unavailable." } }); closeBoth(1011, "Provider unavailable"); return; }
            safeSend(client, data);
          } catch {
            console.error("[RK7 voice] invalid Gemini Live JSON frame", { binaryFrame: binary, bytes: rawProvider.length });
            safeSend(client, { error: { code: "PROVIDER_UNAVAILABLE", message: "Voice returned an invalid response." } }); closeBoth(1011, "Invalid provider response");
          }
        });
        upstream.on("error", (error: any) => {
          console.error("[RK7 voice] Gemini Live transport error", { code: error?.code || error?.name || "unknown" });
          safeSend(client, { error: { code: "PROVIDER_UNAVAILABLE", message: "Voice connection failed." } }); closeBoth(1011, "Provider connection failed");
        });
        upstream.on("close", (code, reason) => {
          console.warn("[RK7 voice] Gemini Live closed", { code, reason: reason.toString() });
          if (!closed) closeBoth(1011, "Voice connection closed");
        });
      } catch { safeSend(client, { error: { code: "VOICE_CONNECT_FAILED", message: "Could not connect to voice." } }); closeBoth(1011, "Voice connection failed"); }
      return;
    }
    if (!setupReady || !upstream || upstream.readyState !== WebSocket.OPEN) { closeBoth(1008, "Voice setup not ready"); return; }
    const audio = message?.realtimeInput?.audio;
    if (Object.keys(message || {}).length !== 1 || !audio || Object.keys(audio).some((field) => !["mimeType", "data"].includes(field)) ||
      audio.mimeType !== "audio/pcm;rate=16000" || typeof audio.data !== "string" || audio.data.length > MAX_INPUT_AUDIO_CHARS) {
      closeBoth(1008, "Unsupported voice frame"); return;
    }
    sentAudioChars += audio.data.length;
    if (sentAudioChars > MAX_SESSION_AUDIO_CHARS) { safeSend(client, { error: { code: "SESSION_LIMIT", message: "Voice session reached its usage limit." } }); closeBoth(1009, "Session audio limit"); return; }
    if (upstream.bufferedAmount > 1_000_000) { safeSend(client, { error: { code: "BACKPRESSURE", message: "Voice connection is too busy. Please restart." } }); closeBoth(1013, "Provider is busy"); return; }
    upstream.send(raw);
  });
  client.on("error", (error: any) => {
    console.warn("[RK7 voice] browser relay error", { code: error?.code || error?.name || "unknown" });
    closeBoth(1011, "Client connection failed");
  });
  client.on("close", (code, reason) => {
    console.info("[RK7 voice] browser relay closed", { code, reason: reason.toString() });
    closeBoth(1000, "Client closed");
  });
});
return gateway;
}

attachChatbotLive(server);
export default server;
