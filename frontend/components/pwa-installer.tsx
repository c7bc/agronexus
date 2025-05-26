"use client";

import { useEffect } from "react";
import { registerSW } from "@/lib/pwa";

export default function PWAInstaller() {
  useEffect(() => {
    registerSW();
  }, []);

  return null;
}
