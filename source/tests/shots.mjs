import { chromium, devices } from "playwright";
const browser = await chromium.launch();
const errors = [];
for (const [dev, opts] of [["pc", { viewport: { width: 1366, height: 900 } }], ["cel", devices["Pixel 7"]]]) {
  const ctx = await browser.newContext({ locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", ...opts });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-12-22T15:30:00-03:00"));
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (h) => { await page.goto("http://localhost:4173/#" + h); await page.waitForTimeout(600); };
  await go("/ajustes");
  await page.locator("input[type=file]").setInputFiles(process.env.DADOS);
  await page.waitForTimeout(900);
  for (const [h, n] of [["/", "hoje"], ["/financas", "resumo"], ["/financas?aba=pagar", "pagar"], ["/financas?aba=envelopes", "env"], ["/financas?aba=relatorios", "rel"], ["/financas?aba=extrato", "extrato"]]) {
    await go(h);
    await page.screenshot({ path: `/tmp/shots/d-${n}-${dev}.png`, fullPage: true });
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    if (w[0] > w[1] + 1) errors.push(`sobra ${n} ${dev} ${w}`);
  }
  await go("/financas?aba=comprar");
  await page.getByRole("button", { name: "+ Veículo" }).click();
  await page.getByRole("button", { name: "+ Renda por mês" }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `/tmp/shots/l-veiculo-${dev}.png` });
  if (dev === "cel") await page.screenshot({ path: `/tmp/shots/l-full-${dev}.png`, fullPage: true });
  await go("/financas?aba=comprar&m=quanto");
  await page.screenshot({ path: `/tmp/shots/l-quanto-${dev}.png`, fullPage: true });
}
console.log(errors);
await browser.close();
