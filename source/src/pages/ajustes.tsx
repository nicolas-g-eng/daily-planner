import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, setMe, personName } from "../helpers/people";
import { backup, connect, disconnect, fromFile, importOps, restoreFiles, sync } from "../lib/store";
import { toggleTheme } from "../lib/theme";
import { installer } from "../lib/install";
import { planner } from "../helpers/planner";
import s from "../components/Shell.module.css";
import c from "./ajustes.module.css";

export default function Settings() {
  const { status, remote, data } = usePlanner();
  const { me } = useMe();
  const [repo, setRepo] = useState("nicolas-g-eng/daily-planner-dados");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(installer.ready());
  useEffect(() => installer.watch(() => setCanInstall(installer.ready())), []);
  const installed = matchMedia("(display-mode: standalone)").matches;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await connect({ repo: repo.trim(), token: token.trim() }); setToken(""); toast.success("Conectado."); }
    catch (err) { toast.error((err as Error).message); }
    finally { setBusy(false); }
  };
  const download = async () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([await backup()], { type: "application/json" }));
    a.download = `daily-planner-backup-${planner.today()}.json`;
    a.click();
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const added = await importOps(fromFile(json));
      await restoreFiles(json);
      toast.success(added ? "Importado." : "Tudo desse arquivo já estava aqui.");
    } catch (e) {
      toast.error(e instanceof SyntaxError ? "Este arquivo não é um backup nem um arquivo do Wallet." : "Não foi possível importar.");
    }
  };

  return (
    <>
      <title>Ajustes | NK</title>
      <header className={s.head}><h1 className={s.title}>Ajustes</h1></header>
      <div className={s.grid}>
        <section className={s.card}>
          <h2>Quem usa este aparelho</h2>
          <div className={s.tools}>{(["a", "b"] as const).map((p) => <button key={p} aria-pressed={me === p} className={`${s.btn} ${me === p ? s.on : ""}`} onClick={() => setMe(p)}>{personName(data, p)}</button>)}</div>
        </section>
        <section className={s.card}>
          <h2>Sincronizar aparelhos</h2>
          <p className={s.muted}>Seus dados ficam num repositório privado do seu GitHub. É por ele que o celular, o computador e o Claude enxergam as mesmas informações.</p>
          <p><b className={status.state === "error" ? s.bad : status.state === "ok" ? s.good : ""}>{status.state === "error" ? "⚠ " : status.state === "ok" ? "✓ " : ""}{status.message}</b>{status.at && <span className={s.muted}> · {new Date(status.at).toLocaleTimeString("pt-BR", { timeStyle: "short" })}</span>}</p>
          {remote ? (
            <div className={s.tools}>
              <span className={c.repo}>{remote.repo}</span>
              <button className={s.btn} onClick={() => void sync()}>Sincronizar agora</button>
              <button className={s.btn} onClick={() => void disconnect()}>Desconectar este aparelho</button>
            </div>
          ) : (
            <form onSubmit={submit} className={c.form}>
              <label className={c.label}>Repositório privado dos dados<input className={s.field} value={repo} onChange={(e) => setRepo(e.target.value)} required autoCapitalize="off" spellCheck={false} /></label>
              <label className={c.label}>Sua chave do GitHub<input className={s.field} type="password" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" /></label>
              <button className={`${s.btn} ${s.main_btn}`} disabled={busy}>{busy ? "Conectando..." : "Conectar"}</button>
              <ol className={c.steps}>
                <li>Abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">criar chave no GitHub</a>.</li>
                <li>Em "Repository access", escolha só o repositório dos dados.</li>
                <li>Em "Permissions", deixe "Contents" como "Read and write".</li>
                <li>Gere, copie e cole aqui. A chave fica só neste aparelho.</li>
              </ol>
            </form>
          )}
        </section>
        <section className={s.card}>
          <h2>Instalar como aplicativo</h2>
          {installed ? <p className={s.good}>✓ Você já está usando o aplicativo instalado.</p> : canInstall ? (
            <button className={`${s.btn} ${s.main_btn}`} onClick={() => void installer.run()}>Instalar neste aparelho</button>
          ) : (
            <ul className={c.steps}>
              <li>Android (Chrome): menu ⋮ e "Instalar app".</li>
              <li>iPhone (Safari): botão Compartilhar e "Adicionar à Tela de Início".</li>
              <li>Computador (Chrome ou Edge): ícone de instalar na barra de endereço.</li>
            </ul>
          )}
          <h2 className={c.gap}>Aparência</h2>
          <button className={s.btn} onClick={toggleTheme}>Alternar claro e escuro</button>
        </section>
        <section className={s.card}>
          <h2>Cópia de segurança</h2>
          <p className={s.muted}>Baixe tudo num arquivo, ou importe um backup ou o arquivo do Wallet. O que já existe é mantido.</p>
          <div className={s.tools}>
            <button className={s.btn} onClick={() => void download()}>Baixar backup</button>
            <label className={s.btn}>Importar arquivo<input type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
        </section>
      </div>
    </>
  );
}
