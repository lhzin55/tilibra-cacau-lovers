// Inicia o servidor de produção gerado por `npm run build`.
// Carrega o arquivo .env (se existir) antes de subir, para que chaves como
// AZURE_OPENAI_KEY e OPENAI_API_KEY fiquem disponíveis apenas no servidor.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const envFile = resolve(process.cwd(), ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

process.env.HOST ??= "0.0.0.0";
process.env.PORT ??= "3000";

const entry = resolve(process.cwd(), ".output/server/index.mjs");
if (!existsSync(entry)) {
  console.error("Build não encontrado. Rode primeiro: npm run build");
  process.exit(1);
}
console.log(
  `Forest Trace IA em http://localhost:${process.env.PORT} (rede local: porta ${process.env.PORT})`,
);
await import(pathToFileURL(entry).href);
