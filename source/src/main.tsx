import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Route, Routes, Navigate } from "react-router";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/geist";
import "./base.css";
import "./lib/install";
import "./lib/config";
import { Shell } from "./components/Shell";
import Today from "./pages/_index";
import Plans from "./pages/planos";
import Dates from "./pages/calendario";
import { lazy, Suspense } from "react";
import Habits from "./pages/habitos";
import Settings from "./pages/ajustes";
import { start } from "./lib/store";

import Goals from "./pages/metas";
const Finance = lazy(() => import("./pages/financas"));

registerSW({ immediate: true });
void start();
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <Shell>
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/planos" element={<Plans />} />
        <Route path="/calendario" element={<Dates />} />
        <Route path="/financas" element={<Finance />} />
        <Route path="/metas" element={<Goals />} />
        <Route path="/habitos" element={<Habits />} />
        <Route path="/ajustes" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </Shell>
  </HashRouter>,
);
