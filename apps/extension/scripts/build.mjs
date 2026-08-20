import { cp, mkdir, rm } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist/sidepanel", { recursive: true });
await cp("manifest.json", "dist/manifest.json");
await cp("src/context.js", "dist/context.js");
await cp("src/api.js", "dist/api.js");
await cp("src/service-worker.js", "dist/service-worker.js");
await cp("src/sidepanel", "dist/sidepanel", { recursive: true });
