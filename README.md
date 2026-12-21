# toeic-typing-app

React + Vite + TypeScript（デスクトップ基盤: Tauri v2 / Rust）製の英語タイピング学習アプリケーションです。

学習分野を **「単語」「熟語」の2択**（＋学習記録）に絞ったシンプルな構成で、**外部通信ゼロ（OS 標準フォントのみ）の完全オフライン動作** と **Docker によるワンコマンド起動（`127.0.0.1:1420` loopback 限定公開）** に対応しています。

- **GitHub Pages**: https://r4-ichi.github.io/toeic-typing-app/

---

## 1. 主な機能

### 画面・ジャンル構成
- **上部タブ**: **単語 (Words)** / **熟語 (Phrases)** / **記録 (Analytics)**
- **左上ジャンル切替**: **TOEIC ビジネス系** / **情報・IT 系**（プログラミング・Linux・開発などの専門用語）
- **右上テーマ切替**: **Light** / **Slate**（配色・フォント・文字サイズは `config/theme.yaml` で変更可能）

### 品詞対応
- `book`（名詞: 本 / 動詞: 予約する）、`work`（名詞: 仕事 / 動詞: 働く）のように、品詞によって意味が異なる単語は別問題として分割して出題します。
- タイピング画面のお題と記録タブの誤答履歴に、品詞ごとの色分けバッジ（名詞・動詞・形容詞など）を表示します。

### 開始画面（英和 / 和英の選択）
「単語」「熟語」タブを開くと 1px 実線区切りのシャープな開始画面が表示され、`[A]` 英和 / `[B]` 和英の2択から反転選択でスタートできます。

- **`[A]` 英和（英語 → 日本語）**
  - 英語のみを表示し、対応する日本語の意味をローマ字で入力して `Enter` で提出します。
  - ローマ字の揺れ（`si`/`shi`, `ti`/`chi`, `tu`/`tsu`, `nn`/`n` など）・複数別解・リアルタイムかな変換プレビューに対応しています。
- **`[B]` 和英（日本語 → 英語）**
  - 日本語の意味のみを表示し、伏せ字（`_`）枠へ英語を自力で入力して `Enter` で提出します。
  - 誤提出時は1文字ごとのネタバレ表示をせず、入力を自動で全消去して最初から打ち直せます。

### キーボード操作
| 画面 | キー | 動作 |
|---|---|---|
| 開始画面 | `←` / `→`（または `A` / `B`, `1` / `2`） | 英和 / 和英の切り替え |
| 開始画面 | `Enter` | 選択したモードでスタート |
| プレイ中 | `Enter` | 回答を提出（不正解時は入力を自動クリア） |
| プレイ中 | `Tab` | ヒントの表示 / 非表示を切り替え |
| プレイ中 | `Backspace` / `Ctrl + Backspace` | 入力の修正（誤提出とは別計測） |
| プレイ中 | `Esc` | 最初からやり直す |
| 完了画面 | `Enter` / `Esc` | 次のセットへ / もう一度挑戦 |

### 学習記録（記録タブ）
- 記録画面は根底から再設計するため、現在はタブ枠のみを残して一時的にプレースホルダー表示にしています（実装予定ディレクトリ: `toeic-typing-app/src/components/records/`）。
- セッション履歴・誤答ログ自体はブラウザの `localStorage` に引き続き自動保存されています。

---

## 2. 起動方法

### ① Docker で起動（推奨）

開発用・実行用として `Dockerfile.app` と `compose.yaml` を用意しています。ホスト側のポートは **`127.0.0.1:1420`（loopback のみ）** に固定されており、外部ネットワークへは公開されません。

#### 開発版で起動（HMR 対応）
初回や依存パッケージ変更時はイメージをビルドして起動します。
```bash
just up-build
# または: docker compose up --build
```
一度ビルドした後は、ビルドなしでオフラインでも即起動できます。
```bash
just up
# または: docker compose up
```
起動後、ブラウザで `http://127.0.0.1:1420/` にアクセスします。

#### 本番ビルド済み版で起動（軽量 Nginx）
```bash
just docker-prod
# または: docker compose --profile prod up --build app-prod
```
起動後、ブラウザで `http://127.0.0.1:1420/` にアクセスします。

#### コンテナの停止・削除
```bash
just down
# または: docker compose down
```

> **Dockerfile の役割分担**
> - `Dockerfile.app`: ローカル開発（Vite HMR）・本番静的配信（Nginx）用のマルチステージ Dockerfile
> - `Dockerfile`: GitHub Actions CI の Tauri ビルド専用（GHCR イメージタグのハッシュ計算対象）

---

### ② ローカル環境で直接起動

#### 初回環境構築（依存ツールの自動導入）
```bash
./setup.sh
```
不足しているツール（Rust/Cargo, Node.js, pnpm, just, Tauri 向け OS パッケージ）のみを導入します。

#### Web ブラウザ版 / デスクトップ版で起動
```bash
just dev          # Web ブラウザ版 (http://127.0.0.1:1420/)
just dev-desktop  # Tauri デスクトップ版 (alias: just dev-tauri)
```
※ ホスト直起動時も `127.0.0.1`（loopback）のみで待ち受けます。

---

## 3. 主な `just` コマンド一覧

リポジトリルートで `just` を実行すると全コマンド一覧が表示されます。

| コマンド | 説明 |
|---|---|
| `just up` / `just docker-up` | Docker 開発サーバーを既存イメージから起動（オフライン可 / `127.0.0.1:1420`） |
| `just up-build` / `just docker-up-build` | Docker イメージを再ビルドして開発サーバーを起動 |
| `just down` / `just docker-down` | Docker コンテナを停止・削除 |
| `just docker-prod` | Docker で本番ビルド済み Nginx 版を起動（`127.0.0.1:1420`） |
| `just docker-build` | Docker イメージのみビルド |
| `just dev` | Web ブラウザ向けにローカル開発サーバーを起動（`pnpm dev`） |
| `just dev-desktop` / `just dev-tauri` | デスクトップアプリとしてローカル開発起動（`pnpm tauri dev`） |
| `just build` | Web フロントエンドをビルド（`tsc && vite build`） |
| `just build-tauri` | Tauri デスクトップアプリをビルド（`pnpm tauri build --no-bundle`） |
| `just build-all` | フロントエンドと Tauri の両方をビルド |
| `just lint` | 静的解析（TypeScript 型チェック + Rust fmt & clippy） |
| `just lint-ts` | TypeScript の型チェック（`tsc --noEmit`） |
| `just lint-rust` | Rust のフォーマット検証と静的解析（`cargo fmt` & `clippy`） |
| `just test` / `just test-rust` | Rust のユニットテスト実行（`cargo nextest`） |
| `just check` / `just ci` | CI と同等の完全検証（lint, test, Tauri ビルド） |
| `just install` | フロントエンド依存パッケージをインストール（`pnpm install`） |
| `just clean` | `node_modules` / `dist` / `src-tauri/target` を削除 |

---

## 4. リポジトリ構成

```text
.
├── LICENSE                          # ソースコード用ライセンス (MIT)
├── DATA_LICENSE.md                  # 教材データ用ライセンス (CC BY-SA 4.0)
├── Dockerfile.app                   # ローカル開発・本番配信用 Dockerfile
├── compose.yaml                     # Docker Compose 設定 (127.0.0.1:1420 限定公開)
├── .dockerignore                    # Docker ビルドコンテキスト除外設定
├── Dockerfile                       # CI (GitHub Actions) の Tauri ビルド専用
├── .github/workflows/
│   ├── ci.yml                       # CI ワークフロー
│   └── deploy-pages.yml             # GitHub Pages 自動デプロイ
├── config/
│   └── theme.yaml                   # フォント・文字サイズ・配色テーマ設定
├── user-data/                       # ローカル個人教材置き場 (.gitignore / .dockerignore 除外)
│   └── sample-words.csv             # CSV 書式サンプル (これのみ Git 追跡)
├── justfile                         # 開発・Docker・ビルド・検証タスク定義
├── setup.sh                         # ローカル初回環境構築スクリプト
└── toeic-typing-app/
    ├── vite.config.ts               # Vite 設定 (直起動 127.0.0.1 / Docker 内 0.0.0.0 / VITE_BASE_PATH)
    ├── src/
    │   ├── App.tsx                    # ヘッダー・ジャンル/タブ切替・永続化
    │   ├── App.css                    # ヘッダー・全体レイアウトスタイル
    │   ├── types/
    │   │   └── typing.ts              # 共通型・定数・ヘルパー
    │   ├── components/
    │   │   ├── typing/
    │   │   │   ├── TypingSession.tsx  # 3画面の切り替え・セット管理
    │   │   │   ├── StartScreen.tsx    # 開始画面（[A]/[B]反転選択・専用CSS/キー処理）
    │   │   │   ├── PlayScreen.tsx     # 回答画面（Enter提出・ヒント・BS分離・専用CSS/キー処理）
    │   │   │   └── ResultScreen.tsx   # 結果画面（WPM推移SVG・精度・専用CSS/キー処理）
    │   │   └── records/
    │   │       └── .gitkeep           # 記録画面の再設計用ディレクトリ
    │   ├── data/
    │   │   └── practicalTexts.ts      # 教材データ（単語/熟語・品詞・かな正解候補）
    │   └── utils/
    │       ├── importTexts.ts         # CSV / JSON パーサー（再利用用）
    │       └── romaji.ts              # ローマ字揺れ判定・別解照合・かなプレビュー変換
    └── src-tauri/                   # Tauri v2 (Rust) バックエンド設定・ソース
```

---

## 5. オフライン動作について

- 外部 CDN への通信を一切行わない構成になっており、**完全オフラインで動作します**。
- フォントは OS 標準のシステムフォント（サンセリフ / 等幅）のみを利用します（`config/theme.yaml` の `typography.fonts` で変更可能）。
- Docker も初回のみ `just up-build`（または `just docker-build`）でイメージを作成すれば、以降は `just up` で通信・ビルドなしに起動できます。

---

## 6. GitHub Pages デプロイ

`.github/workflows/deploy-pages.yml` により、`main` ブランチへの push（または Actions タブからの手動実行）で自動ビルド・デプロイされます。

- **公開 URL**: https://r4-ichi.github.io/toeic-typing-app/
- **初回設定手順**:
  1. GitHub リポジトリの **Settings → Pages** を開く。
  2. **Build and deployment → Source** を **GitHub Actions** に変更する。
  3. `main` ブランチへ push（または **Actions → Deploy to GitHub Pages → Run workflow**）で公開されます。

---

## 7. ライセンス・権利表記

### 本プロジェクトのライセンス（分離管理）

| 対象 | ライセンス | 詳細 |
|---|---|---|
| **ソースコード・ドキュメント**（`src/data/` を除く） | MIT License | [LICENSE](./LICENSE) |
| **教材データ**（`toeic-typing-app/src/data/`・`user-data/sample-words.csv`） | CC BY-SA 4.0 | [DATA_LICENSE.md](./DATA_LICENSE.md) |

### 主要オープンソースソフトウェア

| ソフトウェア / ライブラリ | 権利者 | ライセンス |
|---|---|---|
| **Tauri (v2)** | The Tauri Programme in The Commons Conservancy | MIT License / Apache License 2.0 |
| **React / React DOM** | Meta Platforms, Inc. and affiliates | MIT License |
| **Vite** | Yuxi (Evan) You & Vite Contributors | MIT License |
| **TypeScript** | Microsoft Corporation | Apache License 2.0 |

---

## 免責事項 / Disclaimer

### 日本語
- **商標について**: TOEIC is a registered trademark of Educational Testing Service (ETS) in the United States and other countries. 本プロジェクトは個人が独自に開発した非公式の学習ツールであり、Educational Testing Service（ETS）および一般財団法人 国際ビジネスコミュニケーション協会（IIBC）による検討、公認、推奨、承認、後援、その他の提携関係はありません。
- **コンテンツの権利について**: 本リポジトリには、公式問題集や市販の参考書などの著作権を侵害するテキスト・音声データは一切含まれていません。学習用データは自作の例文、またはパブリックドメイン・オープンライセンスのデータのみを使用します。
- **責任の制限**: 本ソフトウェアの利用によって生じた直接的・間接的な損害について、開発者は一切の責任を負いません。

### English
- **Trademark Notice**: TOEIC is a registered trademark of Educational Testing Service (ETS) in the United States and other countries. This project is an independent, unofficial study tool and is not reviewed, endorsed, sponsored, approved by, or affiliated with Educational Testing Service (ETS) or IIBC.
- **Copyrighted Materials**: This repository does not contain any copyrighted materials, including questions, texts, or audio from official test materials or commercial textbooks. All practice contents are either original or public domain/open-licensed.
- **Limitation of Liability**: The software is provided "as is", without warranty of any kind. The author shall not be held liable for any damages or issues arising from the use of this software.
