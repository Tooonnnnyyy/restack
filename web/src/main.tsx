/**
 * [INPUT]: depends on react-dom, the router, AuthProvider, sonner Toaster, fontsource fonts and index.css
 * [OUTPUT]: mounts the PULSE app into #root
 * [POS]: entry point of web/src
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./index.css";
import { AuthProvider } from "@/data/auth";
import { TooltipProvider } from "@/components/ui/tooltip";
import { router } from "./router";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <TooltipProvider delayDuration={200}>
        <RouterProvider router={router} />
        <Toaster position="top-center" richColors closeButton />
      </TooltipProvider>
    </AuthProvider>
  </StrictMode>,
);
