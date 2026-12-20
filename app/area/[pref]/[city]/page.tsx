import ContentFeedback from "@/components/ContentFeedback";
import DisplayAd from "@/components/monetization/DisplayAd";
import AreaContentTracking from "@/components/area/AreaContentTracking";
import { serializeJsonLd } from "@/lib/jsonLd";
import StockpileEntry from "@/components/bousai/StockpileEntry";
import "./area-detail.css";
import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  MapPin,
  Home,
  Users,
  JapaneseYen,
  Baby,
  Wallet,
  ShieldAlert,
  Globe2,
  TrainFront,
  Stethoscope,
  Info,
  Trophy,
  Map as MapIcon,
  Landmark,
  ArrowLeft,
  Search,
  BarChart3,
  Sparkles,
} from "lucide-react";
import { getMunicipalityIn, listAll, listAllAcrossPrefs } from "@/lib/metrics";
import { buildSummary } from "@/lib/summary";
import { findRelatedByRent, findSimilar, findClosePopulationInPref } from "@/lib/related";
import {
  RANKINGS, formatAsOfJa, POPULATION_FRESHNESS, POPULATION_ASOF, CENSUS_PERIOD,
  housingSurveyLabel, landPriceSurveyLabel, freshnessPrefix,
} from "@/lib/rankings";
import { mapHrefForCode } from "@/lib/mapDeepLink";
import { verifiedLastModified } from "@/lib/pageRevisions";
import { getRankPositions } from "@/lib/rankingStats";
import { buildFaq } from "@/lib/faq";
import { SITE, prefNameOf, absoluteUrl } from "@/lib/site";
import { getAmbiguousNames } from "@/lib/muniLabel";
import { buildMuniTitle, TITLE_POPULATION_YEAR_TEST_CODES } from "@/lib/muniMeta";
import { hasRent, rentBand } from "@/lib/rentColor";
import { isWaitlistDisclosed } from "@/lib/waitlist";
import {
  hasChildcareData, hasChildcareCapacity, childcareOpenRatioText,
  childcareOpenRatioAge0Pct, childcareOpenRatioAge12Pct,
} from "@/lib/childcare";
import { hasLandPrice } from "@/lib/landPrice";
import { hasVacancy, vacancyRateText } from "@/lib/vacancy";
import { isAmenitiesCounted, isHazardEvaluated, coverageReason } from "@/lib/coverage";
import { hasForeignData, foreignRatioPct, hasForeignRatio } from "@/lib/foreignResidents";
import {
  hasFuturePopulation,
  futureTotal,
  futureChangeRate2050,
  futureRateText,
  ageComposition2050,
  futurePopSource,
} from "@/lib/futurePopulation";
import { getForeignStats, avgBand, type ForeignComparison } from "@/lib/foreignStats";
import { getAreaStats } from "@/lib/areaStats";
import { getPrefRanks } from "@/lib/prefRanks";
import { buildHighlights } from "@/lib/highlights";
import { buildInsights } from "@/lib/insights";
import { computeLivability } from "@/lib/livabilityScore";
import { populationDensity, densityText } from "@/lib/populationDensity";
import { hasAgeData, elderlyRatioPct, elderlyRatioText } from "@/lib/ageStats";
import { buildFuture2050Insights, buildCapacityItems } from "@/lib/future2050";
import { hasFiscal, isFiscalSpecialWard, fiscalIndexText, fiscalSource } from "@/lib/fiscal";
import { Reveal } from "@/components/area/Reveal";
import { Section } from "@/components/area/Section";
import { ScorePanel } from "@/components/area/ScorePanel";
import { OverviewCard } from "@/components/area/OverviewCard";
import { DisasterCard } from "@/components/area/DisasterCard";
import { CompareBar, type CompareRow } from "@/components/area/CompareBar";
import { HighlightList } from "@/components/area/HighlightList";
import {
  KpiCard,
  MetricCard,
  MetricPrimary,
  AreaLinkList,
  AreaLinkRow,
  RankingCard,
  NoData,
  SourceLine,
} from "@/components/area/cards";
import { compactYen, compactPopulation, signedPct } from "@/lib/format";
import { SupportBanner } from "@/components/area/SupportBanner";
import { FurusatoLink } from "@/components/monetization/FurusatoLink";
import { DenkiTeaser } from "@/components/area/DenkiTeaser";
import { supportUrl, furusatoLink, kasaiHokenLink } from "@/lib/monetization";
import { KasaiLink } from "@/components/monetization/KasaiLink";
import { furunaviMunicipalPageUrl } from "@/lib/furunaviMunicipals";
import PageShell from "@/components/PageShell";
import SectionNav, { type SectionNavItem } from "@/components/area/SectionNav";
import { ShareButton } from "@/components/ShareButton";
import { CompareCandidateButton } from "@/components/compare/CompareSelectionProvider";

type Params = { pref: string; city: string };

export async function generateStaticParams() {
  const all = await listAllAcrossPrefs();
  return all.map((m) => ({ pref: m.pref, city: m.code }));
}

export async function generateMetadata(props: { params: Promise<Params> }): Promise<Metadata> {
  const params = await props.params;
  const m = await getMunicipalityIn(params.pref, params.city);
  if (!m) return { title: "見つかりません | KurashiMap" };
  const prefName = prefNameOf(m.pref);
  const fullName = m.displayName ?? m.name;
  const pop = m.population.toLocaleString();

  // 在留外国人割合。対象外（北方領土6村）・人口0 は foreignRatioPct がセンチネルを返す。
  // 「{自治体} 外国人 割合」は大手が手薄な検索意図で本サイトの主力（441表示・平均8.9位）
  // だが、title を独占させると他の意図を締め出すため、配置は lib/muniMeta.ts を参照。
  const foreignRatio = foreignRatioPct(m);
  const hasForeign = hasForeignRatio(foreignRatio);
  // 全国平均・順位の比較統計。政令市の行政区は 1自治体1エントリの集計から外れるため
  // 取得できず、description は比率のみの文面になる（比率自体は上で算出済み）。
  const fc = hasForeign ? (await getForeignStats()).get(m.code) ?? null : null;

  const title = buildMuniTitle(m, {
    prefName,
    ambiguous: (await getAmbiguousNames()).has(fullName),
    populationYear: TITLE_POPULATION_YEAR_TEST_CODES.has(m.code) ? "2025年" : undefined,
  });

  // description には実数値を2〜3個含める。title に出した人口・家賃を実数（丸めなし）で
  // 先頭に置き、title で削った「住みやすさ」もここで補う。在留外国人割合には全国平均・
  // 全国順位という title に入らない文脈を担わせる（数値はビルド時データ由来）。
  const descRent = hasRent(m.rent.value) ? `家賃平均${m.rent.value.toLocaleString()}円/月、` : "";
  // description 冒頭の「更新」バッジ用。本文に実際に書く指標の asOf だけを集める
  // （地価など本文に出てこない指標を混ぜるとバッジの年と本文が食い違うため）。
  const bodyAsOf: (string | null)[] = [
    m.population > 0 ? POPULATION_ASOF : null,
    hasRent(m.rent.value) ? m.rent.asOf : null,
  ];
  let description: string;
  if (hasForeign) {
    // 比較統計が取れる場合はそれを載せ、代わりに出典表記を落とす（文字数の都合。
    // 出典はページ本文と構造化データが持つ）。
    const context = fc
      ? `（全国平均${fc.nationalAvg.toFixed(2)}%、全国${fc.nationalRank.toLocaleString()}位・${formatAsOfJa(m.foreignResidents.asOf)}時点）`
      : "";
    const source = fc ? "" : `出典: 出入国在留管理庁「在留外国人統計」（${formatAsOfJa(m.foreignResidents.asOf)}）。`;
    const prefix = freshnessPrefix([...bodyAsOf, m.foreignResidents.asOf]);
    description = `${prefix}${fullName}（${prefName}）の人口は${pop}人（${POPULATION_FRESHNESS}）、${descRent}在留外国人割合${foreignRatio.toFixed(2)}%${context}。地価・子育て・災害リスクなどの住環境データと住みやすさスコアを地図とランキングで比較できます。${source}`;
  } else {
    // このフォールバックは北方領土6村相当（在留外国人統計・人口ともに対象外）のみが
    // 到達する。上の分岐（GSC分析に基づき調整済み）と違い実質的な閲覧数が小さいため、
    // 「特徴」の先頭1件があれば1文だけ添えて差異化する（0件ならそのまま）。
    const popPhrase = m.population > 0 ? `人口${pop}人（${POPULATION_FRESHNESS}）、` : "";
    const [areaStats, rankPositions, prefRanks] = await Promise.all([
      getAreaStats(),
      getRankPositions(),
      getPrefRanks(),
    ]);
    const highlights = buildHighlights(m, { areaStats, foreign: null, rankPositions, prefRanks, prefName });
    const topHighlightKey = highlights[0]?.key;
    const highlightPhrase = highlights.length > 0 ? `${highlights[0].text}。` : "";
    // 末尾の指標列挙は、直前のハイライト文とテーマが重複するものだけを外す
    // （例: 待機児童ゼロが特徴文で既に出ていれば「待機児童」を列挙し直さない）。
    const topics = ["地価", "待機児童", "災害リスク"]
      .filter((t) => !(t === "地価" && topHighlightKey === "landPrice") && !(t === "待機児童" && topHighlightKey === "waitlistZero"))
      .join("・");
    // highlightPhrase が待機児童ゼロの文（asOf 入り）を本文に書く場合は、そのasOfも
    // バッジ候補に含める（本文に出てくる年をバッジが漏らさないようにする）。
    const prefix = freshnessPrefix([
      ...bodyAsOf,
      topHighlightKey === "waitlistZero" ? m.waitlistChildren.asOf : null,
    ]);
    description = `${prefix}${fullName}（${prefName}）の住みやすさ・住環境データ。${popPhrase}${descRent}${highlightPhrase}${topics}などをまとめて地図とランキングで比較できる${SITE.name}の自治体ページ。`;
  }
  const url = absoluteUrl(`/area/${m.pref}/${m.code}`);
  const ogImage = absoluteUrl(`/api/og/${m.code}`);
  return {
    title,
    description,
    metadataBase: new URL(SITE.baseUrl),
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: SITE.locale,
      url,
      title,
      description,
      siteName: SITE.name,
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${m.name}の住みやすさサマリー` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function AreaPage(props: { params: Promise<Params> }) {
  const params = await props.params;
  const m = await getMunicipalityIn(params.pref, params.city);
  if (!m) notFound();

  const showPopulationChange = m.code === "38201" || m.code === "34207";
  const showPopulationAnswer = (showPopulationChange || m.code === "13209" || m.code === "27227") && m.population > 0;
  const populationChange = m.populationChangeRate;
  const all = await listAll(m.pref);
  // 同じ階層（市区町村なら市区町村、区なら区）の中から類似自治体を選ぶ
  const peers = all.filter((x) => (x.level ?? "muni") === (m.level ?? "muni"));
  const related = findRelatedByRent(peers, m, 6);
  const relatedCodes = new Set(related.map((r) => r.code));
  // 「似ているエリア」は家賃＋人口規模で算出し、家賃が近い一覧と重複しないよう除外する。
  const similar = findSimilar(peers, m, 3, relatedCodes);
  const prefName = prefNameOf(m.pref);
  const parent = m.parentCode ? all.find((x) => x.code === m.parentCode) ?? null : null;
  const heading = m.displayName ?? m.name;
  const support = supportUrl();
  const kasai = kasaiHokenLink();
  // ふるさと納税の寄付先。政令市の行政区は親の政令市（名前・ふるなびID とも donee で引く）。
  // ふるなび未掲載の自治体は furusatoLink が null を返し、導線ごと非表示になる。
  const donee = m.level === "ward" && parent ? parent : m;
  const furusato = furusatoLink(furunaviMunicipalPageUrl(donee.code));
  // 将来人口カードの派生値。const に取れば型ガードの絞り込みが JSX 内へ伝播する。
  const fp = m.futurePopulation;
  const fp2050 = futureTotal(fp, "2050");
  const fpRate = futureChangeRate2050(fp);
  const fpAges = ageComposition2050(fp);

  // 人口規模が近い同県内の自治体（回遊導線）。「家賃が近い」「似ているエリア」との重複を除外。
  const closePop = findClosePopulationInPref(peers, m, 4, new Set([...relatedCodes, ...similar.map((s) => s.code)]));
  // 同県の主要自治体（人口の多い順）。自身と既出カード（家賃が近い・似ている・人口規模が近い）を除く。
  const excluded = new Set([m.code, ...relatedCodes, ...similar.map((s) => s.code), ...closePop.map((p) => p.code)]);
  const majorPeers = peers
    .filter((x) => !excluded.has(x.code))
    .sort((a, b) => b.population - a.population)
    .slice(0, 6);
  // 行政区ページなら同じ政令市の他の区（兄弟区）へのリンクを張る。
  const siblings =
    m.level === "ward" && m.parentCode
      ? all.filter((x) => x.level === "ward" && x.parentCode === m.parentCode && x.code !== m.code)
      : [];
  // 政令市の親ページなら区一覧への「下り」リンクを張る。従来は兄弟区（区→区）と
  // パンくず（区→親）しかなく、親→区へ辿れる内部リンクがサイト内に存在しなかった
  // （GSC 分析 2026-07: 名古屋市の区ページ群が「検出 - インデックス未登録」でクロール未到達）。
  const childWards =
    (m.level ?? "muni") === "muni"
      ? all.filter((x) => x.level === "ward" && x.parentCode === m.code)
      : [];

  // 解釈の補助線・比較バーの平均値（すべて実データから集計。推計なし）。互いに独立
  // な集計なので並列に取得する（各モジュールとも初回のみ全自治体を走査しキャッシュする）。
  const [foreignStats, areaStats, rankPositions, prefRanks] = await Promise.all([
    getForeignStats(),
    getAreaStats(),
    getRankPositions(),
    getPrefRanks(),
  ]);
  const fc: ForeignComparison | null = foreignStats.get(m.code) ?? null;

  // 「この自治体の特徴」= 全国・県平均との偏差や順位から決定論的に抽出（lib/highlights.ts）。
  const highlights = buildHighlights(m, { areaStats, foreign: fc, rankPositions, prefRanks, prefName });

  // 住みやすさ総合スコア・5軸（実データのみ。治安は法務方針で対象外）。
  const liv = computeLivability(m);

  // 「データで見る」= 他自治体との相対比較文（県平均との乖離・全国順位・全国平均対比）。
  // 自治体ごとに内容が変わるページ固有テキストで、量産テンプレ感を下げる（SEO）。
  const insights = buildInsights(m, { prefName, areaStats, rankPositions, fc });

  const breadcrumbItems: Array<{ name: string; item: string }> = [
    { name: SITE.name, item: absoluteUrl("/") },
    { name: prefName, item: absoluteUrl(`/area/${m.pref}`) },
  ];
  if (parent) {
    breadcrumbItems.push({ name: parent.name, item: absoluteUrl(`/area/${parent.pref}/${parent.code}`) });
  }
  breadcrumbItems.push({ name: m.name, item: absoluteUrl(`/area/${m.pref}/${m.code}`) });

  // よくある質問（可視テキストと FAQPage 構造化データで同じソースを共有）
  const faq = buildFaq(m, prefName);

  // セクションナビ（ページ内アンカー）。コンテンツは隠さず、飛び先を示すだけ。
  // 回遊セクション（家賃が近い／似ているエリア／人口規模が近い／行政区／兄弟区／
  // 主要自治体）はどれもデータ次第で消えるため、最初に描画されるものへ #compare を
  // 付ける。1つも無ければ「比較」の項目自体を出さない（存在しない飛び先を作らない）。
  const firstCompareKey = ([
    ["related", related.length > 0],
    ["similar", similar.length > 0],
    ["closePop", closePop.length > 0],
    ["childWards", childWards.length > 0],
    ["siblings", siblings.length > 0 && parent != null],
    ["majorPeers", majorPeers.length > 0],
  ] as const).find(([, present]) => present)?.[0];
  const compareAnchor = (key: string) => (key === firstCompareKey ? "compare" : undefined);

  // 詳細データのチップは PC（2列グリッド）では行単位、SP（1列）ではカード単位。
  // 同じ行のカードは同一スクロール位置のため、PC でカード単位にするとスクロール
  // スパイが右列しか現在地にできない（SectionNav.tsx の only の経緯コメント参照）。
  const navItems: SectionNavItem[] = [
    { id: "overview", label: "概要" },
    { id: "denki-quick", label: "電気代" },
    { id: "rent", label: "環境", only: "pc" },
    { id: "rent", label: "家賃", only: "sp" },
    { id: "kids", label: "子育て・生活環境", only: "sp" },
    // 災害リスクは全幅カード化（外国人比率とは別の行）に伴い、PC/SP ともラベルを分離
    { id: "hazard", label: "災害リスク" },
    { id: "foreign", label: "外国人比率", only: "sp" },
    { id: "fiscal", label: "財政" },
    { id: "future-pop", label: "将来人口" },
    ...(firstCompareKey ? [{ id: "compare", label: "比較" }] : []),
    { id: "ranking", label: "ランキング" },
    // 飛び先はFAQセクション（「◯◯市のよくある質問」）。id はリンク互換のため据え置き
    { id: "details", label: "Q&A" },
  ];

  // Dataset 構造化データ（政府統計の実データを地理単位で提示する性質に適合）。
  // variableMeasured は実データのある指標のみ載せる（欠損は推計しない honesty 方針）。
  const variableMeasured = [
    hasRent(m.rent.value) && { "@type": "PropertyValue", name: "民営借家の家賃平均", unitText: "JPY/月", value: m.rent.value },
    hasLandPrice(m.landPrice.value) && { "@type": "PropertyValue", name: "住宅地地価（公示地価）", unitText: "JPY/m2", value: m.landPrice.value },
    { "@type": "PropertyValue", name: "人口", unitText: "人", value: m.population },
    isWaitlistDisclosed(m.waitlistChildren) && { "@type": "PropertyValue", name: "待機児童数", unitText: "人", value: m.waitlistChildren.value },
    hasForeignData(m.foreignResidents.source) && { "@type": "PropertyValue", name: "外国人住民比率", unitText: "%", value: Number(foreignRatioPct(m).toFixed(2)) },
    hasAgeData(m.ageStats) && { "@type": "PropertyValue", name: "高齢化率（65歳以上人口の割合）", unitText: "%", value: Number((elderlyRatioPct(m.ageStats) ?? 0).toFixed(1)) },
  ].filter(Boolean);

  const lastModified = verifiedLastModified(`/area/${m.pref}/${m.code}`);
  const dataset = {
    "@type": "Dataset",
    name: `${prefName}${heading}の生活統計データ（家賃・地価・人口・災害リスク・外国人比率）`,
    description: `${prefName}${heading}の家賃平均・公示地価・人口・待機児童数・災害リスク（浸水／土砂／津波／高潮／液状化）・在留外国人比率を、政府統計（総務省・国土交通省・こども家庭庁・出入国在留管理庁）および国土数値情報の実データでまとめた統計データセット。欠損は独自推計で補わず、将来人口は公的推計と明示しています。`,
    url: absoluteUrl(`/area/${m.pref}/${m.code}`),
    identifier: m.code,
    keywords: ["家賃平均", "公示地価", "人口", "待機児童", "災害リスク", "外国人住民比率", heading, prefName],
    isAccessibleForFree: true,
    creator: { "@type": "Organization", name: SITE.name, url: SITE.baseUrl },
    includedInDataCatalog: { "@type": "DataCatalog", name: "e-Stat 政府統計の総合窓口", url: "https://www.e-stat.go.jp/" },
    spatialCoverage: {
      "@type": "Place",
      name: `${prefName}${heading}`,
      containedInPlace: { "@type": "AdministrativeArea", name: prefName },
    },
    // 実際の本番公開日を確認できた場合にだけ更新日を明示する。
    ...(lastModified ? { dateModified: lastModified.toISOString().slice(0, 10) } : {}),
    variableMeasured,
  };

  const ldJson = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems.map((b, i) => ({
          "@type": "ListItem", position: i + 1, name: b.name, item: b.item,
        })),
      },
      {
        "@type": "AdministrativeArea",
        name: heading,
        addressCountry: "JP",
        containedInPlace: parent
          ? { "@type": "AdministrativeArea", name: parent.name, containedInPlace: { "@type": "AdministrativeArea", name: prefName } }
          : { "@type": "AdministrativeArea", name: prefName },
        identifier: m.code,
        url: absoluteUrl(`/area/${m.pref}/${m.code}`),
      },
      dataset,
      {
        "@type": "FAQPage",
        mainEntity: faq.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };

  // 家賃の比較バー（自治体／県平均／全国平均）。有効値のみ行に積む。
  const rentRows: CompareRow[] = [];
  if (hasRent(m.rent.value)) {
    rentRows.push({ label: m.name, value: m.rent.value, self: true });
    const pa = areaStats.rent.byPref.get(m.pref);
    if (pa != null) rentRows.push({ label: `${prefName}平均`, value: pa });
    if (areaStats.rent.national != null) rentRows.push({ label: "全国平均", value: areaStats.rent.national });
  }

  // 財政力指数の比較バー。特別区は都区財政調整制度下の算定で市町村平均との比較が
  // 誤解を生むため、バーを出さず注記に切り替える（カード側で分岐）。
  const fiscalRows: CompareRow[] =
    hasFiscal(m.fiscal) && !isFiscalSpecialWard(m.fiscal)
      ? [
          { label: m.name, value: m.fiscal.index, self: true },
          ...(areaStats.fiscalIndex.byPref.get(m.pref) != null
            ? [{ label: `${prefName}平均`, value: areaStats.fiscalIndex.byPref.get(m.pref)! }]
            : []),
          ...(areaStats.fiscalIndex.national != null
            ? [{ label: "全国平均", value: areaStats.fiscalIndex.national }]
            : []),
        ]
      : [];

  // 外国人住民比率の比較バー（fc がある＝対象かつ比較可能なときのみ）。
  const foreignRows: CompareRow[] = fc
    ? [
        { label: m.name, value: fc.ratio, self: true },
        { label: `${prefName}平均`, value: fc.prefAvg },
        { label: "全国平均", value: fc.nationalAvg },
      ]
    : [];

  const yen = (v: number) => `${v.toLocaleString()}円`;
  const pct = (v: number) => `${v.toFixed(2)}%`;
  // 回遊リストの家賃メタ。「データなし」表記（honesty 方針）をここに一元化する
  const rentMeta = (x: { rent: { value: number } }) =>
    hasRent(x.rent.value) ? `${x.rent.value.toLocaleString()}円/月` : "データなし";

  // KPI カードの比較文脈（全国順位・県内順位・全国平均）。取れない部分は省略する。
  // 家賃は全国平均との高低で「安い順」「高い順」のどちらのランキングを見せるか切り替える
  // （lib/highlights.ts の rankSuffix と同じ方向判定。高い自治体に「安い順で1,900位」は出さない）。
  const rentAboveAvg = areaStats.rent.national != null && m.rent.value > areaStats.rent.national;
  const rentRankPos = rankPositions.get(rentAboveAvg ? "rent-high" : "rent-cheap")?.get(m.code);
  const rentCompare = hasRent(m.rent.value)
    ? [
        rentRankPos ? `${rentAboveAvg ? "高い" : "安い"}順で全国${rentRankPos.rank.toLocaleString()}位` : null,
        areaStats.rent.national != null ? `全国平均${areaStats.rent.national.toLocaleString()}円` : null,
      ].filter(Boolean).join("・") || undefined
    : undefined;
  // 人口密度（実行時算出。面積未収録・人口0は null → 表示しない）。
  const density = populationDensity(m);
  // 「2050年の暮らし」ビュー（将来人口カード拡張）の派生テキスト。
  const future2050Insights = buildFuture2050Insights(m);
  const capacityItems = buildCapacityItems(m, areaStats);
  // 体力の注記には値を再掲せず、比較文脈（全国平均）だけを添える。
  const capacityContexts = capacityItems
    .filter((c) => c.context)
    .map((c) => `${c.label}の${c.context}`);
  const popNatPos = rankPositions.get("population-most")?.get(m.code);
  const popPrefPos = prefRanks.get("population-most")?.get(m.code);
  const popCompare =
    [
      popPrefPos ? `${prefName}内${popPrefPos.rank.toLocaleString()}位/${popPrefPos.total.toLocaleString()}` : null,
      popNatPos ? `全国${popNatPos.rank.toLocaleString()}位` : null,
    ].filter(Boolean).join("・") || undefined;
  const landCompare =
    hasLandPrice(m.landPrice.value) && areaStats.landPrice.national != null
      ? `全国平均${areaStats.landPrice.national.toLocaleString()}円/㎡`
      : undefined;

  // 主要指標の基準時点まとめ（honesty 注記に併記）。欠損している指標は列挙しない。
  // 各カードの詳細な出典・年度は SourceLine が担うため、ここは主要4指標に絞る。
  const asOfSummary = [
    m.population > 0 ? `人口 ${POPULATION_FRESHNESS}` : null,
    hasRent(m.rent.value) ? `家賃 ${housingSurveyLabel(m.rent.asOf)}` : null,
    hasLandPrice(m.landPrice.value) ? `地価 ${landPriceSurveyLabel(m.landPrice.source, m.landPrice.asOf)}` : null,
    hasForeignData(m.foreignResidents.source) ? `在留外国人 ${formatAsOfJa(m.foreignResidents.asOf)}時点` : null,
  ].filter(Boolean).join("／");

  return (
    <PageShell
      width="wide"
      innerClassName="ad-root"
      trail={[
        { name: SITE.name, href: "/" },
        { name: prefName, href: `/area/${m.pref}` },
        ...(parent ? [{ name: parent.name, href: `/area/${parent.pref}/${parent.code}` }] : []),
        { name: m.name },
      ]}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ldJson) }} />
      {/* ① Hero */}
      <header className="ad-hero" id="overview">
        <div className="ad-hero-main">
          <Link href={`/area/${m.pref}`} className="ad-pref-badge">
            <MapPin size={14} aria-hidden="true" />
            {prefName}
          </Link>
          <h1 className="ad-title">
            {heading}
            <span className="ad-title-sub">の住みやすさ</span>
          </h1>
          <p className="ad-lead">
            {showPopulationAnswer && <>{heading}の人口は<strong>{m.population.toLocaleString("ja-JP")}人</strong>です（{POPULATION_FRESHNESS}確定値）。</>}
            {showPopulationAnswer && showPopulationChange && populationChange != null && Number.isFinite(populationChange) && (
              <>人口増減率は{signedPct(populationChange)}%です（{CENSUS_PERIOD}）。</>
            )}
            {buildSummary(m)}
          </p>
          {isHazardEvaluated(m.hazard.source) && m.hazard.hasFloodRisk && (
            <p className="ad-hero-hazard-note">浸水深は市内で確認された最大区分です。市内全域や特定地点の危険度を示すものではありません。</p>
          )}
          <div className="ad-hero-actions">
            {showPopulationAnswer && (
              <Link href={`/ranking/population-most/${m.pref}`} className="ad-share-hero">
                <BarChart3 size={16} aria-hidden="true" />{prefName}の人口ランキング
              </Link>
            )}
            <CompareCandidateButton code={m.code} name={heading} pref={prefName} source="area_detail" />
            <ShareButton
              className="ad-share-hero"
              title={`${prefName}${heading}の住みやすさ｜${SITE.name}`}
              path={`/area/${m.pref}/${m.code}`}
              contentType="area"
              itemId={m.code}
              label="このページを共有"
            />
          </div>
        </div>

      </header>
      {/* ② KPIカード */}
      <Reveal>
        <div className="ad-kpis">
          <KpiCard
            icon={Home}
            tone="ad-tone-rent"
            label="家賃平均"
            value={hasRent(m.rent.value) ? m.rent.value.toLocaleString() : null}
            unit="円/月"
            sub={hasRent(m.rent.value) ? `県内で${rentBand(m.rent.value)}` : undefined}
            compare={rentCompare}
            asOf={hasRent(m.rent.value) ? `${formatAsOfJa(m.rent.asOf)}・家賃階級別集計から算出` : undefined}
          />
          <KpiCard
            icon={Users}
            tone="ad-tone-pop"
            label="人口"
            value={m.population.toLocaleString()}
            unit="人"
            sub={`人口トレンド: ${m.populationTrend}${density != null ? `・人口密度 ${densityText(density)}` : ""}${hasAgeData(m.ageStats) ? `・高齢化率 ${elderlyRatioText(m.ageStats)}` : ""}`}
            compare={popCompare}
            asOf={POPULATION_FRESHNESS}
          />
          <KpiCard
            icon={JapaneseYen}
            tone="ad-tone-rent"
            label="地価（住宅地）"
            value={hasLandPrice(m.landPrice.value) ? m.landPrice.value.toLocaleString() : null}
            unit="円/㎡"
            compare={landCompare}
            nodataLabel="対象外"
            asOf={hasLandPrice(m.landPrice.value) ? landPriceSurveyLabel(m.landPrice.source, m.landPrice.asOf) : undefined}
          />
          <KpiCard
            icon={Baby}
            tone="ad-tone-kids"
            label="待機児童"
            value={isWaitlistDisclosed(m.waitlistChildren) ? `${m.waitlistChildren.value}` : null}
            unit="人"
            sub={
              isWaitlistDisclosed(m.waitlistChildren) && m.waitlistChildren.value === 0
                ? "待機児童ゼロ"
                : undefined
            }
            nodataLabel="非公表"
            asOf={isWaitlistDisclosed(m.waitlistChildren) ? formatAsOfJa(m.waitlistChildren.asOf) : undefined}
          />
        </div>
      </Reveal>
      <p className="ad-honesty">
        <Info size={16} aria-hidden="true" />
        数値は政府統計・国土数値情報の実データです。データのない項目は推計で埋めず「データなし／対象外」と明示しています。
        {asOfSummary ? `主なデータの基準時点: ${asOfSummary}。` : ""}
      </p>
      <ScorePanel liv={liv} />
      {/* ページ内ナビ（sticky）。長い詳細ページのどこに何があるかを示す。
          タブではないのでコンテンツは隠さない。 */}
      <SectionNav items={navItems} municipalityCode={m.code} />
      <AreaContentTracking municipalityCode={m.code} />
      {/* この自治体の特徴（全国・県平均との偏差や順位から決定論的に抽出。評価語なし） */}
      {highlights.length > 0 && (
        <Section
          icon={Sparkles}
          tone="ad-tone-pop"
          title={`${m.name}の特徴`}
          sub={`全国・${prefName}平均との比較で目立つ指標`}
        >
          <HighlightList highlights={highlights} />
        </Section>
      )}
      {/* AI総評 + こんな人におすすめ */}
      <Reveal>
        <OverviewCard m={m} liv={liv} />
      </Reveal>
      {/* 自治体の概要を確認した後に、生活費の試算へ進める内部導線。 */}
      <section className="ad-support-section" aria-label="電気代の目安を調べる">
        <DenkiTeaser municipalityCode={m.code} municipalityName={m.name} />
      </section>
      {/* データで見る（他自治体との相対比較。ページ固有の可視テキストを増やす） */}
      {insights.length > 0 && (
        <Reveal>
          <Section
            icon={BarChart3}
            tone="ad-tone-pop"
            title={`データで見る${m.name}`}
            id="insights"
            sub={`${prefName}平均・全国と比べた${m.name}の位置づけ`}
          >
            <ul className="ad-insights">
              {insights.map((s, i) => (
                <li key={i} className="ad-insight">{s}</li>
              ))}
            </ul>
          </Section>
        </Reveal>
      )}
      {insights.length > 0 && <DisplayAd placement="area" />}
      {/* ③ 詳細情報グリッド */}
      <Section icon={Wallet} tone="ad-tone-rent" title="詳細データ" id="data">
        <div className="ad-metric-grid">
          {/* 家賃・住宅コスト */}
          <MetricCard
            id="rent"
            icon={Wallet}
            tone="ad-tone-rent"
            title="家賃・住居コスト"
            badge={hasRent(m.rent.value) ? { text: rentBand(m.rent.value), tone: "is-warn" } : undefined}
            link={{ href: "/ranking/rent-high", label: "家賃ランキングで比較" }}
          >
            <MetricPrimary value={hasRent(m.rent.value) ? m.rent.value.toLocaleString() : null} unit="円/月" />
            {rentRows.length > 0 ? (
              <CompareBar rows={rentRows} format={yen} caption="家賃平均の比較（自治体・県平均・全国平均）" />
            ) : (
              <p className="ad-note"><Info size={15} aria-hidden="true" />住宅統計の集計対象外のため家賃データはありません。</p>
            )}
            <p className="ad-note">
              地価（住宅地）:{" "}
              {hasLandPrice(m.landPrice.value)
                ? `${m.landPrice.value.toLocaleString()}円/㎡`
                : `データなし（${coverageReason(m.landPrice.source)}）`}
            </p>
            <p className="ad-note">
              空き家率:{" "}
              {hasVacancy(m.vacancy)
                ? `${vacancyRateText(m.vacancy)}（空き家${m.vacancy.vacant.toLocaleString()}戸 / 住宅${m.vacancy.total.toLocaleString()}戸・2023年）`
                : "データなし（住宅統計の集計対象外）"}
            </p>
            {hasRent(m.rent.value) && (
              <p className="ad-note">
                <Info size={15} aria-hidden="true" />
                <span>
                  家賃は住宅・土地統計調査の家賃階級別の借家数から、階級の中点で加重平均した算出値です（
                  <Link href="/about#calc" className="ad-note-link">算出方法</Link>）。
                </span>
              </p>
            )}
            {hasRent(m.rent.value) && <SourceLine source={m.rent.source} asOf={m.rent.asOf} estimated={m.rent.isEstimated} />}
          </MetricCard>

          {/* 子育て・生活環境（待機児童＋生活インフラを1カードに統合） */}
          <MetricCard
            id="kids"
            icon={Baby}
            tone="ad-tone-kids"
            title="子育て・生活環境"
            badge={
              isWaitlistDisclosed(m.waitlistChildren) && m.waitlistChildren.value === 0
                ? { text: "待機児童ゼロ", tone: "is-good" }
                : undefined
            }
            link={{ href: "/ranking/childcare-capacity", label: "保育の余裕をランキングで見る" }}
          >
            {isWaitlistDisclosed(m.waitlistChildren) ? (
              <>
                <MetricPrimary value={`${m.waitlistChildren.value}`} unit="人" />
                <p className="ad-note">待機児童数（{formatAsOfJa(m.waitlistChildren.asOf)}）</p>
                <SourceLine source={m.waitlistChildren.source} asOf={m.waitlistChildren.asOf} />
              </>
            ) : (
              <NoData text="区別非公表です。" reason={m.waitlistChildren.source.replace("区別非公表（", "").replace(/）.*$/, "")} />
            )}
            {/* 保育所等の受け入れ状況（定員・利用・余裕率）。政令市の区は市全体の集計
                （source に明示され SourceLine に出る）。capacity=0 は「定員なし」の実データ。 */}
            {hasChildcareData(m.childcare) &&
              (hasChildcareCapacity(m.childcare) ? (
                <>
                  <div className="ad-statline">
                    <span className="ad-stat">
                      <span className="ad-stat-value">{m.childcare.capacity.toLocaleString()}</span>
                      <span className="ad-stat-label">保育定員</span>
                    </span>
                    <span className="ad-stat">
                      <span className="ad-stat-value">{m.childcare.enrolled.toLocaleString()}</span>
                      <span className="ad-stat-label">利用児童数</span>
                    </span>
                    <span className="ad-stat">
                      <span className="ad-stat-value">{childcareOpenRatioText(m.childcare)}</span>
                      <span className="ad-stat-label">定員余裕率</span>
                    </span>
                  </div>
                  <p className="ad-note">
                    年齢別の定員余裕率:
                    0歳児 {childcareOpenRatioAge0Pct(m.childcare) != null ? `${childcareOpenRatioAge0Pct(m.childcare)!.toFixed(1)}%` : "—"} /
                    1,2歳児 {childcareOpenRatioAge12Pct(m.childcare) != null ? `${childcareOpenRatioAge12Pct(m.childcare)!.toFixed(1)}%` : "—"}。
                    {m.childcare.hiddenWaitlist > 0 &&
                      `待機児童のほかに、育児休業中などで待機児童に含まれない申込者が${m.childcare.hiddenWaitlist.toLocaleString()}人います。`}
                  </p>
                  <SourceLine source={m.childcare.source} asOf={m.childcare.asOf} />
                </>
              ) : (
                <p className="ad-note">
                  保育所等の定員はありません（{formatAsOfJa(m.childcare.asOf)}時点・こども家庭庁の公表値）。
                </p>
              ))}
            {m.amenities &&
              (isAmenitiesCounted(m.amenities.source) ? (
                <>
                  <div className="ad-statline">
                    <span className="ad-stat">
                      <span className="ad-stat-value">{m.amenities.stations.toLocaleString()}</span>
                      <span className="ad-stat-label"><TrainFront size={12} aria-hidden="true" /> 駅数</span>
                    </span>
                    <span className="ad-stat">
                      <span className="ad-stat-value">{m.amenities.preschools.toLocaleString()}</span>
                      <span className="ad-stat-label"><Baby size={12} aria-hidden="true" /> 保育・幼稚園</span>
                    </span>
                    <span className="ad-stat">
                      <span className="ad-stat-value">{m.amenities.medicalFacilities.toLocaleString()}</span>
                      <span className="ad-stat-label"><Stethoscope size={12} aria-hidden="true" /> 医療機関</span>
                    </span>
                  </div>
                  <SourceLine source={m.amenities.source} asOf={m.amenities.asOf} />
                </>
              ) : (
                <NoData text="生活インフラは集計対象外です。" reason={coverageReason(m.amenities.source)} />
              ))}
          </MetricCard>

          {/* 災害リスク。リンク先の /map/hazard は洪水・土砂の区域を初期点灯した地図ハブで、
              当該自治体へフォーカスして開く（区域タイルは GSI 全国配信のため、
              集計対象外の自治体でも地図では見られる）。
              情報量が多いカードのため全幅（ad-span-2）にする。これにより次の行で
              外国人比率と財政力指数が横並びになる（薄いカード同士のペア）。 */}
          <div className="ad-span-2">
            <MetricCard
              id="hazard"
              icon={ShieldAlert}
              tone="ad-tone-hazard"
              title="災害リスク"
              link={{ href: mapHrefForCode(m.code, "/map/hazard"), label: "ハザードマップを地図で見る" }}
            >
              <DisasterCard m={m} />
              <StockpileEntry placement="area" />
              {/* 火災保険（水災補償）。浸水想定を見た直後というハザード文脈一致の導線
                  （env 未設定なら kasai が null で導線ごと出ない） */}
              {kasai && <KasaiLink link={kasai} municipalityCode={m.code} placement="area" />}
            </MetricCard>
          </div>

          {/* 外国人比率 */}
          <MetricCard
            id="foreign"
            icon={Globe2}
            tone="ad-tone-foreign"
            title="外国人比率"
            link={{ href: mapHrefForCode(m.code, "/map/foreign-ratio"), label: "外国人比率を地図で見る" }}
          >
            {hasForeignData(m.foreignResidents.source) ? (
              <>
                <MetricPrimary value={foreignRatioPct(m).toFixed(2)} unit="%" />
                <p className="ad-note">外国人住民 {m.foreignResidents.value.toLocaleString()}人</p>
                {foreignRows.length > 0 && fc ? (
                  <>
                    <CompareBar rows={foreignRows} format={pct} caption="外国人住民比率の比較（自治体・県平均・全国平均）" />
                    <p className="ad-note">
                      全国平均（{fc.nationalAvg.toFixed(2)}%）
                      {avgBand(fc.ratio, fc.nationalAvg) === "similar"
                        ? "と同程度"
                        : `より${avgBand(fc.ratio, fc.nationalAvg) === "higher" ? "高め" : "低め"}`}
                      。比率の高い順で全国 {fc.nationalRank.toLocaleString()}位 / {fc.nationalTotal.toLocaleString()}自治体。多様性・国際性の目安です。
                    </p>
                  </>
                ) : (
                  <p className="ad-note"><Info size={15} aria-hidden="true" />全国・県平均との比較は、比較データがないため表示していません。</p>
                )}
                <SourceLine source={m.foreignResidents.source} asOf={m.foreignResidents.asOf} />
              </>
            ) : (
              <NoData text="在留外国人統計の対象外です。" reason={coverageReason(m.foreignResidents.source)} />
            )}
          </MetricCard>

          {/* 財政（財政力指数）。低い=悪いという誤読を防ぐ中立注記を必ず添える。
              特別区は都区財政調整制度下の算定のため平均比較バーを出さず注記に切り替える。 */}
          <MetricCard
            id="fiscal"
            icon={Landmark}
            tone="ad-tone-infra"
            title="財政（財政力指数）"
            link={{ href: "/ranking/fiscal-strong", label: "財政力指数ランキングで比較" }}
          >
            {hasFiscal(m.fiscal) ? (
              <>
                <MetricPrimary value={fiscalIndexText(m.fiscal)} />
                {fiscalRows.length > 0 && (
                  <CompareBar rows={fiscalRows} format={(v) => v.toFixed(2)} caption="財政力指数の比較（自治体・県平均・全国平均）" />
                )}
                {isFiscalSpecialWard(m.fiscal) && (
                  <p className="ad-note">
                    <Info size={15} aria-hidden="true" />
                    <span>
                      特別区は都区財政調整制度のもとで算定され、固定資産税などの大都市税源が都に帰属するため、市町村の指数と同一基準では比較できません（ランキング・平均比較の対象外）。
                    </span>
                  </p>
                )}
                <p className="ad-note">
                  <Info size={15} aria-hidden="true" />
                  <span>
                    財政力指数は税収による財源の余裕度を示す指標（3か年平均。1超で普通交付税の不交付団体）です。指数が低い自治体には地方交付税で標準的な行政サービスの財源が保障されるため、低さは行政サービスの質や優劣を意味しません。
                  </span>
                </p>
                <SourceLine source={m.fiscal.source} asOf={m.fiscal.asOf} />
              </>
            ) : (
              <NoData text="財政力指数のデータはありません。" reason={coverageReason(fiscalSource(m.fiscal))} />
            )}
          </MetricCard>

          {/* 将来人口（IPSS 公的推計）。「今と将来」を同じ画面で見る2050暮らしビューの土台。
              titleへの反映は行わない（進行中のtitle刷新の計測と競合させない。
              docs/seo/gsc-seo-roadmap-2026-08.md 参照）。 */}
          <div className="ad-span-2">
            <MetricCard
              id="future-pop"
              icon={Users}
              tone="ad-tone-pop"
              title="将来人口と2050年の暮らし（公的推計）"
              link={{ href: mapHrefForCode(m.code, "/map/future-population"), label: "2050年推計人口を地図で見る" }}
            >
              {hasFuturePopulation(fp) ? (
                <>
                  <MetricPrimary value={(fp2050 ?? 0).toLocaleString()} unit="人（2050年・推計）" />
                  {fpRate != null && (
                    <p className="ad-note">2020年（推計の基準年）比 {futureRateText(fp)}</p>
                  )}
                  {/* 推計は5年刻み（2025〜2050）を収録しているが、2025年推計は現在人口
                      （2025年国勢調査・調査基準が異なる）と並ぶと混乱するため出さない。 */}
                  <CompareBar
                    rows={[
                      { label: `現在（${POPULATION_FRESHNESS}）`, value: m.population, self: true },
                      { label: "2030年（推計）", value: futureTotal(fp, "2030") ?? 0 },
                      { label: "2035年（推計）", value: futureTotal(fp, "2035") ?? 0 },
                      { label: "2040年（推計）", value: futureTotal(fp, "2040") ?? 0 },
                      { label: "2045年（推計）", value: futureTotal(fp, "2045") ?? 0 },
                      { label: "2050年（推計）", value: fp2050 ?? 0 },
                    ]}
                    format={(v) => `${v.toLocaleString()}人`}
                    caption="現在人口と将来推計人口の推移（5年刻み）"
                  />
                  {fpAges && (
                    <p className="ad-note">
                      2050年の年齢構成（推計）: 年少（0-14歳）{fp.young2050.toLocaleString()}人（{fpAges.young.toFixed(1)}%）・
                      生産年齢（15-64歳）{fp.working2050.toLocaleString()}人（{fpAges.working.toFixed(1)}%）・
                      高齢（65歳以上）{fp.elderly2050.toLocaleString()}人（{fpAges.elderly.toFixed(1)}%）
                    </p>
                  )}
                  {/* 「今と将来」の高齢化率並記（2050暮らしビューの土台）。基準の異なる値
                      （住基台帳の登録人口 vs 2020年国調基準の推計）のため、差分の演算表示は
                      せず参考比較であることを明示する。 */}
                  {hasAgeData(m.ageStats) && fpAges && (
                    <p className="ad-note">
                      高齢化率の今とこれから: 現在 {elderlyRatioText(m.ageStats)}（{formatAsOfJa(m.ageStats.asOf)}・住民基本台帳）／
                      2050年 {fpAges.elderly.toFixed(1)}%（推計）。基準・人口の定義が異なる参考比較です。
                    </p>
                  )}
                  {/* 2050年の読み解き（推計値からの決定論生成。推移バー・年齢構成行と重複する
                      総数・増減率は含めない） */}
                  {future2050Insights.length > 0 && (
                    <ul className="ad-insights">
                      {future2050Insights.map((s, i) => (
                        <li key={i} className="ad-insight">{s}</li>
                      ))}
                    </ul>
                  )}
                  {/* 変化を受け止める暮らしの体力 = 財政・保育・住宅ストックの現況を将来文脈で
                      束ねる（北極星「現在×将来を1画面」。すべて収録済み実データの再掲で、
                      新しい評価・スコアは作らない）。 */}
                  {capacityItems.length > 0 && (
                    <>
                      <div className="ad-statline">
                        {capacityItems.map((c) => (
                          <span key={c.label} className="ad-stat">
                            <span className="ad-stat-value">{c.value}</span>
                            <span className="ad-stat-label">{c.label}</span>
                          </span>
                        ))}
                      </div>
                      <p className="ad-note">
                        人口構成の変化を受け止める現在の備えとして、財政・保育・住宅ストックの現況（すべて現在の公表実データ）を並べています
                        {capacityContexts.length > 0 ? `（参考: ${capacityContexts.join("・")}）。` : "。"}
                      </p>
                    </>
                  )}
                  <p className="ad-note">
                    <Info size={15} aria-hidden="true" />
                    <span>
                      国立社会保障・人口問題研究所（令和5(2023)年推計）の公表値です。一定の仮定に基づく公的推計であり、将来を保証するものではありません。推計の基準は2020年国勢調査で、現在人口（2025年国勢調査）とは調査基準が異なります。
                    </span>
                  </p>
                  <SourceLine source={fp.source} asOf={fp.asOf} estimated />
                  {/* 人口減少の推計を見た直後の「地域を応援する」文脈導線（最下部の広告連結から移設）。
                      env 未設定・ふるなび未掲載自治体なら furusato が null で出ない */}
                  {furusato && (
                    <FurusatoLink link={furusato} targetName={donee.name} municipalityCode={m.code} placement="future-view" />
                  )}
                </>
              ) : (
                <NoData
                  text="市区町村別の将来推計はありません。"
                  reason={coverageReason(futurePopSource(fp))}
                />
              )}
            </MetricCard>
          </div>
        </div>
      </Section>
      {insights.length === 0 && <DisplayAd placement="area" />}
      {/* 家賃が近い自治体 */}
      {related.length > 0 && (
        <Section icon={Home} tone="ad-tone-rent" title="家賃水準が近い自治体" sub={`${m.name}と家賃平均が近い${prefName}の自治体`} id={compareAnchor("related")}>
          <AreaLinkList>
            {related.map((r) => (
              <AreaLinkRow
                key={r.code}
                href={`/area/${r.pref}/${r.code}`}
                name={r.displayName ?? r.name}
                meta={rentMeta(r)}
                compareHref={`/compare?codes=${m.code},${r.code}`}
              />
            ))}
          </AreaLinkList>
        </Section>
      )}
      {/* 似ているエリア */}
      {similar.length > 0 && (
        <Section icon={Search} tone="ad-tone-pop" title="似ているエリアを探す" sub={`${m.name}と家賃・人口規模が近いエリア`} id={compareAnchor("similar")}>
          <AreaLinkList>
            {similar.map((s) => (
              <AreaLinkRow
                key={s.code}
                href={`/area/${s.pref}/${s.code}`}
                name={s.displayName ?? s.name}
                meta={
                  hasRent(s.rent.value)
                    ? `家賃${compactYen(s.rent.value)}・人口${compactPopulation(s.population)}`
                    : `人口${compactPopulation(s.population)}`
                }
                compareHref={`/compare?codes=${m.code},${s.code}`}
              />
            ))}
          </AreaLinkList>
        </Section>
      )}
      {/* 人口規模が近い同県内の自治体 */}
      {closePop.length > 0 && (
        <Section
          icon={Users}
          tone="ad-tone-pop"
          title={`${prefName}内のほかの自治体`}
          sub={`${m.name}（人口${m.population.toLocaleString()}人）との人口差が小さい順に表示`}
          id={compareAnchor("closePop")}
        >
          <AreaLinkList>
            {closePop.map((p) => (
              <AreaLinkRow
                key={p.code}
                href={`/area/${p.pref}/${p.code}`}
                name={p.displayName ?? p.name}
                meta={`人口 ${p.population.toLocaleString()}人`}
                compareHref={`/compare?codes=${m.code},${p.code}`}
              />
            ))}
          </AreaLinkList>
        </Section>
      )}
      {/* 政令市の親ページ → 区一覧（下りリンク） */}
      {childWards.length > 0 && (
        <Section icon={MapIcon} tone="ad-tone-infra" title={`${m.name}の行政区（${childWards.length}区）`} sub="区ごとの家賃・人口・住環境データを見る" id={compareAnchor("childWards")}>
          <AreaLinkList>
            {childWards.map((w) => (
              <AreaLinkRow
                key={w.code}
                href={`/area/${w.pref}/${w.code}`}
                name={w.name}
                meta={rentMeta(w)}
              />
            ))}
          </AreaLinkList>
        </Section>
      )}
      {/* 兄弟区 */}
      {siblings.length > 0 && parent && (
        <Section icon={MapIcon} tone="ad-tone-infra" title={`${parent.name}のほかの区`} id={compareAnchor("siblings")}>
          <AreaLinkList>
            {siblings.map((s) => (
              <AreaLinkRow
                key={s.code}
                href={`/area/${s.pref}/${s.code}`}
                name={s.name}
                meta={rentMeta(s)}
              />
            ))}
          </AreaLinkList>
        </Section>
      )}
      {/* 主要自治体 */}
      {majorPeers.length > 0 && (
        <Section
          icon={Users}
          tone="ad-tone-pop"
          title={`${prefName}の主要自治体`}
          sub={`${prefName}で人口の多い自治体`}
          link={{ href: `/area/${m.pref}`, label: `全${prefName}の一覧` }}
          id={compareAnchor("majorPeers")}
        >
          <AreaLinkList>
            {majorPeers.map((p) => (
              <AreaLinkRow
                key={p.code}
                href={`/area/${p.pref}/${p.code}`}
                name={p.displayName ?? p.name}
                meta={`人口 ${p.population.toLocaleString()}人`}
              />
            ))}
          </AreaLinkList>
        </Section>
      )}
      {/* ランキング */}
      <Section icon={Trophy} tone="ad-tone-hazard" title="ランキングで比較" id="ranking">
        <ul className="ad-rank-grid">
          {RANKINGS.map((r) => {
            const pos = rankPositions.get(r.slug)?.get(m.code);
            // membershipList 型（例: 待機児童ゼロ）は「条件に該当する自治体の一覧」で、
            // 並び順は人口など別の指標。順位として見せると意味を誤読するため出さない。
            const rankText = pos
              ? r.membershipList
                ? `該当（全国 ${pos.total.toLocaleString()}自治体）`
                : `全国 ${pos.rank.toLocaleString()}位 / ${pos.total.toLocaleString()}`
              : undefined;
            return (
              <li key={r.slug}>
                <RankingCard
                  icon={Trophy}
                  title={r.shortLabel}
                  rankText={rankText}
                  href={`/ranking/${r.slug}`}
                />
              </li>
            );
          })}
        </ul>
      </Section>
      <ContentFeedback page={`area:${m.pref}:${m.code}`} section="overview" />

      {support && (
        <Reveal>
          <section className="ad-support-section" aria-label="サイトを支援する">
            <SupportBanner url={support} municipalityCode={m.code} municipalityName={m.name} />
          </section>
        </Reveal>
      )}
      {/* FAQ（Accordion・デフォルト閉じる） */}
      <Section icon={Info} tone="ad-tone-infra" title={`${m.name}のよくある質問`} id="details">
        <div className="ad-faq">
          {faq.map(({ q, a }, i) => (
            <details key={i} className="ad-faq-item">
              <summary className="ad-faq-q">{q}</summary>
              <div className="ad-faq-a">{a}</div>
            </details>
          ))}
        </div>
      </Section>
      {/* 出典（折りたたみ） */}
      <Reveal>
        <details className="ad-sources">
          <summary className="ad-sources-summary">
            <Info size={15} aria-hidden="true" />
            出典・データについて
          </summary>
          <p className="ad-sources-body">
            本ページの数値は政府統計・国土数値情報の実データです。家賃は住宅・土地統計調査、人口は国勢調査（ともに e-Stat 経由）、地価は地価公示・地価調査、ハザード・生活インフラは不動産情報ライブラリ（reinfolib）／国土数値情報、待機児童はこども家庭庁、外国人住民は出入国在留管理庁「在留外国人統計」（e-Stat）の公表値に基づきます。総合スコアは公表値のみから算出した目安で、データのない指標は除外しています。データのない項目は推計で埋めず「データなし／対象外」と明示しています。
          </p>
        </details>
      </Reveal>
      {/* ページ下部 CTA */}
      <Reveal>
        <section className="ad-cta">
          <h2 className="ad-cta-title">条件を変えてエリアを探す</h2>
          <p className="ad-cta-sub">あなたの希望条件に合うエリアを見つけましょう。</p>
          <ul className="ad-cta-chips">
            <li>
              <Link href="/ranking/rent-cheap" className="ad-cta-chip"><Wallet size={16} aria-hidden="true" />家賃が安いエリア</Link>
            </li>
            <li>
              <Link href="/ranking/waitlist-zero" className="ad-cta-chip"><Baby size={16} aria-hidden="true" />待機児童ゼロ</Link>
            </li>
            <li>
              <Link href="/map/foreign-ratio" className="ad-cta-chip"><Globe2 size={16} aria-hidden="true" />外国人比率で見る</Link>
            </li>
            <li>
              <Link href={mapHrefForCode(m.code)} className="ad-cta-chip"><MapIcon size={16} aria-hidden="true" />地図で見る</Link>
            </li>
          </ul>
        </section>
      </Reveal>
      <div className="ad-footnav">
        <Link href={`/area/${m.pref}`} className="ad-back"><ArrowLeft size={14} aria-hidden="true" />{prefName}の一覧</Link>
        <Link href="/ranking" className="ad-back"><Trophy size={14} aria-hidden="true" />ランキング</Link>
        <Link href={mapHrefForCode(m.code)} className="ad-back"><MapIcon size={14} aria-hidden="true" />地図で見る</Link>
      </div>
    </PageShell>
  );
}
