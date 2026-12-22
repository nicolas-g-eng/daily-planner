/* Sincronização: um repositório PRIVADO do GitHub é o cofre dos dados.
   Cada aparelho escreve só nos próprios arquivos (ops/<aparelho>/<mês>.jsonl),
   então dois aparelhos nunca brigam pelo mesmo arquivo. */
import { valid, type Op } from "./model";

export type Remote = { repo: string; token: string };

export class SyncError extends Error {}

async function api(r: Remote, path: string, init: RequestInit = {}, raw = false) {
  const res = await fetch(`https://api.github.com/repos/${r.repo}${path}`, {
    ...init,
    cache: "no-store",
    headers: { Authorization: `Bearer ${r.token}`, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" },
  });
  if (res.status === 401) throw new SyncError("A chave do GitHub não foi aceita. Gere outra e conecte de novo.");
  if (res.status === 403) throw new SyncError("O GitHub recusou. Confira se a chave tem permissão de leitura e escrita em Contents.");
  return res;
}

export async function check(r: Remote) {
  const res = await api(r, "");
  if (res.status === 404) throw new SyncError("Repositório não encontrado, ou a chave não tem acesso a ele.");
  if (!res.ok) throw new SyncError(`GitHub respondeu ${res.status}.`);
  const info = await res.json();
  // trava de segurança: dados pessoais nunca vão para um repositório aberto
  if (!info.private) throw new SyncError("Esse repositório é público. Use um repositório privado para os seus dados.");
}

const encode = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

export const parseLines = (text: string): Op[] =>
  text.split("\n").flatMap((line) => {
    if (!line.trim()) return [];
    try { const o = JSON.parse(line); return valid(o) ? [o] : []; } catch { return []; }
  });

/** lista os arquivos de operações: caminho -> sha */
export async function list(r: Remote): Promise<Map<string, string>> {
  const res = await api(r, "/git/trees/HEAD?recursive=1");
  if (res.status === 409 || res.status === 404) return new Map(); // repositório ainda vazio
  if (!res.ok) throw new SyncError(`GitHub respondeu ${res.status}.`);
  const body = await res.json();
  return new Map(body.tree.filter((f: any) => f.type === "blob" && /^ops\/.+\.jsonl$/.test(f.path)).map((f: any) => [f.path, f.sha]));
}

export async function read(r: Remote, sha: string) {
  const res = await api(r, `/git/blobs/${sha}`, {}, true);
  if (!res.ok) throw new SyncError(`GitHub respondeu ${res.status}.`);
  return parseLines(await res.text());
}

/** grava um arquivo; devolve false se ele mudou no meio do caminho */
export async function write(r: Remote, path: string, ops: Op[], sha: string | undefined) {
  const res = await api(r, `/contents/${path}`, {
    method: "PUT",
    body: JSON.stringify({ message: `dados: ${path}`, content: encode(ops.map((o) => JSON.stringify(o)).join("\n") + "\n"), sha }),
  });
  if (res.status === 409 || res.status === 422) return false;
  if (!res.ok) throw new SyncError(`GitHub respondeu ${res.status} ao gravar.`);
  return true;
}

/** comprovantes: cada um é um arquivo que nunca muda */
export async function putFile(r: Remote, id: string, base64: string) {
  const res = await api(r, `/contents/anexos/${id}`, { method: "PUT", body: JSON.stringify({ message: `anexo: ${id}`, content: base64 }) });
  if (res.status === 409) return false;
  if (!res.ok && res.status !== 422) throw new SyncError(`GitHub respondeu ${res.status} ao enviar o anexo.`); // 422: já estava lá
  return true;
}
export async function getFile(r: Remote, id: string) {
  const res = await api(r, `/contents/anexos/${id}`, {}, true);
  if (res.status === 404) throw new SyncError("Este anexo ainda não chegou do outro aparelho.");
  if (!res.ok) throw new SyncError(`GitHub respondeu ${res.status}.`);
  return res.blob();
}
