"use client";

import { useEffect } from "react";

// L'evento load dell'iframe può precedere l'idratazione di React in sviluppo.
export function StudioReady() {
  useEffect(() => {
    if (window.parent === window) return;
    document.documentElement.dataset.studioReady = "true";
    window.parent.postMessage("studio:mounted", window.location.origin);
  }, []);
  return null;
}
