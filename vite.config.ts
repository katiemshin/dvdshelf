import path from "node:path";
import { defineConfig, loadEnv, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { logApi } from "./scripts/log-api.ts";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load .env without a prefix filter, but only into this Node process: the key goes to the dev
  // server's log API and never into client code (Vite only exposes VITE_* variables to the page).
  const env = loadEnv(mode, __dirname, "");
  return {
    plugins: [react(), tailwindcss(), logApi({ root: __dirname, tmdbKey: env.TMDB_API_KEY?.trim() || undefined })],
    resolve: {
      alias: [
        { find: "@", replacement: path.resolve(__dirname, "./src") },
        // lucide 1.x dropped brand logos; src/lib/lucide-react.tsx restores them on top of the real package.
        { find: /^lucide-react$/, replacement: path.resolve(__dirname, "./src/lib/lucide-react.tsx") },
        { find: "lucide-react-upstream", replacement: path.resolve(__dirname, "./node_modules/lucide-react") },
        // recharts 3's Tooltip callback types reject recharts 2 style callbacks; src/lib/recharts.tsx adapts them.
        { find: /^recharts$/, replacement: path.resolve(__dirname, "./src/lib/recharts.tsx") },
        { find: "recharts-upstream", replacement: path.resolve(__dirname, "./node_modules/recharts") },
      ],
    },
    optimizeDeps: {
      include: [
        "@base-ui/react/button",
        "@base-ui/react/checkbox",
        "@base-ui/react/dialog",
        "@base-ui/react/input",
        "@base-ui/react/menu",
        "@base-ui/react/merge-props",
        "@base-ui/react/popover",
        "@base-ui/react/select",
        "@base-ui/react/tabs",
        "@base-ui/react/use-render",
        "@tanstack/react-query",
        "class-variance-authority",
        "clsx",
        "date-fns",
        "@icons-pack/react-simple-icons",
        "lucide-react-upstream",
        "motion/react",
        "next-themes",
        "react",
        "react-day-picker",
        "react-dom/client",
        "react-is",
        "react-router-dom",
        "recharts-upstream",
        "sonner",
        "tailwind-merge",
      ],
    },
    server: {
      port: 3000,
      watch: {
        // the log API rewrites this file; the page refetches logs itself, so don't reload on it
        ignored: ["**/src/data/logs.json", "**/scripts/.cache/**"],
      },
    },
  } satisfies UserConfig;
});
