import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Configuração standalone (sem dependência de plataformas externas).
// - `npm run dev`   : servidor de desenvolvimento (porta 3000)
// - `npm run build` : gera .output/ (servidor Node) para `npm start`
export default defineConfig(({ command, mode }) => {
  // Em desenvolvimento, expõe as variáveis do .env ao código de servidor via process.env.
  // Elas NUNCA vão para o bundle do navegador.
  if (command === "serve") {
    const env = loadEnv(mode, process.cwd(), "");
    for (const [key, value] of Object.entries(env)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }

  return {
    server: {
      port: Number(process.env["PORT"]) || 3000,
    },
    plugins: [
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tailwindcss(),
      tanstackStart({ server: { entry: "server" } }),
      ...(command === "build" ? [nitro({ preset: "node-server" })] : []),
      viteReact(),
    ],
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: ["react", "react-dom", "@tanstack/react-query", "@tanstack/query-core"],
    },
  };
});
