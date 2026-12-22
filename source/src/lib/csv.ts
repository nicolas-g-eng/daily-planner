/* Extrato de banco em CSV: acha as colunas pelo cabeçalho. */
export function cells(line: string, sep: string) {
  const out = [""];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i++; } else quoted = !quoted; }
    else if (c === sep && !quoted) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((v) => v.trim());
}

export function money(text: string) {
  let t = text.replace(/[R$\s]/g, "").replace("−", "-");
  const negative = /^\(.*\)$/.test(t) || t.includes("-");
  t = t.replace(/[()+-]/g, "");
  const comma = t.lastIndexOf(","), dot = t.lastIndexOf(".");
  if (comma > dot) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  return !t || Number.isNaN(Number(t)) ? NaN : negative ? -Number(t) : Number(t);
}

const date = (t: string) => {
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  return m ? `${m[3].length === 2 ? "20" : ""}${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
};
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function parseStatement(text: string) {
  const lines = text.replace(/^\ufeff/, "").split(/\r?\n/).filter((l) => l.trim());
  for (let h = 0; h < Math.min(lines.length, 15); h++) {
    const sep = [";", "\t", ","].find((s) => lines[h].includes(s));
    if (!sep) continue;
    const head = cells(lines[h], sep).map(plain);
    const d = head.findIndex((c) => c.startsWith("data") || c === "date");
    const v = head.findIndex((c) => c.startsWith("valor") || c === "amount" || c.startsWith("quantia"));
    if (d < 0 || v < 0) continue;
    const texts = head.flatMap((c, i) => (/descri|historico|lancamento|memo|title|identificador de|observ/.test(c) && i !== d && i !== v ? [i] : []));
    return lines.slice(h + 1).flatMap((line) => {
      const row = cells(line, sep);
      const when = date(row[d] ?? "");
      const amount = money(row[v] ?? "");
      return when && amount ? [{ date: when, amount, note: texts.map((i) => row[i]).filter(Boolean).join(" · ") }] : [];
    });
  }
  return [];
}
