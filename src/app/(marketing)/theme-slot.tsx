"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ThemeToggle } from "@/components/theme-toggle";

/** Mounts the ThemeToggle into the [data-theme-slot] placeholder of the static landing top bar. */
export function ThemeSlot() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // The slot is part of the server-rendered markup, so it exists once the page has hydrated.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlot(document.querySelector<HTMLElement>("[data-theme-slot]"));
  }, []);
  return slot ? createPortal(<ThemeToggle />, slot) : null;
}
