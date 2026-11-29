export const FOREIGN_RESIDENT_SPENDING = {
  path: '/ranking/foreign-resident-public-spending',
  title: '外国人受け入れにかかる公費と生活保護',
  description: '浜松市の事業別決算と利用実績、生活保護を受ける世帯の世帯主の国籍別内訳を、公表資料で比較します。',
} as const;

// 厚生労働省「令和7年度被保護者調査（年次調査）速報」表1・表3。全国、同一基準日。
export const WELFARE_HOUSEHOLDS = {
  period: '2025年7月末',
  published: '2026年7月22日',
  total: 1_622_998,
  nonJapaneseHead: 45_864,
  totalsSource: 'https://www.e-stat.go.jp/stat-search/files?layout=dataset&stat_infid=000040478371',
  nationalitySource: 'https://www.e-stat.go.jp/stat-search/files?layout=dataset&stat_infid=000040478373',
  namedNationalities: [
    { name: '韓国または朝鮮', households: 27_065 },
    { name: '中国', households: 6_338 },
    { name: 'フィリピン', households: 5_161 },
    { name: 'ベトナム', households: 633 },
    { name: 'カンボジア', households: 77 },
    { name: 'アメリカ合衆国', households: 222 },
    { name: 'ブラジル', households: 2_321 },
  ],
  otherGroups: [
    { name: 'ブラジル以外の中南米', households: 1_303 },
    { name: 'その他', households: 2_744 },
  ],
} as const;

export const HAMAMATSU_SPENDING = {
  period: '2025年度',
  previousPeriod: '2024年度',
  source: 'https://www.city.hamamatsu.shizuoka.jp/documents/175666/o_r089tgian.pdf#page=27',
  programs: [
    { name: '多文化共生センター運営事業', currentYen: 77_297_000, previousYen: 73_384_080 },
    { name: '外国人学習支援センター運営事業', currentYen: 116_229_469, previousYen: 127_788_600 },
  ],
  activities: [
    { name: '多文化共生センターの利用者数', current: 16_637, previous: 18_815 },
    { name: '外国人学習支援センターの講座受講者数', current: 12_307, previous: 10_990 },
  ],
} as const;

// 厚生労働省「世帯主が日本の国籍を有しない被保護世帯における医療扶助額等調査」参考表。
export const WELFARE_MEDICAL_COSTS = {
  period: '2023年7月（1か月）',
  published: '2025年8月27日',
  source: 'https://www.e-stat.go.jp/stat-search/files?layout=dataset&stat_infid=000040308225',
  groups: [
    { name: '全被保護世帯', totalYen: 158_811_913_012, yenPerPerson: 79_830 },
    { name: '世帯主が日本国籍を有しない世帯', totalYen: 3_769_924_451, yenPerPerson: 59_325 },
  ],
} as const;
