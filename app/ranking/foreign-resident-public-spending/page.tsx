import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import Link from '@/components/SiteLink';
import {
  FOREIGN_RESIDENT_SPENDING,
  HAMAMATSU_SPENDING,
  WELFARE_HOUSEHOLDS,
  WELFARE_MEDICAL_COSTS,
} from '@/lib/foreignResidentSpending';
import { absoluteUrl, SITE } from '@/lib/site';
import '@/app/league.css';
import '@/components/foreign-resident-issues/foreign-rankings.css';
import styles from './table.module.css';

const { path, title, description } = FOREIGN_RESIDENT_SPENDING;
const url = absoluteUrl(path);

export const metadata: Metadata = {
  title: `${title}｜${SITE.name}`,
  description,
  alternates: { canonical: url },
  openGraph: { type: 'website', title, description, url, siteName: SITE.name, locale: SITE.locale },
};

const number = new Intl.NumberFormat('ja-JP');
const signedNumber = new Intl.NumberFormat('ja-JP', { signDisplay: 'exceptZero' });
const percent = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 2 });
const yen = (value: number) => `${number.format(value)}円`;

function TableScroll({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="fr-rank-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className={`fr-rank-table ${styles.table}`}>{children}</table>
    </div>
  );
}

export default function ForeignResidentPublicSpendingPage() {
  const welfare = WELFARE_HOUSEHOLDS;
  const remainingHouseholds = welfare.total - welfare.nonJapaneseHead;
  const nationalityRanking = [...welfare.namedNationalities].sort((a, b) => b.households - a.households);
  const hamamatsu = HAMAMATSU_SPENDING;
  const medical = WELFARE_MEDICAL_COSTS;

  return (
    <PageShell innerClassName="rk-root fr-rank-root" trail={[
      { name: SITE.name, href: '/' },
      { name: 'ランキング', href: '/ranking' },
      { name: title },
    ]}>
      <header className="rk-hero rk-hero-compact">
        <h1 className="rk-title">{title}</h1>
        <p className="rk-lead">
          外国人受け入れに公費はいくら使われ、どんな実績が報告されているのでしょうか。
          浜松市の決算と、全国の生活保護の公表統計をもとに確認します。
        </p>
      </header>

      <section className="rk-section" aria-labelledby="hamamatsu-heading">
        <h2 className="rk-h2" id="hamamatsu-heading">浜松市の決算額と利用実績</h2>
        <TableScroll label="浜松市の事業決算">
          <caption>事業別決算額</caption>
          <thead>
            <tr><th scope="col">事業</th><th scope="col">{hamamatsu.period}</th><th scope="col">{hamamatsu.previousPeriod}</th><th scope="col">増減</th></tr>
          </thead>
          <tbody>
            {hamamatsu.programs.map(({ name, currentYen, previousYen }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td className="fr-rank-value">{yen(currentYen)}</td>
                <td>{yen(previousYen)}</td>
                <td>{signedNumber.format(currentYen - previousYen)}円</td>
              </tr>
            ))}
          </tbody>
        </TableScroll>
        <TableScroll label="浜松市の利用実績">
          <caption>市の実績報告書に記載された利用状況</caption>
          <thead>
            <tr><th scope="col">指標</th><th scope="col">{hamamatsu.period}</th><th scope="col">{hamamatsu.previousPeriod}</th><th scope="col">増減</th></tr>
          </thead>
          <tbody>
            {hamamatsu.activities.map(({ name, current, previous }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{number.format(current)}人</td>
                <td>{number.format(previous)}人</td>
                <td>{signedNumber.format(current - previous)}人</td>
              </tr>
            ))}
          </tbody>
        </TableScroll>
        <p>
          多文化共生センターでは決算額が増え、報告上の利用者数は減りました。増額の妥当性を判断するには、
          相談・情報提供・研修など業務別の費用と、利用後の成果も確認する必要があります。
          決算額には事業に使った財源全体が含まれます。
        </p>
        <p><a href={hamamatsu.source}>浜松市「令和7年度決算に係る主要な施策の実績報告書」</a></p>
        <p className="fr-rank-note">
          国の相談窓口向け交付金は、2026年4月7日現在の交付決定額が公表されています。
          交付決定額と自治体の決算額は、集計範囲と金額の性質が異なります。
          <a href="https://www.moj.go.jp/isa/support/coexistence/nyuukokukanri02_00039.html">入管庁の交付先・交付決定額一覧</a>
        </p>
      </section>

      <section className="rk-section" aria-labelledby="welfare-heading">
        <h2 className="rk-h2" id="welfare-heading">生活保護を受ける世帯を世帯主の国籍で比較</h2>
        <p className="fr-rank-period">{welfare.period}時点・速報値 ／ {welfare.published}公表</p>
        <TableScroll label="全国の被保護世帯の構成">
          <caption>全国の被保護世帯数</caption>
          <thead>
            <tr><th scope="col">世帯主の区分</th><th scope="col">被保護世帯数</th><th scope="col">総数に占める割合</th></tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">日本国籍の世帯主に相当する世帯（差し引き）</th>
              <td className="fr-rank-value">{number.format(remainingHouseholds)}</td>
              <td>{percent.format(remainingHouseholds / welfare.total)}</td>
            </tr>
            <tr>
              <th scope="row">世帯主が日本国籍を有しない世帯</th>
              <td className="fr-rank-value">{number.format(welfare.nonJapaneseHead)}</td>
              <td>{percent.format(welfare.nonJapaneseHead / welfare.total)}</td>
            </tr>
          </tbody>
          <tfoot><tr><th scope="row">全国総数</th><td>{number.format(welfare.total)}</td><td>100%</td></tr></tfoot>
        </TableScroll>
        <p>
          日本国籍の世帯主に相当する世帯数は、表1の全国総数から表3の総数を引いた値です。
          一つの世帯に異なる国籍の人がいる場合も、世帯主の区分で数えます。
          割合の分母は全国の被保護世帯数です。
        </p>

        <h3>日本以外の国籍別ランキング</h3>
        <TableScroll label="公表された国籍別の被保護世帯数">
          <caption>世帯主の個別公表区分を被保護世帯数の多い順に表示</caption>
          <thead>
            <tr><th scope="col">順位</th><th scope="col">世帯主の国籍（原表の区分）</th><th scope="col">被保護世帯数</th></tr>
          </thead>
          <tbody>
            {nationalityRanking.map(({ name, households }, index) => (
              <tr key={name}><td>{index + 1}</td><th scope="row">{name}</th><td className="fr-rank-value">{number.format(households)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            {welfare.otherGroups.map(({ name, households }) => (
              <tr key={name}><td>―</td><th scope="row">{name}</th><td>{number.format(households)}</td></tr>
            ))}
          </tfoot>
        </TableScroll>
        <p className="fr-rank-note">
          合算区分の「ブラジル以外の中南米」と「その他」は順位から外しています。
          各国籍の全世帯数を分母にした受給率や、世帯員個人の国籍別の受給額・受給者数は、この表からは算出できません。
        </p>
        <ul>
          <li><a href={welfare.totalsSource}>厚生労働省 被保護者調査（年次速報）表1 被保護世帯数・被保護人員数</a></li>
          <li><a href={welfare.nationalitySource}>厚生労働省 被保護者調査（年次速報）表3 世帯主の国籍別被保護世帯数</a></li>
        </ul>
      </section>

      <section className="rk-section" aria-labelledby="medical-heading">
        <h2 className="rk-h2" id="medical-heading">生活保護の医療扶助で確認できる支払額</h2>
        <p className="fr-rank-period">{medical.period}の単発調査 ／ {medical.published}公表</p>
        <TableScroll label="医療扶助の総額と被保護人員1人あたりの額">
          <caption>厚生労働省の全国比較</caption>
          <thead>
            <tr><th scope="col">集計対象</th><th scope="col">医療扶助の総額</th><th scope="col">被保護人員1人あたり</th></tr>
          </thead>
          <tbody>
            {medical.groups.map(({ name, totalYen, yenPerPerson }) => (
              <tr key={name}><th scope="row">{name}</th><td>{yen(totalYen)}</td><td>{yen(yenPerPerson)}</td></tr>
            ))}
          </tbody>
        </TableScroll>
        <p>
          全被保護世帯には、世帯主が日本国籍を有しない世帯も含まれます。
          1人あたりの額は各区分の被保護人員全体を分母とした値です。
          調査は1か月分のため、年度額や現在の支出水準を示すものではありません。
        </p>
        <p><a href={medical.source}>厚生労働省 世帯主が日本の国籍を有しない被保護世帯における医療扶助額等調査</a></p>
      </section>

      <nav className="rk-footnav" aria-label="関連リンク">
        <Link href="/ranking">ランキング一覧</Link>
        <Link href="/map/foreign-resident-issues">外国人住民・教育環境マップ</Link>
      </nav>
    </PageShell>
  );
}
