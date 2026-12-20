# toeic-typing-app

フロントエンドに React + Vite + TypeScript、デスクトップ基盤に Tauri v2 (Rust) を採用した英語タイピング学習アプリケーションです。

Docker によるワンコマンド起動（`127.0.0.1:1420` loopback 限定公開）を基本運用とし、ローカルでの直接起動や Tauri デスクトップ起動にも対応しています。外部通信ゼロ（OS 標準フォント利用）で完全オフライン動作します。

---

## 1. 主な機能

### 分野・ジャンル・テーマ構成
- **上部タブ**: **単語 (Words)** / **熟語 (Phrases)** / **記録 (Analytics)**
- **左上ジャンル切替**: **TOEIC ビジネス系** / **Linux 系**
- **右上テーマ切替**: **Light** / **Slate**（配色・フォント・文字サイズは `config/theme.yaml` でカスタマイズ可能）

### 品詞対応
- `book`（名詞: 本 / 動詞: 予約する）、`work`（名詞: 仕事 / 動詞: 働く）のように、品詞によって意味が異なる単語は別問題として分割して収録しています。
- タイピング画面のお題および記録タブの誤答履歴に、品詞ごとの色分けバッジ（名詞・動詞など）を表示します。

### タイピング開始画面（英和 / 和英の選択）
「単語」「熟語」タブを開くと開始画面が表示され、以下の2つの出題形式を選んでスタートできます。

- **英和（英語 → 日本語）**
  - 英語のみを表示し、対応する日本語の意味をローマ字で入力して `Enter` で提出します。
  - ローマ字の揺れ（`si`/`shi`, `ti`/`chi`, `tu`/`tsu`, `nn`/`n` など）・複数別解・リアルタイムかな変換プレビューに対応しています。
- **和英（日本語 → 英語）**
  - 日本語の意味のみを表示し、伏せ字（`_`）枠へ英語を自力で入力して `Enter` で提出します。
  - 誤提出時には文字ごとの正誤をハイライト表示し、修正して再提出できます。

### キーボード操作
| 画面 | キー | 動作 |
|---|---|---|
| 開始画面 | `←` / `→`（または `1` / `2`） | 英和 / 和英の切り替え |
| 開始画面 | `Enter` | 選択したモードでスタート |
| プレイ中 | `Enter` | 回答を提出（正誤判定） |
| プレイ中 | `Tab` | ヒントの表示 / 非表示を切り替え |
| プレイ中 | `Backspace` / `Ctrl + Backspace` | 入力の修正（誤提出とは別計測） |
| プレイ中 | `Esc` | 最初からやり直す |
| 完了画面 | `Enter` / `Esc` | 次のセットへ / もう一度挑戦 |

### 学習記録（記録タブ）
- **2軸フィルター**: 分野（全体 / 単語 / 熟語）× 出題形式（すべて / 英和 / 和英）
- **正答率 (Answer)**: `Enter` 提出で問題に正しく答えられた割合
- **正確率 (Typing)**: `Backspace` での打ち直しを含めたタイピングの正確さ
- **間違えた問題の履歴**: 日時・ジャンル / 分野 / 形式・品詞付きお題・自分の誤答・正解を一覧表示（ブラウザ `localStorage` に自動保存、「記録をリセット」で消去可能）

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
リポジトリルートで以下のコマンドを実行すると、必要なツール（Rust/Cargo, Node.js, pnpm, just, Tauri 動作に必要な OS パッケージ）の有無をチェックし、不足分のみを導入します（導入済みのものはスキップされます）。
```bash
./setup.sh
```

#### Web ブラウザ版で起動（Vite）
```bash
just dev
```
起動後、ブラウザで `http://127.0.0.1:1420/` にアクセスします（ホスト直起動時も `127.0.0.1` のみで待ち受けます）。

#### デスクトップアプリ版で起動（Tauri）
```bash
just dev-desktop
# または: just dev-tauri
```

---

## 3. 主な `just` コマンド一覧

リポジトリルートで `just` を実行すると、利用可能なコマンド一覧が表示されます。

| コマンド | 説明 |
|---|---|
| `just` | 利用可能なコマンド一覧と説明を表示（デフォルト） |
| `just up` / `just docker-up` | Docker 開発サーバーを既存イメージから起動（オフライン可 / `127.0.0.1:1420` のみ公開） |
| `just up-build` / `just docker-up-build` | Docker イメージを再ビルドして開発サーバーを起動（初回・依存変更時） |
| `just down` / `just docker-down` | Docker コンテナを停止・削除 |
| `just docker-prod` | Docker で本番ビルド済み Nginx 版を起動（`127.0.0.1:1420`） |
| `just docker-build` | Docker イメージのみビルド |
| `just dev` | Web ブラウザ向けにローカル開発サーバーを起動（`pnpm dev`） |
| `just dev-desktop` / `just dev-tauri` | デスクトップアプリとしてローカル開発起動（`pnpm tauri dev`） |
| `just build` | Web フロントエンドをビルド（`tsc && vite build`） |
| `just build-tauri` | Tauri デスクトップアプリをビルド（`pnpm tauri build --no-bundle`） |
| `just build-all` | フロントエンドと Tauri の両方をビルド |
| `just lint` | 全ての静的解析（TypeScript 型チェック + Rust fmt & clippy） |
| `just lint-ts` | TypeScript の型チェック（`tsc --noEmit`） |
| `just lint-rust` | Rust のフォーマット検証と静的解析（`cargo fmt` & `clippy`） |
| `just test` / `just test-rust` | Rust のユニットテスト実行（`cargo nextest`） |
| `just check` / `just ci` | CI と同等の完全検証（型チェック, fmt, clippy, テスト, ビルド） |
| `just install` | フロントエンド依存パッケージをインストール（`pnpm install`） |
| `just setup` | 必要な依存関係を一括導入（`make setup`） |
| `just doctor` | 必要な依存ツールの導入状況を確認（`make doctor`） |
| `just clean` | `node_modules` / `dist` / `src-tauri/target` を削除 |

---

## 4. リポジトリ構成

```text
.
├── Dockerfile.app          # ローカル開発・本番配信用マルチステージ Dockerfile
├── compose.yaml            # Docker Compose 設定 (127.0.0.1:1420 限定公開)
├── .dockerignore           # Docker ビルドコンテキスト除外設定
├── Dockerfile              # CI (GitHub Actions) の Tauri ビルド専用 Dockerfile
├── config/
│   └── theme.yaml          # フォント・文字サイズ・配色テーマ設定
├── user-data/              # ローカル個人教材置き場 (.gitignore / .dockerignore 除外対象)
│   └── sample-words.csv    # CSV インポート書式サンプル (これのみ Git 追跡)
├── justfile                # 開発・Docker・ビルド・検証タスク定義
├── setup.sh                # ローカル初回環境構築スクリプト
└── toeic-typing-app/
    ├── vite.config.ts      # Vite 設定 (直起動は 127.0.0.1 固定 / Docker 内のみ 0.0.0.0)
    ├── src/
    │   ├── App.tsx                 # ヘッダー・ジャンル/タブ切替・記録タブ
    │   ├── components/
    │   │   └── LongTextTyping.tsx  # 開始画面・インポート・英和/和英タイピング
    │   ├── data/
    │   │   └── practicalTexts.ts   # 教材データ（単語/熟語・品詞・かな正解候補）
    │   └── utils/
    │       ├── importTexts.ts      # CSV / JSON 教材インポートパーサー
    │       └── romaji.ts           # ローマ字揺れ判定・別解照合・かなプレビュー変換
    └── src-tauri/                  # Tauri v2 (Rust) バックエンド設定・ソース
```

---

## 5. 教材データのインポート（CSV / JSON）

著作権に配慮し、リポジトリには最小限の自作サンプルのみを同梱しています。ご自身の単語・熟語データはローカルからインポートして利用できます（完全オフライン・ブラウザ `localStorage` 保存）。

- **ローカル教材ファイルの保護**:
  - `user-data/` に置いたファイルは `.gitignore` および `.dockerignore` で自動除外されます（書式見本の `user-data/sample-words.csv` のみ追跡対象）。
- **インポート手順**:
  1. 「単語」または「熟語」の開始画面で **「📥 教材をインポート (CSV/JSON)」** を開く。
  2. CSV / JSON ファイルを選択またはドラッグ＆ドロップする。
  3. プレビューとセット名を確認して **「このセットを追加」** を押す。
  - ※ 不要になったカスタムセットは、セット選択欄横の「🗑️ 削除」から消去できます。

#### CSV 書式例（`user-data/sample-words.csv`）
```csv
text,partOfSpeech,translation,readings
book,名詞,本,ほん
book,動詞,予約する,よやくする|よやく
plan,名詞,計画,けいかく|よてい
plan,動詞,計画する,けいかくする
look at,,〜を見る,みる
```
- `partOfSpeech`: `名詞` / `動詞` / `形容詞` / `副詞`（英語 `noun` / `verb` 等や空欄も可）
- `readings`: 英和モード用のひらがな正解候補。複数ある場合は `|` や `/` で区切り

---

## 6. オフライン環境での利用について

本アプリは外部 CDN への通信を一切行わない構成になっており、**完全オフラインで動作します**。

- **フォントの挙動**:
  - OS 標準のシステムフォント（サンセリフ / 等幅）のみを利用します。
  - フォント指定を変更したい場合は `config/theme.yaml` の `typography.fonts` を編集してください。
- **Docker でのオフライン起動**:
  - 初回のみオンライン環境で `just up-build`（または `just docker-build`）を実行してイメージを作成すれば、以降は `just up` でビルド・通信なしに起動できます。

---

## 7. 商標・権利表記およびライセンス (Licenses & Rights)

### 主要オープンソースソフトウェアのライセンス (Third-Party OSS)

| ソフトウェア / ライブラリ | 権利者 | ライセンス |
|---|---|---|
| **Tauri (v2)** | The Tauri Programme in The Commons Conservancy | MIT License / Apache License 2.0 |
| **React / React DOM** | Meta Platforms, Inc. and affiliates | MIT License |
| **Vite** | Yuxi (Evan) You & Vite Contributors | MIT License |
| **TypeScript** | Microsoft Corporation | Apache License 2.0 |

### 本プロジェクトのライセンス (License)

本リポジトリは、**ソースコード**と**教材データ**でライセンスを分けて管理しています。

| 対象 | ライセンス | 詳細 |
|---|---|---|
| **ソースコード・ドキュメント**（`src/data/` を除く） | MIT License | [LICENSE](./LICENSE) |
| **教材データ**（`toeic-typing-app/src/data/`・`user-data/sample-words.csv`） | CC BY-SA 4.0 | [DATA_LICENSE.md](./DATA_LICENSE.md) |

---

## 8. GitHub Pages デプロイ

`.github/workflows/deploy-pages.yml` により、`main` ブランチへの push（または Actions タブからの手動実行）で GitHub Pages へ自動ビルド・デプロイされます。

- **公開 URL**: `https://imakuma-ryoichi.github.io/toeic-typing-app/`
- **初回設定手順**:
  1. GitHub リポジトリの **Settings → Pages** を開く。
  2. **Build and deployment → Source** を **GitHub Actions** に変更する。
  3. `main` ブランチへ push（または **Actions → Deploy to GitHub Pages → Run workflow** を実行）すると公開されます。

---

## 免責事項 / Disclaimer

### 日本語
- **商標について**: TOEIC is a registered trademark of Educational Testing Service (ETS) in the United States and other countries. 本プロジェクトは個人が独自に開発した非公式の学習ツールであり、Educational Testing Service（ETS）および一般財団法人 国際ビジネスコミュニケーション協会（IIBC）による検討、公認、推奨、承認、後援、その他の提携関係はありません。
- **コンテンツの権利について**: 本リポジトリには、公式問題集や市販の参考書などの著作権を侵害するテキスト・音声データは一切含まれていません。学習用データは自作の例文、またはパブリックドメイン・オープンライセンスのデータのみを使用（またはユーザー自身によるインポートを想定）しています。
- **責任の制限**: 本ソフトウェアの利用によって生じた直接的・間接的な損害について、開発者は一切の責任を負いません。

### English
- **Trademark Notice**: TOEIC is a registered trademark of Educational Testing Service (ETS) in the United States and other countries. This project is an independent, unofficial study tool and is not reviewed, endorsed, sponsored, approved by, or affiliated with Educational Testing Service (ETS) or IIBC.
- **Copyrighted Materials**: This repository does not contain any copyrighted materials, including questions, texts, or audio from official test materials or commercial textbooks. All practice contents are either original, public domain/open-licensed, or imported directly by the user.
- **Limitation of Liability**: The software is provided "as is", without warranty of any kind. The author shall not be held liable for any damages or issues arising from the use of this software.
