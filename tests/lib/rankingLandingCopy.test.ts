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

  it("宮城県の地価は出典・対象数・1位・中央値を冒頭に示す", async () => {
    const def = getRankingBySlug("land-price-high")!;
    const ranked = rankBy(def, await listMunicipalities("miyagi"));
    const copy = targetedPrefRankingCopy(def, "miyagi", ranked);
    expect(copy?.lead).toContain("2026年地価公示・2026年地価調査");
    expect(copy?.lead).toContain("35市町村");
    expect(copy?.lead).toContain("仙台市（327,777円/㎡）");
    expect(copy?.lead).toContain("中央値は24,261円/㎡");
    expect(targetedPrefRankingCopy(def, "aichi", ranked)).toBeNull();
  });

  it("静岡県・鳥取県・島根県の人口検索に同じ国勢調査の値で答える", async () => {
    const def = getRankingBySlug("population-most")!;
    const shizuoka = rankBy(def, await listMunicipalities("shizuoka"));
    const tottori = rankBy(def, await listMunicipalities("tottori"));
    const shimane = rankBy(def, await listMunicipalities("shimane"));
    expect(targetedPrefRankingCopy(def, "shizuoka", shizuoka)?.lead).toContain("全35市町");
    expect(targetedPrefRankingCopy(def, "shizuoka", shizuoka)?.lead).toContain("浜松市（765,254人）");
    const tottoriAnswer = await prefRankingAnswer(def.slug, "tottori", tottori[0]);
    expect(tottoriAnswer).toMatchObject({ href: "/area/tottori/31201" });
    expect(tottoriAnswer?.text).toContain("鳥取市で、179,243人");
    const shimaneAnswer = await prefRankingAnswer(def.slug, "shimane", shimane[0]);
    expect(shimaneAnswer?.text).toContain("島根県全体の人口は628,887人");
    expect(shimaneAnswer?.text).toContain("県内19市町村のうち、松江市が最多で、193,397人");
  });

  it("全国の家賃は順位表の掲載数と検索対象数を分ける", () => {
    const def = getRankingBySlug("rent-cheap")!;
    const ranked = [muni({ pref: "ibaraki", name: "大子町" }), muni({ name: "城里町" })];
    expect(nationalRentRankingLead(def, ranked, 1)).toContain("全国2自治体");
    expect(nationalRentRankingLead(def, ranked, 1)).toContain("上位1件");
    expect(nationalRentRankingLead(def, [], 0)).toBeNull();
  });
});
