"use client";

import type { ReactNode } from "react";
import Link from "@/components/SiteLink";
import { track } from "@/lib/analytics";
import { useImpressionOnce } from "@/lib/useImpression";

export default function RankingScopeLink({ metric, href, target, children }: {
  metric: string;
  href: string;
  target: "prefecture" | "municipality_low";
  children: ReactNode;
}) {
  const params = { metric_key: metric, section: target, page_path: `/ranking/${metric}` };
  const ref = useImpressionOnce<HTMLAnchorElement>("ranking_scope_link_view", params);
  return (
    <Link
      ref={ref}
      href={href}
      className="rk-action rk-action-ghost"
      onClick={() => track("ranking_scope_link_click", params)}
    >
      {children}
    </Link>
  );
}
