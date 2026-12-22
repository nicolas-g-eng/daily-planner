/* Comprovantes: foto ou PDF. Ficam no aparelho e, se houver sincronização, no cofre privado. */
import { get, set, keys } from "idb-keyval";
import type { planner } from "../helpers/planner";

export const accept = "image/jpeg,image/png,image/webp,image/heic,image/gif,application/pdf";
const safeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
export const safeId = (id: string) => /^[\w-]{1,80}$/.test(id);

/** foto de celular vem enorme: reduz para 1800px, o bastante para ler um cupom */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const image = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * k);
  canvas.height = Math.round(image.height * k);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("imagem"))), "image/jpeg", 0.82));
}

export const toBase64 = (blob: Blob) => new Promise<string>((ok, no) => {
  const reader = new FileReader();
  reader.onload = () => ok(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => no(reader.error);
  reader.readAsDataURL(blob);
});
export const fromBase64 = (text: string, type: string) => new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type });

export async function keep(file: File): Promise<planner.Attachment> {
  let blob: Blob;
  try { blob = await shrink(file); } catch { throw new Error("Não consegui ler essa imagem. Tente uma foto em JPG ou PNG."); }
  if (!safeTypes.includes(blob.type)) throw new Error("Só dá para anexar foto ou PDF.");
  if (blob.size > 10_000_000) throw new Error("Arquivo grande demais (máximo 10 MB).");
  const id = crypto.randomUUID();
  await set(`file:${id}`, blob);
  return { id, name: file.name || "comprovante", type: blob.type, size: blob.size };
}
export const local = (id: string) => get<Blob>(`file:${id}`);
export const cache = (id: string, blob: Blob) => set(`file:${id}`, blob);
export const localIds = async () => (await keys()).flatMap((k) => (typeof k === "string" && k.startsWith("file:") ? [k.slice(5)] : []));
export const asType = (blob: Blob, type: string) => new Blob([blob], { type: safeTypes.includes(type) ? type : "application/octet-stream" });
