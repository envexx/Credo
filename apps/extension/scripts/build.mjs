import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
const configured = process.env.APP_BASE_URL ?? "http://localhost:3000";
const origin = new URL(configured).origin;
if (configured.replace(/\/$/, "") !== origin) throw new Error("APP_BASE_URL must be an origin");
await rm("dist", { recursive: true, force: true });
await mkdir("dist/sidepanel", { recursive: true });
await cp("manifest.json", "dist/manifest.json");
await cp("src/context.js", "dist/context.js");
await cp("src/api.js", "dist/api.js");
await cp("src/service-worker.js", "dist/service-worker.js");
await cp("src/sidepanel", "dist/sidepanel", { recursive: true });
// store icons ship in every build (manifest references them by relative path)
await cp("icons", "dist/icons", { recursive: true });
const api = await readFile("dist/api.js", "utf8");
await writeFile("dist/api.js", api.replace('const ORIGIN = "http://localhost:3000";', `const ORIGIN = ${JSON.stringify(origin)};`));
const manifest = JSON.parse(await readFile("dist/manifest.json", "utf8"));
manifest.host_permissions = [`${origin}/*`];
await writeFile("dist/manifest.json", `${JSON.stringify(manifest, null, 2)}\n`);
