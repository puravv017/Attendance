import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "ATTENDANCE_");
  const proxy = {
    "/api": {
      target: env.ATTENDANCE_PROXY_TARGET || "http://127.0.0.1:4000",
      changeOrigin: true,
    },
  };

  return {
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { proxy },
  };
});
