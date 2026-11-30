export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold text-center mb-4">stylistai</h1>
      <p className="text-center mb-8 max-w-xl">
        Atricent を逆エンジニアリングし、Superpower モードで 0 から構築する
        AI パーソナルスタイリスト × デジタルワードローブ アプリ。
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
        <div className="p-4 border rounded-2xl">
          <h3 className="font-semibold mb-2">AI パーソナルスタイリスト</h3>
          <p className="text-sm">
            チャットでコーデ相談。ワードローブから自動組み立て。
          </p>
        </div>
        <div className="p-4 border rounded-2xl">
          <h3 className="font-semibold mb-2">デジタルワードローブ</h3>
          <p className="text-sm">
            写真アップロードで AI が自動分類・タグ付け・価値トラッキング。
          </p>
        </div>
        <div className="p-4 border rounded-2xl">
          <h3 className="font-semibold mb-2">バーチャルトライオン</h3>
          <p className="text-sm">
            自分の写真にコーデを合成。購入前のフィット不安を解消。
          </p>
        </div>
      </div>
      <p className="mt-8 text-xs text-muted-foreground">
        設計書:
        docs/ATRICENT_REVERSE_ENGINEERING_AND_SUPERPOWER_DESIGN.md
      </p>
    </div>
  );
}
