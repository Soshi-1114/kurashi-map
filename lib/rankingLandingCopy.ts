import { formatAsOfJa } from "./format";
import { getPrefRankingBySlug, getPrefRankingRows } from "./prefRankings";
import { medianOf, POPULATION_ASOF, POPULATION_FRESHNESS, type RankingDef } from "./rankings";
import { prefNameOf } from "./site";
import type { Municipality } from "./types";

const populationScopePrefs = new Set(["osaka", "okayama"]);
const populationTotalPrefs = new Set(["chiba", "hyogo", "saitama"]);
const rentPrefs = new Set(["ibaraki", "miyagi", "ehime"]);
const fiscalPrefs = new Set(["kanagawa", "saitama", "hyogo"]);

export function targetedPrefRankingCopy(def: RankingDef, pref: string, ranked: Municipality[]) {
  const top = ranked[0];
  if (!top) return null;
  const name = prefNameOf(pref);
  const topName = top.displayName ?? top.name;
  if (def.slug === "population-most" && populationScopePrefs.has(pref)) {
    const leaders = ranked.slice(0, 3).map((m) => m.displayName ?? m.name).join("、");
    const title = `${name}の市町村別人口ランキング｜全${ranked.length}市町村`;
    const lead = `${name}の全${ranked.length}市町村を、${POPULATION_FRESHNESS}の確定人口で比較します。上位は${leaders}です。政令指定都市の行政区は市全体に含めています。`;
    return { title, lead, description: lead };
  }
  if (def.slug === "rent-cheap" && rentPrefs.has(pref)) {
    const title = `${name}の市町村別 平均家賃ランキング（安い順）`;
    const lead = `${name}のデータがある${ranked.length}市町村を、民営借家の平均家賃で比べます。最も低いのは${topName}（${def.display(top)}）です。住宅・土地統計調査で入居世帯が支払う家賃を集計しています。`;
    return { title, lead, description: lead };
  }
  if (def.slug === "fiscal-strong" && fiscalPrefs.has(pref)) {
    const title = `${name}の市町村別 財政力指数ランキング`;
    const lead = `${name}の${ranked.length}市町村を財政力指数で比較します。1位は${topName}（${def.display(top)}）です。財政力指数は、標準的な行政サービスに必要な財源を自治体の収入でどの程度まかなえるかを示します。`;
    return { title, lead, description: lead };
  }
  return null;
}

/** 都道府県別の順位表と同じ定義・データから冒頭の回答を作る。 */
export async function prefRankingAnswer(metric: string, pref: string, top: Municipality) {
  const population = metric === "population-most" && populationTotalPrefs.has(pref);
  const aging = metric === "aging-high" && pref === "tokyo";
  if (!population && !aging) return null;

  const def = getPrefRankingBySlug(metric);
  if (!def) return null;
  const row = (await getPrefRankingRows(def)).find((r) => r.prefSlug === pref);
  if (!row || row.covered !== row.total) return null;

  const href = `/ranking/${metric}/prefecture`;
  const value = def.display(row.value);
  if (population) {
    return {
      text: `${row.prefName}全体の人口は${value}です（${POPULATION_ASOF}年10月1日、国勢調査確定値）。市町村別では${top.displayName ?? top.name}が最多で、${top.population.toLocaleString("ja-JP")}人です。`,
      href,
      label: "都道府県別の人口順位を見る",
    };
  }

  const asOf = top.ageStats?.asOf;
  if (!asOf) return null;
  return {
    text: `${row.prefName}全体の高齢化率は${value}です（${formatAsOfJa(asOf)}時点の住民基本台帳）。下の表では${row.total}市区町村を比較できます。`,
    href,
    label: "全都道府県の高齢化率を見る",
  };
}

/** 全国の実績分布と検索で調べられる範囲を、順位表の前に伝える。 */
export function nationalRentRankingLead(def: RankingDef, ranked: Municipality[], shown: number) {
  const top = ranked[0];
  if (def.slug !== "rent-cheap" || !top) return null;
  const region = `${prefNameOf(top.pref)}${top.displayName ?? top.name}`;
  const rentMedian = def.display(medianOf(ranked));
  return `全国${ranked.length.toLocaleString("ja-JP")}自治体の民営借家の平均家賃を比較できます。順位表で中央にあたる自治体の平均家賃は${rentMedian}、最も低いのは${region}（${def.display(top)}）です。上位${shown}件を掲載し、市区町村名で全対象を検索できます。`;
}
