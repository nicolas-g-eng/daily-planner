/* Lê extratos: OFX (o mais preciso), CSV e PDF com texto. */
import { money, parseStatement } from "./csv";

export type Line = { date: string; amount: number; note: string; fitid?: string };
export type Statement = { lines: Line[]; balance: number | null; balanceDate: string | null; bankId: string; kind: "ofx" | "csv" | "pdf" };

const ofxDate = (t: string) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, "i"))?.[1].trim() ?? "";
const entities = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

export function ofx(text: string): Statement {
  const lines = text.split(/<STMTTRN>/i).slice(1).flatMap((part) => {
    const b = part.split(/<\/STMTTRN>/i)[0];
    const amount = money(tag(b, "TRNAMT"));
    const when = tag(b, "DTPOSTED");
    const note = entities([tag(b, "MEMO"), tag(b, "NAME")].filter(Boolean).join(" · "));
    return /^\d{8}/.test(when) && amount ? [{ date: ofxDate(when), amount, note, fitid: tag(b, "FITID") || undefined }] : [];
  });
  const ledger = text.split(/<LEDGERBAL>/i)[1] ?? "";
  const bal = tag(ledger, "BALAMT");
  return { lines, balance: bal ? (Number.isNaN(money(bal)) ? null : money(bal)) : null, balanceDate: /^\d{8}/.test(tag(ledger, "DTASOF")) ? ofxDate(tag(ledger, "DTASOF")) : null, bankId: [tag(text, "BANKID"), tag(text, "ACCTID")].filter(Boolean).join("-"), kind: "ofx" };
}

const amountRe = /(?:(?<=\s)|^)([-−+]\s?)?(?:R\$\s?)?(\d{1,3}(?:\.\d{3})*,\d{2})(\s?[-DC](?![\w]))?/g;

/** linhas de texto de um PDF: data no começo, valor depois; linhas de saldo não são lançamentos */
export function fromText(rows: string[]): Statement {
  const year = rows.join(" ").match(/\b\d{2}\/\d{2}\/(\d{4})\b/)?.[1] ?? String(new Date().getFullYear());
  const out: Line[] = [];
  let balance: number | null = null, balanceDate: string | null = null;
  for (const raw of rows) {
    const row = raw.replace(/\s+/g, " ").trim();
    const d = row.match(/^(\d{2})\/(\d{2})(?:\/(\d{4}|\d{2}))?\b/);
    if (!d || Number(d[2]) > 12 || Number(d[1]) > 31) continue;
    const date = `${d[3] ? (d[3].length === 2 ? "20" + d[3] : d[3]) : year}-${d[2]}-${d[1]}`;
    const rest = row.slice(d[0].length).trim();
    const found = [...rest.matchAll(amountRe)];
    if (!found.length) continue;
    const [whole, sign, digits, suffix] = found[0];
    const negative = /[-−]/.test(sign ?? "") || /[-D]/.test(suffix ?? "");
    const amount = money(digits) * (negative ? -1 : 1);
    const note = rest.slice(0, found[0].index).trim() || rest.replace(whole, "").trim();
    if (/\bsaldo\b|\bsdo\b/i.test(note)) { if (!balanceDate || date >= balanceDate) { balance = amount; balanceDate = date; } continue; }
    if (amount) out.push({ date, amount, note });
  }
  return { lines: out, balance, balanceDate, bankId: "", kind: "pdf" };
}

export function read(name: string, text: string): Statement {
  if (/<OFX>|<STMTTRN>/i.test(text)) return ofx(text);
  return { lines: parseStatement(text), balance: null, balanceDate: null, bankId: "", kind: "csv" };
}

/** dados de um comprovante em PDF, para preencher o lançamento */
export function receipt(rows: string[]) {
  const text = rows.join("\n");
  const value = text.match(/valor[^\n\d]{0,30}\n?\s*(?:R\$\s?)?(\d{1,3}(?:\.\d{3})*,\d{2})/i)?.[1] ?? text.match(/R\$\s?(\d{1,3}(?:\.\d{3})*,\d{2})/)?.[1];
  const d = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  const who = text.match(/(?:favorecido|recebedor|destinat[aá]rio|quem recebeu|para|benefici[aá]rio)\s*:?\s*\n?\s*(?:nome\s*:?\s*)?([^\n]{3,60})/i)?.[1]?.trim();
  return { amount: value ? money(value) : null, date: d ? `${d[3]}-${d[2]}-${d[1]}` : null, payee: who ?? "" };
}
