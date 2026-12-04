import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function localChatbotFunctions() {
  return {
    name: 'rk7-local-chatbot-functions',
    async configureServer(vite) {
      // Load server-only env values for the local API runtime. Vite only exposes
      // VITE_-prefixed values to browser code, so GEMINI_API_KEY stays private.
      const localEnv = loadEnv(vite.config.mode, process.cwd(), '');
      for (const [name, value] of Object.entries(localEnv)) {
        if (process.env[name] === undefined) process.env[name] = value;
      }
      // Local Vite development may use any available localhost port. This flag
      // is set only by configureServer and never enters a production build.
      process.env.RK7_CHATBOT_LOCAL = 'true';

      const [{ default: textHandler }, liveModule] = await Promise.all([
        vite.ssrLoadModule('/api/chatbot/text.ts'),
        vite.ssrLoadModule('/api/chatbot/live.ts'),
      ]);

      vite.middlewares.use('/api/chatbot/text', (request, response, next) => {
        Promise.resolve(textHandler(request, response)).catch(next);
      });

      if (!vite.httpServer) throw new Error('RK7 chatbot requires Vite HTTP server mode.');
      liveModule.attachChatbotLive(vite.httpServer, { ignoreOtherPaths: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), localChatbotFunctions()],
});
