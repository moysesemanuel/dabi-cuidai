"use client";

import { Analytics } from "@vercel/analytics/next";
import { isInternalVisit } from "@/lib/analytics/internal-visit";

/** Vercel Web Analytics (sem cookies), lido pelo Dabi Hub. Visitas internas e de navegadores automatizados não contam. */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => (isInternalVisit() ? null : event)} />;
}
