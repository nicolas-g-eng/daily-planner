/* Texto de PDF, linha a linha. A biblioteca só é baixada quando usada. */
export async function pdfRows(file: Blob): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const rows: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const lines = new Map<number, { x: number; s: string }[]>();
    for (const item of content.items as any[]) {
      if (!item.str?.trim()) continue;
      const y = Math.round(item.transform[5] / 3); // tolera 1-2 pontos de desalinhamento
      const key = lines.has(y) ? y : lines.has(y - 1) ? y - 1 : lines.has(y + 1) ? y + 1 : y;
      (lines.get(key) ?? lines.set(key, []).get(key)!).push({ x: item.transform[4], s: item.str });
    }
    for (const [, parts] of [...lines].sort((a, b) => b[0] - a[0])) rows.push(parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(" "));
  }
  return rows;
}
