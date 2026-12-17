# RK7 Assistant deployment

The browser sends typed questions to `/api/chatbot/text` and opens `/api/chatbot/live` only after the visitor activates the microphone. Both endpoints run as Vercel Functions. Text uses Gemini `generateContent`; voice uses Gemini Live native bidirectional audio through a protected WebSocket relay, with mono PCM16 at 16 kHz in and PCM at 24 kHz out. The approved RK7 facts live in `api/chatbot/_shared.ts`; no visitor enquiries, administrator data, or internal documents are included.

## Vercel environment variables

In the Vercel project, open **Settings → Environment Variables** and add these for the environments you deploy:

- `GEMINI_API_KEY`: Secret; a Gemini key with Live and `generateContent` access and the intended billing/quota configured. This is server-only. Never prefix it with `VITE_`.
- `CHATBOT_ALLOWED_ORIGINS`: comma-separated exact origins, with no trailing slash. For example: `https://rk7.in,https://www.rk7.in`. Add each Vercel preview hostname only if previews should use the assistant.

The text model fallback order (`gemini-3.1-flash-lite`, then `gemini-3.5-flash`), Live model (`gemini-3.8-live`), and voice (`Achird`) are configured directly in `api/chatbot/_shared.ts`.

## Local testing

Run the existing `npm run dev` command. Vite now mounts the same text and native Live handlers from `api/chatbot` for local requests, so the browser can call `/api/chatbot/text` and `/api/chatbot/live` on the usual Vite origin. Set `GEMINI_API_KEY` in your local server environment; localhost origins are allowed automatically in this Vite-only development mode. The local-development flag is not set in production, where the exact `CHATBOT_ALLOWED_ORIGINS` allowlist is still required.

After changing environment variables, redeploy so the new function deployment receives them. `.env.example` documents the local settings; `.env.local` is ignored by Git and can be used for local server development. The website still uses its existing public `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for content/admin features; Supabase is not on the chatbot request path.

The `api/chatbot` functions use `ws` and Vercel's Node.js runtime. Vercel WebSocket support requires Fluid Compute, which is enabled by default on newer projects. `vercel.json` sets function duration limits; the relay ends each voice session after four minutes so it can close cleanly before the five-minute function cap. Production domains must use HTTPS for microphone access.

## Privacy and limits

The panel explains that voice audio is sent to Google and offers clear-history controls. Conversation text and completed voice transcripts are stored in this browser's local storage for up to seven days; raw microphone audio and credentials are not stored by the RK7 app. Functions do not log message bodies or audio. Text is limited to 12 requests per IP per five minutes. Live is limited to four starts per IP per hour, one concurrent session per IP per function instance, four minutes and 30 MB of submitted audio per session. Text allows two concurrent requests per IP per function instance; Live output is capped at 64 MB, and the browser playback queue at 30 seconds.

The in-memory rate counters are instance-local, so they are best-effort abuse limits rather than a global cost ceiling. Use a shared rate-limit store and billing alerts for production-wide quotas. Review Google's data handling and retention terms before launch.

## Runtime checks still required

This source integration cannot verify account-specific Google model access or physical-device microphone/audio behavior. After configuring Vercel, confirm the deployment accepts the origins, text answers use the configured fallback order, and Live setup/transcription/audio playback work in supported browsers. Confirm the Vercel project has Fluid Compute enabled. Until those checks pass with a real `GEMINI_API_KEY`, provider and deployment acceptance remain pending.
