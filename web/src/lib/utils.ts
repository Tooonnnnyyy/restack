/**
 * [INPUT]: depends on clsx and tailwind-merge
 * [OUTPUT]: provides cn(), the class-name joiner every component uses
 * [POS]: lowest utility of web/src/lib; no app logic lives here
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
