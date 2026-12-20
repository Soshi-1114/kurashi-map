import { PREFS } from "./prefs";

/** Verified production publication dates for new or materially changed pages. */
export type PageRevision = {
  scope: { paths: readonly string[] } | { template: "municipality" | "prefectureHub" | "mapHub" | "nationalRanking" | "prefRanking" | "prefectureRanking" };
  publishedAt: string; // UTC YYYY-MM-DD
  evidence: string; // production deployment ID or equivalent record
};

// Add entries after the production deployment and the affected URLs are verified.
// Statistic asOf, commit time and build time are not page publication dates.
export const PAGE_REVISIONS: readonly PageRevision[] = [
  {
    scope: {
      paths: [
        ...["area-largest", "area-smallest", "young-population-share"].flatMap((metric) => [
          `/ranking/${metric}`,
          ...PREFS.map(({ slug }) => `/ranking/${metric}/${slug}`),
        ]),
        "/ranking/designated-city-rent",
        "/ranking/designated-city-population-growth",
      ],
    },
    publishedAt: "2026-12-07",
    evidence: "dpl_3rcrGZV8dbxuR4582o3LkryBA9GP / PR #288 / 全国・都道府県別ランキングの初回公開",
  },
  {
    scope: {
      paths: [
        "/",
        "/area/osaka/27227",
        "/area/tokyo/13209",
        "/ranking/aging-high/prefecture",
        "/ranking/aging-high/tokyo",
        "/ranking/fiscal-strong/hyogo",
        "/ranking/fiscal-strong/kanagawa",
        "/ranking/fiscal-strong/saitama",
        "/ranking/foreign-ratio-low",
        "/ranking/population-density",
        "/ranking/population-most/chiba",
        "/ranking/population-most/hyogo",
        "/ranking/population-most/okayama",
        "/ranking/population-most/osaka",
        "/ranking/population-most/saitama",
        "/ranking/rent-cheap",
        "/ranking/rent-cheap/ehime",
        "/ranking/rent-cheap/ibaraki",
        "/ranking/rent-cheap/miyagi",
        "/ranking/vacancy-high",
      ],
    },
    publishedAt: "2026-12-14",
    evidence: "dpl_2WkM3VXh7XwTnYY3dmXR3vEHs4xz / PR #291 / 検索意図に合わせた説明と導線",
  },
  {
    scope: {
      paths: [
        "/ranking/foreign-resident-growth",
        "/ranking/foreign-resident-growth-rate",
        "/ranking/foreign-student-elementary-ratio",
        "/ranking/foreign-student-junior-ratio",
      ],
    },
    publishedAt: "2026-12-20",
    evidence: "dpl_BLQPULqrKxg1MnC3L65kEdp3B1RD / PR #292 / Datasetの説明文",
  },
  {
    scope: {
      paths: [
        "/area/ehime/38201",
        "/area/hiroshima/34207",
        "/ranking/land-price-high/miyagi",
        "/ranking/population-most/shimane",
        "/ranking/population-most/shizuoka",
        "/ranking/population-most/tottori",
      ],
    },
    publishedAt: "2026-12-20",
    evidence: "dpl_9Y91yRtZH5oHsaADPL13JyuJdi2N / PR #294 / 地価と人口の本文・導線",
  },
];

const TEMPLATES = {
  municipality: /^\/area\/[^/]+\/\d{5}$/,
  prefectureHub: /^\/area\/[^/]+$/,
  mapHub: /^\/map\/[^/]+$/,
  nationalRanking: /^\/ranking\/[^/]+$/,
  prefRanking: /^\/ranking\/[^/]+\/(?!prefecture$)[^/]+$/,
  prefectureRanking: /^\/ranking\/[^/]+\/prefecture$/,
};

function affects(path: string, revision: PageRevision): boolean {
  return "paths" in revision.scope
    ? revision.scope.paths.includes(path)
    : TEMPLATES[revision.scope.template].test(path);
}

function publicationDate(revision: PageRevision, now: Date): Date | undefined {
  const raw = revision.publishedAt;
  if (!revision.evidence.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || raw > now.toISOString().slice(0, 10)) return undefined;
  const parsed = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw ? parsed : undefined;
}

/** 設定ミスをCIで検出する。出力時も不正な履歴は採用しない。 */
export function validatePageRevisions(revisions: readonly PageRevision[], now = new Date()): string[] {
  return revisions.flatMap((revision, index) => {
    const errors: string[] = [];
    if (!publicationDate(revision, now)) errors.push(`revision ${index}: 公開日または証跡が不正です`);
    if ("paths" in revision.scope) {
      if (!revision.scope.paths.length || revision.scope.paths.some((path) => !/^\/(?!\/)[^?#]*$/.test(path))) {
        errors.push(`revision ${index}: canonicalのパスを指定してください`);
      }
    }
    return errors;
  });
}

export function verifiedLastModified(path: string, revisions: readonly PageRevision[] = PAGE_REVISIONS, now = new Date()): Date | undefined {
  let latest: Date | undefined;
  for (const revision of revisions) {
    if (!affects(path, revision)) continue;
    const parsed = publicationDate(revision, now);
    if (parsed && (!latest || parsed > latest)) latest = parsed;
  }
  return latest;
}

export function revisionField(path: string): { lastModified: Date } | Record<string, never> {
  const date = verifiedLastModified(path);
  return date ? { lastModified: date } : {};
}
