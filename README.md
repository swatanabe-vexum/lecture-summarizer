# LectureScribe AI (講義文字起こし & 要約アシスタント)

アップロードした音声ファイルから、Google Gemini 3.5 API を使用して「文字起こし全文」「要約」「重要ポイント」を1画面で自動生成する、スマホ対応のSPA（シングルページアプリケーション）です。

バックエンドを介さず、お使いのブラウザから直接APIを叩くため、APIキーが外部サーバーに送信されることなく安全に動作します。

---

## 🌟 特徴
- **スマホ完全対応 (レスポンシブ)**: Tailwind CSS を採用した美しいグラスモーフィズムデザイン。
- **安心のローカルセキュリティ**: APIキーはブラウザの `localStorage` にのみ保存されます。
- **高速 ＆ 軽量設計**: バンドルサイズを極限まで削減（約211KB）。CORSエラーやSDKのバグを回避するため、標準の `fetch` を使用してAPIと直接通信します。
- **構造化出力 (Structured Outputs)**: スキーマ定義を適用し、Geminiから直接高精度なJSONデータとして「文字起こし」「要約」「要点」を取得。

---

## 🚀 クイックスタート

### 1. 依存関係のインストール
プロジェクトルートで以下を実行します。
```bash
npm install
```

### 2. ローカル開発サーバーの起動
```bash
npm run dev
```
起動後、ブラウザで [http://localhost:5173](http://localhost:5173) を開きます。

### 3. ビルド（製品化）
```bash
npm run build
```
ビルドが完了すると `dist` フォルダに出力されます。

---

## 📱 スマホで動かす手順 (同じWi-Fiルーターに接続している場合)

1. PCと同じWi-Fiにスマホを接続します。
2. PCのターミナルで外部アクセスを許可して起動します。
   ```bash
   npm run dev -- --host
   ```
3. 起動ログに表示される `Network:` のアドレス（例: `http://192.168.11.6:5173/`）に、スマホのブラウザからアクセスします。

---

## ☁️ インターネットへの一般公開方法 (Vercelデプロイ)
静的ファイル（SPA）のみで構成されているため、Vercelなどのホスティングサービスへ無料で数分で公開可能です。

1. このプロジェクトを GitHub にプッシュします。
2. [Vercel](https://vercel.com/) にGitHubアカウントでログインします。
3. リポジトリをインポートし、フレームワーク設定を「Vite」のまま **「Deploy」** をクリックします。
4. 自動で HTTPS 対応のURL（`https://xxx.vercel.app`）が発行されます。

> [!NOTE]
> スマホのセキュリティ制限上、クリップボードへのコピー機能（`navigator.clipboard`）を動作させるには **HTTPS通信（または localhost）が必須**です。Vercelなどにデプロイすると、自動でHTTPSになるため正常にコピー機能が動きます。

---

## 📂 ドキュメント一覧 (docs/)
より詳細な仕様や設計の記録は `docs` フォルダに格納されています。

- 📋 **[仕様書 (SPEC.md)](file:///c:/Users/watch/.gemini/antigravity-ide/scratch/lecture-summarizer/docs/SPEC.md)**: アプリケーションの動作要件とデザイン基準。
- 📝 **[API仕様・接続ノート (API_NOTES.md)](file:///c:/Users/watch/.gemini/antigravity-ide/scratch/lecture-summarizer/docs/API_NOTES.md)**: `gemini-3.5-flash` のクォータ制限とCORS/SDK制限の回避策について。
- 🧪 **[テスト仕様・ケース書 (TESTCASES.md)](file:///c:/Users/watch/.gemini/antigravity-ide/scratch/lecture-summarizer/docs/TESTCASES.md)**: 正常系テストやエラー制限（429）発生時のテスト手順。
- 📈 **[開発ステータス・詰まりの記録 (STATUS.md)](file:///c:/Users/watch/.gemini/antigravity-ide/scratch/lecture-summarizer/docs/STATUS.md)**: 開発進捗と、エラー解決（404/CORS/429/行数オーバー）の解決経緯のログ。
- 🤖 **[プロンプト・Schema仕様書 (PROMPTS.md)](file:///c:/Users/watch/.gemini/antigravity-ide/scratch/lecture-summarizer/docs/PROMPTS.md)**: 送信している重要指示プロンプトおよび Structured Outputs 用の型定義。
