/* Marcar como feito pede a foto: a câmera abre direto, a pessoa confere e envia. */
import React, { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./Dialog";
import { attach, openAttachment } from "../lib/store";
import { shrink } from "../lib/image";
import { fromBase64 } from "../lib/files";
import type { planner } from "../helpers/planner";
import s from "./Shell.module.css";
import p from "./Proof.module.css";

/** `open()` precisa ser chamado dentro do toque, senão o celular não deixa abrir a câmera */
export function useProof(title: string, send: (photo: planner.Attachment) => void) {
  const input = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState("");
  const [busy, setBusy] = useState(false);
  const open = () => input.current?.click();
  const pick = (file?: File) => {
    if (!file) return;
    shrink(file, 1280).then(setShot).catch(() => toast.error("Não consegui ler a foto. Tira outra."));
  };
  const confirm = async () => {
    setBusy(true);
    try {
      const photo = await attach(new File([fromBase64(shot.split(",")[1], "image/jpeg")], "feito.jpg", { type: "image/jpeg" }));
      setShot("");
      send(photo);
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  const element = (
    <>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden data-proof onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <Dialog open={!!shot} onOpenChange={(o) => !o && setShot("")}>
        <DialogContent>
          <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
          <img className={p.shot} src={shot} alt="Foto do que foi feito" />
          <div className={p.actions}>
            <button type="button" className={s.btn} onClick={open}><Camera size={15} /> Tirar outra</button>
            <button type="button" className={`${s.btn} ${s.main_btn}`} disabled={busy} onClick={() => void confirm()}>Enviar</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
  return { open, element };
}

/** miniatura da foto enviada; toca para ver grande */
export function ProofThumb({ photo, label }: { photo: planner.Attachment; label: string }) {
  const [url, setUrl] = useState("");
  const [big, setBig] = useState(false);
  useEffect(() => {
    let made = "", gone = false;
    openAttachment(photo).then((blob) => { if (!gone) setUrl(made = URL.createObjectURL(blob)); }).catch(() => {});
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [photo.id]);
  return (
    <>
      <button type="button" className={p.thumb} aria-label={`Ver foto: ${label}`} onClick={() => (url ? setBig(true) : toast.error("A foto ainda não chegou neste aparelho."))}>{url ? <img src={url} alt="" /> : <Camera size={16} />}</button>
      <Dialog open={big} onOpenChange={setBig}>
        <DialogContent>
          <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
          <img className={p.shot} src={url} alt={label} />
        </DialogContent>
      </Dialog>
    </>
  );
}
