import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    if ("code" in err && err.code === "42501") {
      return "Permission denied. Check your account and organization. If the problem continues, contact the administrator.";
    }
    if ("message" in err && typeof err.message === "string" && err.message) {
      return err.message;
    }
  }
  return fallback;
}
