import type { Analysis } from "@/supabase/functions/_shared/validation"
import styles from "@/app/wardrobe/wardrobe-lab.module.css"

const categoryLabels: Record<Analysis["category"], string> = {
  tops: "トップス", bottoms: "ボトムス", shoes: "シューズ", outerwear: "アウター",
  dresses: "ワンピース", accessories: "アクセサリー", other: "その他",
}
const seasonLabels: Record<string, string> = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" }
const occasionLabels: Record<string, string> = {
  casual: "カジュアル", office: "オフィス", date: "デート", formal: "フォーマル",
}

function Tags({ values, labels }: { values: string[]; labels: Record<string, string> }) {
  if (!values.length) return <span className={styles.mutedValue}>指定なし</span>
  return <div className={styles.tags}>{values.map((value, index) => (
    <span key={`${value}-${index}`} className={styles.tag}>{labels[value] ?? value}</span>
  ))}</div>
}

export default function WardrobeAnalysisResult({
  analysis, savedName, working, hasFile,
}: {
  analysis: Analysis | null
  savedName?: string
  working: boolean
  hasFile: boolean
}) {
  return (
    <section id="analysis-result" className={`${styles.panel} ${styles.resultPanel}`} aria-labelledby="analysis-heading">
      <div className={styles.panelHeading}>
        <div><span className={styles.stepNumber}>03 / OUTPUT</span><h2 id="analysis-heading">解析結果</h2></div>
        <span className={styles.panelHint}>GEMINI / SERVER-SIDE</span>
      </div>
      {analysis ? (
        <div>
          <p className={styles.savedBadge} role="status">✓ ワードローブに保存済み</p>
          <div className={styles.resultHero}>
            <div>
              <p className={styles.resultCaption}>DETECTED GARMENT</p>
              <h3>{analysis.sub_category || categoryLabels[analysis.category]}</h3>
              <span className={styles.categoryPill}>{categoryLabels[analysis.category]}</span>
              {savedName && savedName !== analysis.sub_category && (
                <p className={styles.savedName}>保存名：{savedName}</p>
              )}
            </div>
            <div className={styles.confidence}>
              <span>{analysis.ai_confidence}%</span><small>参考スコア *</small>
            </div>
          </div>
          <div className={styles.resultBlock}>
            <h4>COLOR PALETTE</h4>
            {analysis.colors.length ? <div className={styles.colors}>{analysis.colors.map((color, index) => (
              <span className={styles.colorChip} key={`${color.hex}-${index}`}>
                <span className={styles.swatch} style={{ backgroundColor: color.hex }} />
                <span>{color.name || "色"}</span><span className={styles.hex}>{color.hex.toUpperCase()}</span>
              </span>
            ))}</div> : <span className={styles.mutedValue}>色の指定なし</span>}
          </div>
          <div className={styles.resultBlock}>
            <h4>SEASON</h4><Tags values={analysis.season} labels={seasonLabels} />
          </div>
          <div className={styles.resultBlock}>
            <h4>OCCASION</h4><Tags values={analysis.occasion_tags} labels={occasionLabels} />
          </div>
          <details className={styles.jsonDetails}>
            <summary>生のJSONを見る</summary><pre>{JSON.stringify(analysis, null, 2)}</pre>
          </details>
          <p className={styles.scoreNote}>* AIが返した参考値です。判定の正確さを保証する確率ではありません。</p>
        </div>
      ) : (
        <div className={styles.resultEmpty} role="status">
          <div className={`${styles.emptyArt} ${working ? styles.working : ""}`} aria-hidden="true"><span>✳</span><i /></div>
          <p>{working ? "画像を解析・保存しています…" : hasFile ? "画像の準備ができました" : "まだ解析結果はありません"}</p>
          <small>{working ? "完了までこの画面を開いたままお待ちください。" :
            hasFile ? "「AI解析して保存」を押すと、解析結果がここに表示されます。" :
            "画像を選ぶと、AIの読み取り結果がここに表示されます。"}</small>
        </div>
      )}
    </section>
  )
}
