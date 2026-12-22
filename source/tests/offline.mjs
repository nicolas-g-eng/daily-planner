import { chromium } from "playwright";
const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto("http://localhost:4173/"); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500);
await p.getByRole("button", { name: "Adicionar ou buscar" }).first().click(); await p.getByRole("textbox", { name: "Adicionar ou buscar" }).fill("sem internet"); await p.keyboard.press("Enter"); await p.waitForTimeout(500);
await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1200);
console.log("abre offline:", (await p.locator("main").innerText()).includes("sem internet"), "fontes:", await p.evaluate(() => document.fonts.check('600 20px "Geist Variable"')), "erros:", errs);
await b.close();
