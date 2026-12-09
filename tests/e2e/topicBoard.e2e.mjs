// Run: npm run build && npm run e2e   (set CHROME_PATH to a Chrome/Chromium binary if Playwright's browser is not installed)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

const PORT = 4179;
let server, browser;
const md = "# Photosynthesis\nFirst, plants absorb sunlight. Then they make glucose. Finally, oxygen is released.\n\n# Mitosis vs Meiosis\nMitosis makes identical cells vs meiosis makes four unique cells.\n\n# Deforestation\nTrees are cut down, which means carbon dioxide levels rise.\n";

before(async () => {
  server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
  for (let i = 0; i < 40; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
});
after(async () => { await browser?.close(); server?.kill(); });

test("topic board: diagrams, paging and add to notes", async () => {
  const file = { name: "doc.md", mimeType: "text/markdown", buffer: Buffer.from(md) };
  const page = await browser.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  await page.getByRole("button", { name: /Study Hub/ }).first().click();
  await page.locator("input[type=file]").setInputFiles(file);
  await page.getByRole("button", { name: "Topic board" }).click();
  const board = page.locator(".smart-topic-board");
  const expected = [["Photosynthesis", 3], ["Mitosis vs Meiosis", 2], ["Deforestation", 2]];
  for (let i = 0; i < 3; i++) {
    assert.match(await board.locator(".hint").first().innerText(), new RegExp(`Topic ${i + 1} of 3`));
    assert.equal(await board.locator("h3").first().innerText(), expected[i][0]);
    assert.equal(await board.locator(".study-node").count(), expected[i][1]);
    if (i < 2) await board.getByRole("button", { name: /Next ›/ }).click();
  }
  assert.ok(await board.getByRole("button", { name: /Next ›/ }).isDisabled());
  await board.getByRole("button", { name: /Add to notes/ }).click();
  assert.match(await page.locator("textarea").first().inputValue(), /Deforestation/);
  await page.close();
});
