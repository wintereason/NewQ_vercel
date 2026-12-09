import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const url = "http://127.0.0.1:4183/";
let server, browser;
before(async () => {
  server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4183", "--strictPort"], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error("Preview exited");
    try { if ((await fetch(url)).ok) break; } catch {}
    await delay(200);
  }
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
});
after(async () => { await browser?.close(); server?.kill(); });

test("conversation streams, survives navigation and clears on mobile", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  async function navigate(name) {
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page.locator("aside.app-sidebar").getByRole("button", { name, exact: true }).click();
  }
  try {
    await page.route("**/api/chat", route => route.fulfill({ contentType: "application/x-ndjson", body: '{"text":"Refraction"}\n{"text":" bends light."}\n{"done":true}\n' }));
    await page.goto(url);
    await navigate("Ask NewQ");
    await page.getByLabel("What would you like to do?").fill("Explain refraction");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await page.getByText("Refraction bends light.", { exact: false }).waitFor();
    await navigate("Character");
    await navigate("Ask NewQ");
    assert.match(await page.getByRole("log").innerText(), /Refraction bends light/);
    await page.getByRole("button", { name: "Clear conversation" }).click();
    assert.equal(await page.getByRole("log").count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  } finally { await page.close(); }
});

test("a denied microphone and an offline provider preserve typed input", async () => {
  const page = await browser.newPage();
  try {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Denied", "NotAllowedError"));
    });
    await page.route("**/api/chat", route => route.abort("internetdisconnected"));
    await page.goto(url);
    await page.locator("aside.app-sidebar").getByRole("button", { name: "Ask NewQ" }).click();
    await page.getByRole("button", { name: "Speak command" }).click();
    await page.getByText(/microphone access is blocked/i).waitFor();
    await page.getByLabel("What would you like to do?").fill("Explain rainbows");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await page.getByText(/check your connection/i).waitFor();
    assert.equal(await page.getByLabel("What would you like to do?").inputValue(), "Explain rainbows");
    assert.equal(await page.getByRole("log").count(), 0);
  } finally { await page.close(); }
});
