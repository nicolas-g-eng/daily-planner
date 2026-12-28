import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { Sun, Target, Wallet, Repeat, Settings, Cloud, CloudOff, RefreshCw, CloudAlert, Plus } from "lucide-react";
import { Toaster } from "sonner";
import s from "./Shell.module.css";
import { usePlanner } from "../helpers/usePlanner";
import { toggleTheme } from "../lib/theme";
import { Palette } from "./Palette";
import { Who } from "./Who";

const links = [["/", "Hoje", Sun], ["/planos", "Planos", Target], ["/financas", "Finanças", Wallet], ["/habitos", "Hábitos", Repeat]] as const;

const Logo = () => (
  <svg viewBox="0 0 48 48" className={s.logo} role="img" aria-label="NK">
    <path d="M6 36V12L20 36V12M29 12V36M42 12L29 25L42 36" />
  </svg>
);

const icons = { off: CloudOff, ok: Cloud, syncing: RefreshCw, pending: RefreshCw, error: CloudAlert };

export const Shell = ({ children }: { children: React.ReactNode }) => {
  const { status } = usePlanner();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const State = icons[status.state];
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener("keydown", key);
    // atalho do ícone instalado: abre direto o lançamento rápido
    if (location.hash.includes("novo=1")) { setOpen(true); navigate("/", { replace: true }); }
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div className={s.shell}>
      <aside className={s.side}>
        <div className={s.brand}><Logo /><b>NK</b></div>
        <nav className={s.nav}>
          <button className={s.add} onClick={() => setOpen(true)} aria-label="Adicionar ou buscar"><Plus size={20} /><span>Adicionar</span><kbd><span>Ctrl K</span></kbd></button>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `${s.link} ${isActive ? s.active : ""} `}><Icon size={19} /><span>{label}</span></NavLink>
          ))}
          <NavLink to="/ajustes" className={({ isActive }) => `${s.link} ${isActive ? s.active : ""} ${s.secondary_link}`}><Settings size={19} /><span>Ajustes</span></NavLink>
        </nav>
        <div className={s.foot}>
          <NavLink to="/ajustes" className={`${s.state} ${status.state === "error" ? s.bad : ""}`}><State size={14} /> {status.message}</NavLink>
          <button className={s.theme} onClick={toggleTheme}>Alternar claro e escuro</button>
        </div>
      </aside>
      <main className={s.main}>
        <div className={s.top}>
          <NavLink to="/habitos" className={s.icon} aria-label="Hábitos"><Repeat size={19} /></NavLink>
          <NavLink to="/ajustes" className={s.icon} aria-label={`Ajustes. ${status.message}`}><Settings size={19} /></NavLink>
        </div>
        {children}
      </main>
      <Who />
      <Palette open={open} close={() => setOpen(false)} />
      <Toaster theme={document.documentElement.classList.contains("dark") ? "dark" : "light"} position="top-center" richColors />
    </div>
  );
};
