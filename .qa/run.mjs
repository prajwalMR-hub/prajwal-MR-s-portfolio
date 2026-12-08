import { chromium } from "playwright";

const file = process.argv[2] || ".qa/stack.mjs";
const url = process.argv[3] || process.env.QA_URL || "http://localhost:5173/";
const width = +(process.env.QA_W || 1440);
const height = +(process.env.QA_H || 900);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + String(e)));
page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text()));
page.on("requestfailed", (r) => errors.push("reqfail: " + r.url() + " " + (r.failure()?.errorText || "")));

await page.goto(url, { waitUntil: "networkidle" });
const mod = await import("file://" + process.cwd().replace(/\\/g, "/") + "/" + file);
const result = await mod.default(page);
console.log(JSON.stringify({ result, errors }, null, 2));
await browser.close();
