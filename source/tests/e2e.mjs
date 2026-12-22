import { chromium, devices } from "playwright";
import crypto from "node:crypto";
import assert from "node:assert";
const URL_ = "http://localhost:4173/";
const wallet = process.env.WALLET;
// GitHub de mentira: repositório privado em memória
const anexos = new Map(); const files = new Map(); const blobs = new Map(); let privateRepo = true;
const sha = (s) => crypto.createHash("sha1").update(s).digest("hex");
async function github(route) {
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname.replace("/repos/x/dados", "");
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,PUT" };
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  const json = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: "application/json", body: JSON.stringify(body) });
  if (p === "") return json({ private: privateRepo });
  if (p.startsWith("/git/trees")) return files.size ? json({ tree: [...files].map(([path, c]) => ({ type: "blob", path, sha: sha(c) })) }) : json({}, 409);
  if (p.startsWith("/git/blobs/")) return route.fulfill({ status: 200, headers: cors, body: blobs.get(p.split("/").pop()) });
  if (p.startsWith("/contents/anexos/")) {
    const path = p.slice("/contents/".length);
    if (req.method() === "PUT") { anexos.set(path, req.postDataJSON().content); return json({}, 201); }
    return anexos.has(path) ? route.fulfill({ status: 200, headers: cors, body: Buffer.from(anexos.get(path), "base64") }) : json({}, 404);
  }
  if (p.startsWith("/contents/") && req.method() === "PUT") {
    const path = p.slice("/contents/".length); const b = req.postDataJSON();
    if (files.has(path) && sha(files.get(path)) !== b.sha) return json({}, 409);
    const c = Buffer.from(b.content, "base64").toString("utf8"); files.set(path, c); blobs.set(sha(c), c); return json({}, 201);
  }
  return json({}, 404);
}
const browser = await chromium.launch();
const errors = [];
async function open(opts) {
  const ctx = await browser.newContext({ locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", ...opts });
  await ctx.route("https://api.github.com/**", github);
  await ctx.route("https://api.frankfurter.dev/**", (r) => r.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: JSON.stringify({ rate: 5.2 }) }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL_);
  return page;
}
const go = async (page, hash) => { await page.goto(URL_ + "#" + hash); await page.waitForTimeout(350); };
const quick = async (page, what, pick) => { await page.getByRole("button", { name: "Adicionar ou buscar" }).click(); const box = page.getByRole("textbox", { name: "Adicionar ou buscar" }); await box.fill(what); if (pick) await page.getByRole("dialog").getByRole("button", { name: pick }).click(); else await box.press("Enter"); await page.waitForTimeout(300); };
const text = async (page) => (await page.locator("main").innerText()).replace(/\u00a0/g, " ");

const a = await open({ viewport: { width: 1366, height: 850 } });
await go(a, "/ajustes");
if (wallet) {
  await a.locator('input[type=file]').setInputFiles(wallet);
  await a.waitForTimeout(600);
  await go(a, "/financas");
  const t = await text(a);
  assert(t.includes("-R$ 293,85"), "saldo total: " + t.slice(0, 900));
}
// planos: criar, remanejar, não cumprir, histórico, sem apagar
await go(a, "/");
await quick(a, "Tarefa de teste", /Nova tarefa/);
await a.getByRole("button", { name: "Remanejar" }).click();
await a.getByLabel("Nova data").fill("2027-02-10");
await a.getByRole("button", { name: "Salvar" }).click();
await go(a, "/planos");
for (let i = 0; i < 2; i++) await a.getByLabel("Próximo período").click();
await go(a, "/planos"); await a.getByRole("button", { name: "10 anos" }).click();
await a.getByRole("button", { name: "Marcar como não cumprido" }).first().click();
await a.getByRole("button", { name: "Ver histórico" }).first().click();
let t = await text(a);
assert(/Não cumprido/.test(t) && /Remanejado de/.test(t), "histórico: " + t);
assert.equal(await a.getByRole("button", { name: /apagar|excluir/i }).count(), 0);
await a.screenshot({ path: "/tmp/shots/planos-pc.png" });
// lançamento rápido
if (wallet) { await quick(a, "42,90 mercado itau"); await go(a, "/financas"); assert((await text(a)).includes("-R$ 336,75"), "saldo após gasto: " + (await text(a)).slice(0, 900)); }
// mapa
await go(a, "/mapas");
await a.getByRole("button", { name: "Novo mapa" }).click();
await a.getByLabel("Nome do mapa").fill("Minha vida");
await a.getByLabel("Começar com").selectOption("vida");
await a.getByRole("button", { name: "Salvar" }).click();
await a.waitForTimeout(500);
await a.getByRole("button", { name: "+ Ramo" }).first().click();
await a.getByLabel("Texto do nó").fill("Ramo novo de teste");
await a.waitForTimeout(1300);
await a.screenshot({ path: "/tmp/shots/mapa-pc.png" });
await a.reload(); await a.waitForTimeout(800);
assert((await a.locator("main svg").first().innerHTML()).length > 100 && (await a.locator("main").innerHTML()).includes("Ramo novo"), "mapa persiste");
// sincronização
await go(a, "/ajustes");
privateRepo = false;
await a.getByLabel("Repositório privado dos dados").fill("x/dados");
await a.getByLabel("Sua chave do GitHub").fill("teste");
await a.getByRole("button", { name: "Conectar" }).click(); await a.waitForTimeout(600);
assert.equal(files.size, 0, "não grava em repositório público");
privateRepo = true;
await a.getByRole("button", { name: "Conectar" }).click(); await a.waitForTimeout(1500);
assert(files.size > 0 && (await text(a)).includes("Sincronizado"), "sync: " + (await text(a)));
const phone = await open(devices["Pixel 7"]);
await go(phone, "/ajustes");
await phone.getByLabel("Repositório privado dos dados").fill("x/dados");
await phone.getByLabel("Sua chave do GitHub").fill("teste");
await phone.getByRole("button", { name: "Conectar" }).click(); await phone.waitForTimeout(2000);
await go(phone, "/planos"); await phone.getByRole("button", { name: "10 anos" }).click();
assert((await text(phone)).includes("Tarefa de teste"), "celular recebe o plano");
await go(phone, "/");
await quick(phone, "Criada no celular", /Nova tarefa/); await phone.waitForTimeout(6000);
await go(a, "/ajustes"); await a.getByRole("button", { name: "Sincronizar agora" }).click(); await a.waitForTimeout(1200);
await go(a, "/"); assert((await text(a)).includes("Criada no celular"), "computador recebe");
// outra moeda: conta em dólar, transferência e total em reais
const saldo = async () => { await go(a, "/financas"); const m = (await text(a)).match(/já sem o cartão\s*(-?R\$ [\d.,]+)/i); return Number(m[1].replace(/[^\d,-]/g, "").replace(",", ".")); };
const antes = await saldo();
await go(a, "/financas?aba=mais");
await a.getByRole("button", { name: "Nova conta", exact: true }).click();
await a.getByLabel("Nome", { exact: true }).fill("Dólar");
await a.getByLabel("Moeda").selectOption("USD");
await a.getByLabel("Saldo inicial").fill("100");
await a.getByRole("button", { name: "Salvar" }).click(); await a.waitForTimeout(500);
assert((await text(a)).includes("US$ 100,00"), "saldo em dólar");
const depois = await saldo();
assert(Math.abs(depois - antes - 520) < 0.01, "100 USD = 520: " + antes + " -> " + depois);
await go(a, "/financas?aba=extrato");
await a.getByRole("button", { name: "Transferir" }).click();
const de = a.getByRole("dialog").locator("select").nth(0), para = a.getByRole("dialog").locator("select").nth(1);
await de.selectOption({ label: "Itaú" }); await para.selectOption({ label: "Dólar (USD)" });
await a.getByLabel("Valor que saiu").fill("52");
await a.getByRole("button", { name: "Salvar" }).click(); await a.waitForTimeout(300);
assert(await a.getByRole("dialog").count() === 1, "exige valor que chegou");
await a.getByLabel("Valor que chegou").fill("10");
await a.getByRole("button", { name: "Salvar" }).click(); await a.waitForTimeout(400);
await go(a, "/financas?aba=mais"); assert((await text(a)).includes("US$ 110,00"), "transferência entre moedas");
// comprovante: anexa no computador, abre no celular
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAE0lEQVR4nGP4z8DwnwGM/zMwAAAf7gP9NRsAMwAAAABJRU5ErkJggg==", "base64");
await a.getByRole("button", { name: "Novo lançamento" }).click();
await a.getByRole("dialog").waitFor();
await a.getByLabel("Valor").fill("7,77");
await a.getByLabel("Observação").fill("com cupom");
await a.getByRole("dialog").locator('input[type=file]').setInputFiles({ name: "cupom.png", mimeType: "image/png", buffer: png });
await a.getByText("cupom.png").waitFor({ timeout: 3000 });
await a.getByRole("button", { name: "Salvar" }).click(); await a.waitForTimeout(6500);
assert.equal(anexos.size, 1, "anexo enviado ao cofre");
await go(phone, "/ajustes"); await phone.getByRole("button", { name: "Sincronizar agora" }).click(); await phone.waitForTimeout(1500);
await go(phone, "/financas?aba=extrato");
await phone.getByRole("button", { name: /Ver anexo cupom/ }).click();
await phone.getByRole("img", { name: "cupom.png" }).waitFor({ timeout: 5000 });
assert(await phone.getByRole("img", { name: "cupom.png" }).evaluate((i) => i.complete && i.naturalWidth === 2), "imagem abre no celular");
await phone.screenshot({ path: "/tmp/shots/anexo-cel.png" });
await phone.getByRole("button", { name: "Fechar" }).click();
await go(a, "/financas?aba=mais");
await a.screenshot({ path: "/tmp/shots/contas-pc.png", fullPage: true });
// extrato OFX: confere sem duplicar e dá para desfazer
if (wallet) {
  await go(a, "/financas?aba=importar");
  const ofx = `OFXHEADER:100\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><DTPOSTED>20261221<TRNAMT>-73.00<FITID>A1<MEMO>PIX RESTAURANTE VIDA NATURAL</STMTTRN>
<STMTTRN><DTPOSTED>20261222<TRNAMT>-31.50<FITID>A2<MEMO>PADARIA NOVA</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
  const send = async () => { await a.locator('main input[type=file]').setInputFiles({ name: "itau.ofx", mimeType: "application/x-ofx", buffer: Buffer.from(ofx) }); await a.waitForTimeout(500); };
  await a.locator("main select").first().selectOption({ label: "Itaú" });
  await send();
  let x = await text(a); assert(x.includes("1 novos, 1 já lançados"), "conciliação: " + x.slice(0, 600));
  await a.screenshot({ path: "/tmp/shots/importar-pc.png" });
  await a.getByRole("button", { name: /Guardar 2/ }).click(); await a.waitForTimeout(500);
  await send();
  x = await text(a); assert(x.includes("2 já importados"), "não duplica: " + x.slice(0, 600));
  await a.getByRole("button", { name: "Cancelar" }).click();
}
await go(a, "/financas?aba=comprar"); await a.screenshot({ path: "/tmp/shots/quanto-pc.png", fullPage: true });
await go(a, "/financas?aba=comprar"); await a.getByRole("button", { name: "+ Imóvel" }).click(); await a.getByRole("button", { name: "+ Renda por mês" }).click(); await a.waitForTimeout(400); assert((await text(a)).includes("Juros no contrato todo"), "imóvel"); await a.screenshot({ path: "/tmp/shots/lab-pc.png" }); await a.setViewportSize({ width: 390, height: 844 }); await a.waitForTimeout(400); await a.screenshot({ path: "/tmp/shots/lab-cel.png", fullPage: true }); assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sobra no simulador"); await a.setViewportSize({ width: 1280, height: 800 }); await a.getByRole("button", { name: "Limpar" }).click();
await go(a, "/financas?aba=comprar");
await a.getByRole("button", { name: "+ Compra à vista" }).click();
await a.getByRole("textbox", { name: "Preço", exact: true }).fill("99999");
await a.waitForTimeout(300);
assert((await text(a)).includes("Não dá"), "simulador");
await a.getByRole("textbox", { name: "Preço", exact: true }).fill("350");
await a.getByRole("textbox", { name: "Nome do cenário" }).fill("Fone");
await a.getByRole("button", { name: "Guardar", exact: true }).click();
await a.getByRole("button", { name: "Limpar" }).click();
await a.getByRole("button", { name: "Abrir" }).click();
assert.equal(await a.getByRole("textbox", { name: "Preço", exact: true }).inputValue(), "350", "cenário salvo");
await a.screenshot({ path: "/tmp/shots/comprar-pc.png", fullPage: true });
const overflow = [];
for (const [route, name] of [["/", "hoje"], ["/planos", "planos"], ["/mapas", "mapas"], ["/financas", "financas"], ["/financas?aba=pagar", "pagar"], ["/financas?aba=extrato", "extrato"], ["/financas?aba=envelopes", "envelopes"], ["/financas?aba=comprar", "comprar"], ["/financas?aba=relatorios", "relatorios"], ["/financas?aba=importar", "imp"], ["/habitos", "habitos"], ["/ajustes", "ajustes"]]) {
  for (const [page, dev] of [[phone, "cel"], [a, "pc"]]) {
    await go(page, route); await page.waitForTimeout(900);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    if (w[0] > w[1] + 1) overflow.push(`${name}-${dev} ${w}`);
    await page.screenshot({ path: `/tmp/shots/${name}-${dev}.png` });
  }
}
console.log("arquivos no cofre:", [...files.keys()]);
console.log("sobra lateral:", overflow, "erros:", errors.filter((e) => !/409|status of/.test(e)));
await browser.close();
console.log("OK");
