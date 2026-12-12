<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# KurashiMap 開発ガイド

KurashiMap は公的統計などの実データで市区町村を比較するサービスです。Next.js App Router、TypeScript、MapLibre GL を使い、自治体の詳細ページは静的生成します。対象は全47都道府県で、政令市の行政区も収録しています。

## セットアップと検証

- 作業を始める前に `git status --short` で既存の差分を確認し、依頼に関係するファイルを変更します。
- Node.js の対応範囲は `package.json` の `engines` を参照してください。ローカル開発の既定は CI と同じ 22 系です。nvm を使う場合は `nvm install` で `.nvmrc` のバージョンを導入できます。
- 新しいチェックアウトでは `npm ci` を実行します。`postinstall` が MapLibre のワーカーを `public/vendor/` に生成します。
- `npm run dev` で起動します（既定は `http://localhost:3000`）。通常の閲覧・ビルドに API キーは不要です。データ取得や分析で認証が必要な場合の変数名は `.env.example` と対象スクリプトを参照してください。

| 変更内容 | 検証コマンド |
| --- | --- |
| TypeScript やアプリの変更 | `npm run typecheck`、`npm run lint` |
| ロジックや表示の変更 | `npm test -- tests/lib/rentColor.test.ts` のように関連テストを先に実行し、必要に応じて `npm test` |
| 都道府県別の自治体データやスキーマの変更 | `node scripts/validate-data.mjs`。電気料金プランは `npm test -- tests/lib/denkiPlans.test.ts` |
| ルーティング、静的生成、ビルド設定の変更 | `npm run build` |

CI の検証内容は [`.github/workflows/test.yml`](.github/workflows/test.yml) を参照してください。Vitest の既定環境は Node.js です。DOM が必要なテストは既存の `// @vitest-environment jsdom` を使い、マッチャの共通設定は `tests/setup.ts` を参照してください。`npm run typecheck` の対象から `tests/` は除外されています。

## 実装の入口と設計上の約束

- `app/` はページと Route Handler、`components/` は UI、`lib/` はデータの読み込みと計算、`tests/` は検証です。`@/` はリポジトリルートを指します。
- 地図とトップの検索には `MuniSummary[]` を渡します。選択した自治体の `Municipality` は `/api/muni/[code]` から1件ずつ取得します。型は `lib/types.ts`、都道府県ごとの読み込みは `lib/prefs.ts` と `lib/metrics.ts` を使います。
- 地図の塗り分け、凡例、表示形式は `lib/mapMetrics.ts` に集約されています。家賃の色のしきい値は `lib/rentColor.ts` にあります。指標別の地図ハブは `lib/siteNav.ts` の `MAP_HUBS` に定義されています。汎用地図を開く導線には `/map` を使います。
- `components/MapView.tsx` は全国の輪郭を読み込み、県別の GeoJSON は表示範囲に応じて取得します。地図を変更したら対象の操作をデスクトップとモバイルで確認します。自治体詳細は `app/area/[pref]/[city]/page.tsx` です。
- `lib/prefs.ts` と `scripts/_lib/prefs.mjs` の共通項目は同期させます。`tests/lib/prefs.test.ts` が両者を検証します。

## データと運用

- 欠損値は既存の `source` と判定ヘルパーで「データなし」「対象外」「区別非公表」などを表示します。実測の 0 件と未収録を区別し、欠損を推計や仮の値で埋めないでください。
- 家賃は `hasRent`、地価は `hasLandPrice`、待機児童は `isWaitlistDisclosed`、災害と生活インフラは `isHazardEvaluated` と `isAmenitiesCounted`、外国人住民は `hasForeignData` と `foreignRatioPct`、指定緊急避難場所は `hasShelterData` を再利用します。外国人住民の人口比は収録した総数から算出します。
- `lib/types.ts` の型、データスキーマ、家賃の色のしきい値は既存の表示や生成処理と共通の契約です。変更が必要な場合は影響する読み込み、生成、表示、テストを確認します。治安・犯罪データはサイトの方針で扱いません。
- `scripts/` で `data/` の統計や `public/` の地理データを更新する場合は、[`docs/data-update.md`](docs/data-update.md) で出典、基準時点、再生成手順を確認してください。新しい指標やページ種別を追加する前に、[`docs/new-metric-criteria.md`](docs/new-metric-criteria.md) の採用基準を確認します。
- API キーやトークンはサーバー側と取得スクリプトで扱い、クライアント、コミット、ログに出さないでください。データ更新ジョブやデプロイを実行する場合は、対象環境と書き込み先を確認します。
- Vercel の Git 連携による自動デプロイは `vercel.json` で無効化されています。プレビューをデプロイする場合は [`.github/workflows/deploy-preview.yml`](.github/workflows/deploy-preview.yml) の手動実行を使います。
