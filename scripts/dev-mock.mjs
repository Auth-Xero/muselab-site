#!/usr/bin/env node
// `npm run dev:mock`: starts the mock API and `next dev` with NEXT_PUBLIC_API_BASE pointing
// at it. Works the same on Windows, macOS and Linux (no shell tricks, no dependencies).
//
// Environment: MOCK_API_PORT (default 4010), PORT (Next.js, default 3000).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { startMockApi } from "./mock-api.mjs";

const require = createRequire(import.meta.url);
const mockPort = Number(process.env.MOCK_API_PORT || 4010);
const sitePort = process.env.PORT || "3000";
const apiBase = `http://localhost:${mockPort}/api`;

process.env.MOCK_SITE_URL = process.env.MOCK_SITE_URL || `http://localhost:${sitePort}`;
const mock = startMockApi({ port: mockPort });

const nextBin = require.resolve("next/dist/bin/next");
const next = spawn(process.execPath, [nextBin, "dev", "--port", sitePort], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_API_BASE: apiBase },
});
console.log(`[dev:mock] next dev on http://localhost:${sitePort} using ${apiBase}`);

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  mock.close();
  if (next.exitCode === null) next.kill();
  process.exit(code);
}

next.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
