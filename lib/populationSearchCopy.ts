import type { Municipality } from "./types";
import { POPULATION_FRESHNESS } from "./rankings";
import { prefNameOf } from "./site";

const TARGET_PREFS = new Set(["mie", "yamaguchi", "shimane"]);

/** 検索語調査に基づく全国・対象3県だけの文言。他県・他指標へ波及させない。 */
export function populationSearchCopy({ metric, pref, top, count, shown }: {
  metric: string;
  pref?: string;
  top?: Municipality;
  count: number;
  shown: number;
}): { title: string; description: string; lead: string } | null {
  if (metric !== "population-most" || (pref !== undefined && !TARGET_PREFS.has(pref)) || !top || count <= 0) return null;
  const prefecture = pref ? prefNameOf(pref) : "全国";
  const title = pref === "yamaguchi" || pref === "shimane"
    ? `${prefecture}の人口ランキング（${pref === "yamaguchi" ? "市町" : "市町村"}別・多い順）`
    : `${prefecture}の市区町村人口ランキング（人口が多い順）`;
  const name = pref ? (top.displayName ?? top.name) : `${prefNameOf(top.pref)}${top.displayName ?? top.name}`;
  const leader = `1位は${name}（${top.population.toLocaleString("ja-JP")}人）。`;
  const coverage = pref ? `${prefecture}内の${count}${pref === "mie" || pref === "yamaguchi" ? "市町" : "市町村"}を掲載。` : `全国${count.toLocaleString("ja-JP")}市区町村を集計し、上位${shown}位を掲載。`;
  const method = `${POPULATION_FRESHNESS}の人口等基本集計に基づき、人口が多い順に比較できます。`;
  const definition = "政令指定都市は市全体を1件とし、行政区を重複計上しません。東京23特別区は各区を対象とします。";
  return { title, description: `${coverage}${leader}${method}`, lead: `${coverage}${leader}${method}${definition}` };
}

export function populationDensitySearchCopy(top: Municipality | undefined, count: number) {
  if (!top?.areaKm2 || count <= 0) return null;
  const name = `${prefNameOf(top.pref)}${top.displayName ?? top.name}`;
  const density = Math.round(top.population / top.areaKm2).toLocaleString("ja-JP");
  const coverage = `全国${count.toLocaleString("ja-JP")}市区町村を、1km²あたりの人口が多い順に比較します。`;
  const leader = `1位は${name}（約${density}人/km²）です。`;
  return {
    title: "日本の人口密度ランキング｜全国の市区町村を比較",
    description: `${leader}${coverage}国勢調査人口と国土地理院の面積を使用しています。`,
    lead: `${leader}${coverage}政令指定都市は市全体、東京23特別区は区ごとに集計しています。`,
  };
}
