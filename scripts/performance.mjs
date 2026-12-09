import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";

const url = "http://127.0.0.1:4186/";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4186", "--strictPort"], { stdio: "inherit" });
let chrome;
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error("Preview failed to start");
    try { if ((await fetch(url)).ok) { ready = true; break; } } catch {}
    await delay(250);
  }
  if (!ready) throw new Error("Preview timed out");
  chrome = await launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ["--headless", "--no-sandbox", "--disable-dev-shm-usage"] });
  const result = await lighthouse(url, { port: chrome.port, onlyCategories: ["performance", "accessibility", "best-practices", "seo"], output: "json", logLevel: "error" });
  await mkdir("reports", { recursive: true });
  await writeFile("reports/lighthouse.json", result.report);
  const scores = Object.fromEntries(Object.entries(result.lhr.categories).map(([id, category]) => [id, Math.round(category.score * 100)]));
  console.table(scores);
  if (Object.values(scores).some(score => score < 95)) process.exitCode = 1;
} finally {
  try { await chrome?.kill(); } finally { server.kill(); }
}
