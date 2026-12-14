import { describe, expect, it } from "vitest";
import { listMunicipalities } from "@/lib/metrics";
import { getPrefRankingBySlug, getPrefRankingRows } from "@/lib/prefRankings";
import { nationalRentRankingLead, prefRankingAnswer, targetedPrefRankingCopy } from "@/lib/rankingLandingCopy";
import { getRankingBySlug, rankBy } from "@/lib/rankings";
import { muni } from "../_fixtures";

describe("GSCの検索意図に対応したランキングの案内", () => {
  it("県人口は都道府県別の順位で使う合計と同じ値を表示する", async () => {
    const def = getPrefRankingBySlug("population-most")!;
    const rows = await getPrefRankingRows(def);
    const prefecture = rows.find((row) => row.prefSlug === "chiba")!;
    const top = muni({ pref: "chiba", name: "千葉市", population: 994846 });
    const answer = await prefRankingAnswer(def.slug, "chiba", top);
    expect(answer).toMatchObject({ href: "/ranking/population-most/prefecture" });
    expect(answer?.text).toContain(`千葉県全体の人口は${def.display(prefecture.value)}`);
    expect(answer?.text).toContain("千葉市が最多で、994,846人");
    expect(await prefRankingAnswer(def.slug, "mie", top)).toBeNull();
  });

  it("東京全体の高齢化率を市区町村の中央値とは区別する", async () => {
    const def = getPrefRankingBySlug("aging-high")!;
    const age = getRankingBySlug(def.slug)!;
    const top = rankBy(age, await listMunicipalities("tokyo"), 1)[0];
    const rows = await getPrefRankingRows(def);
    const prefecture = rows.find((row) => row.prefSlug === "tokyo")!;
    const answer = await prefRankingAnswer(def.slug, "tokyo", top);
    expect(answer?.text).toContain(`東京都全体の高齢化率は${def.display(prefecture.value)}`);
    expect(answer?.text).toContain("住民基本台帳");
  });

  it("大阪府版は対象自治体数と行政区の扱いを明示する", async () => {
    const def = getRankingBySlug("population-most")!;
    const ranked = rankBy(def, await listMunicipalities("osaka"));
    const copy = targetedPrefRankingCopy(def, "osaka", ranked);
    expect(copy?.title).toContain(`全${ranked.length}市町村`);
    expect(copy?.lead).toContain("行政区は市全体に含めています");
    expect(targetedPrefRankingCopy(def, "chiba", ranked)).toBeNull();
  });

  it("全国の家賃は順位表の掲載数と検索対象数を分ける", () => {
    const def = getRankingBySlug("rent-cheap")!;
    const ranked = [muni({ pref: "ibaraki", name: "大子町" }), muni({ name: "城里町" })];
    expect(nationalRentRankingLead(def, ranked, 1)).toContain("全国2自治体");
    expect(nationalRentRankingLead(def, ranked, 1)).toContain("上位1件");
    expect(nationalRentRankingLead(def, [], 0)).toBeNull();
  });
});
