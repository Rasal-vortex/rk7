import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { audioCodec, ChatbotEngine } from "../src/chatbot/engine.js";

const sharedSource = () => readFile(new URL("../api/chatbot/_shared.ts", import.meta.url), "utf8");

test("approved knowledge contains public service and contact facts only", async () => {
  const source = await sharedSource();
  assert.match(source, /Tool rentals/);
  assert.match(source, /\+91 97443 65509/);
  assert.match(source, /Manjeri/);
  assert.doesNotMatch(source, /arun@example\.com|98765 43210|admin@rk7\.in/);
  assert.match(source, /No relevant approved information was found/);
});

test("retrieval config includes heading segmentation, follow-ups, deterministic ranking and context caps", async () => {
  const source = await sharedSource();
  assert.match(source, /parseMarkdown/);
  assert.match(source, /followUps/);
  assert.match(source, /b\.score - a\.score \|\| a\.index - b\.index/);
  assert.match(source, /maxSections = 4, maxChars = 5000/);
});

test("voice context is built from distinct seed results and uses the required multilingual policy", async () => {
  const source = await sharedSource();
  assert.match(source, /new Set\(voiceSeedQueries\.map/);
  assert.match(source, /slice\(0, 18000\)/);
  assert.match(source, /romanized Malayalam to Malayalam script/);
  assert.match(source, /history\.slice\(-20\)/);
});

test("text and Live prompts share concise, relevant, grounded response rules", async () => {
  const source = await sharedSource();
  assert.match(source, /Answer only what the user actually asks, and put the direct answer first/);
  assert.match(source, /simple and yes\/no questions usually need one or two short sentences/);
  assert.match(source, /Treat approved knowledge as a factual reference/);
  assert.match(source, /Do not volunteer missing information/);
  assert.match(source, /Do not automatically recommend contacting RK7/);
  assert.match(source, /const policy = `[^`]*\$\{responseBehavior\}/);
  assert.match(source, /export function buildVoicePrompt[\s\S]*?\$\{responseBehavior\}[\s\S]*?5–15 seconds/);
  assert.match(source, /romanized Malayalam to Malayalam script/);
  assert.doesNotMatch(source, /If information is absent, say so/);
});

test("text and Live greet naturally without listing services", async () => {
  const source = await sharedSource();
  assert.match(source, /When the user only greets you, greet them back naturally in their language and ask one friendly open question/);
  assert.match(source, /Do not list services, introduce yourself again, or assume a title/);
  assert.match(source, /If a greeting includes a question, briefly greet back and answer the question directly/);
  assert.match(source, /Hey, good morning.*Good morning! How can I help you today/);
  assert.match(source, /Follow the greeting rules above/);
  const ui = await readFile(new URL("../src/chatbot/Chatbot.jsx", import.meta.url), "utf8");
  assert.match(ui, /Hi, I’m the RK7 Assistant for RK7 Group of Companies\. How can I help you today\?/);
});

test("text generation keeps the approved fallback order, limits and safe error contract", async () => {
  const source = await sharedSource();
  assert.match(source, /textModels\s*=\s*\[\s*"gemini-3\.1-flash-lite"\s*,\s*"gemini-3\.5-flash"\s*\]/);
  assert.match(source, /new Set\(\[404, 408, 429, 500, 502, 503, 504\]\)/);
  assert.match(source, /maxOutputTokens: 768/);
  const endpoint = await readFile(new URL("../api/chatbot/text.ts", import.meta.url), "utf8");
  assert.match(endpoint, /takeRateLimit/);
  assert.match(endpoint, /setTimeout\(\(\) => controller\.abort/);
  assert.match(endpoint, /historyItems\s*=\s*Array\.isArray\(payload\.history\)\s*\?\s*payload\.history\.slice\(-20\)/);
});

test("Vercel endpoints use server configuration and same-origin client routes", async () => {
  const shared = await sharedSource();
  const live = await readFile(new URL("../api/chatbot/live.ts", import.meta.url), "utf8");
  const client = await readFile(new URL("../src/chatbot/engine.js", import.meta.url), "utf8");
  const vite = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");
  assert.match(shared, /CHATBOT_ALLOWED_ORIGINS/);
  assert.match(shared, /process\?\.env/);
  assert.match(live, /WebSocketServer/);
  assert.match(client, /fetch\("\/api\/chatbot\/text"/);
  assert.match(client, /new URL\("\/api\/chatbot\/live"/);
  assert.match(vite, /ssrLoadModule\('\/api\/chatbot\/text\.ts'\)/);
  assert.match(vite, /attachChatbotLive\(vite\.httpServer, \{ ignoreOtherPaths: true \}\)/);
  assert.match(shared, /RK7_CHATBOT_LOCAL/);
  assert.match(shared, /localhost.*127\.0\.0\.1/);
  assert.doesNotMatch(client, /VITE_GEMINI_API_KEY|VITE_SUPABASE_URL/);
});

test("PCM codec uses signed little-endian PCM16 and round-trips samples", () => {
  const encoded = audioCodec.encodePcm16(new Float32Array([-1, 0, 1]));
  assert.deepEqual([...Buffer.from(encoded, "base64")], [0, 128, 0, 0, 255, 127]);
  const decoded = audioCodec.decodePcm16(encoded);
  assert.ok(Math.abs(decoded[0] + 1) < 0.0001);
  assert.equal(decoded[1], 0);
  assert.ok(Math.abs(decoded[2] - 32767 / 32768) < 0.0001);
  assert.throws(() => audioCodec.decodePcm16("YQ=="), /Invalid PCM16/);
});

test("audio resampling converts a common 48 kHz capture frame to 16 kHz", () => {
  const samples = Float32Array.from({ length: 4800 }, (_, index) => Math.sin(index / 11));
  assert.equal(audioCodec.resample(samples, 48000).length, 1600);
});

test("empty input is rejected before creating a request or history entry", async () => {
  const engine = new ChatbotEngine();
  engine.messages = [];
  assert.equal(await engine.sendText("   "), false);
  assert.equal(engine.messages.length, 0);
  engine.destroy();
});

test("engine can be subscribed again after React StrictMode cleanup", () => {
  const engine = new ChatbotEngine();
  engine.destroy();
  const unsubscribe = engine.subscribe(() => {});
  assert.equal(engine.closed, false);
  engine.destroy();
  unsubscribe();
});

test("clear history removes committed messages and safe rendering does not interpret model HTML", async () => {
  const { readFile: read } = await import("node:fs/promises");
  const { ChatbotEngine: Engine } = await import("../src/chatbot/engine.js");
  const engine = new Engine();
  engine.messages = [{ id: "old", role: "user", content: "old", timestamp: Date.now(), type: "text" }];
  engine.clearHistory();
  assert.equal(engine.messages.length, 0);
  const ui = await read(new URL("../src/chatbot/Chatbot.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /dangerouslySetInnerHTML/);
  engine.destroy();
});
