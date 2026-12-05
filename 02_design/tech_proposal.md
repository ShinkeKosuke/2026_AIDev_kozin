# はなまる商店 STEP1 技術提案（Docker 版）

更新日：2026-12-05　／　対象：STEP1　／　関連：CLAUDE.md 7章、[画面設計書](screens/README.md)、[画面遷移図](screens/screen_flow.md)

## 1. 前提

- 今回は **ローカル環境で動くもの** を作る。インターネットへの公開はしない。
- 環境は次の指定に合わせる。
  - **Docker** で、アプリ・データベース・Web サーバーをまとめて起動する
  - アプリは **Next.js**（React のフレームワーク）
  - データベースは **MySQL**
  - Web サーバーは **nginx**
- 画面と業務ルールは、`02_design/screens/` の画面設計書（SCR-00〜SCR-11）に従う。
- 画面は **PC のブラウザのスマホ表示**（開発者ツールの端末表示）で確認する。実物のスマホでの確認は今回は行わない。
- Docker は **WSL の Ubuntu に Docker Engine を直接入れて** 使う（Docker Desktop は使わない）。

## 2. 結論：採用する技術

| 項目 | 採用するもの | 役割 |
|---|---|---|
| 動かす環境 | Docker Engine ＋ Docker Compose（WSL の Ubuntu に直接入れる） | nginx・アプリ・MySQL の3つのコンテナを、1つのコマンドで起動する |
| Web サーバー | nginx（安定版） | ブラウザからの入口。アプリへの中継と、商品写真の配信 |
| アプリ | Next.js 16（App Router）＋ React 19 | 画面とサーバーの処理を1つのアプリにまとめる。フォームの送信は Server Actions で処理する |
| 言語 | TypeScript | 画面とサーバーを同じ言語で書く。型で入力ミスを防ぐ |
| 実行環境 | Node.js 26（LTS 版。コンテナの中で動かす） | PC に Node.js を入れなくてよい |
| データベース | MySQL 8.4（LTS） | 文字コードは utf8mb4（設定は起動オプションで渡す）。データはコンテナ外の領域（ボリューム）に保存する |
| データベースの操作 | Prisma ORM 7（MariaDB ドライバーアダプターで MySQL に接続） | テーブルを `schema.prisma` に書き、変更の履歴（マイグレーション）を残す |
| 見た目 | CSS（CSS 変数で紙芝居の色・文字の大きさをまとめる） | 余分な部品を増やさない |
| 入力チェック | Zod | 画面設計書の「入力チェック」をそのまま書き表す |
| ログイン | 自前（Node.js 標準の scrypt でパスワードをハッシュ化、ログイン状態は MySQL に保存） | 外部サービスに頼らずに動く |
| 写真 | 保存用のボリュームに置き、nginx が配信する。sharp で長い辺を 1,200px に縮める | 商品の写真 |
| Excel の取り込み | ExcelJS | 今の商品 Excel を読み込む |
| AI | Claude API（公式の TypeScript SDK `@anthropic-ai/sdk`） | Instagram 投稿文の下書き。サーバー側からだけ呼ぶ |
| AI のモデル | Claude Haiku 5.5（`claude-haiku-5-5`）。`.env` で切り替えられる | 短い下書きに十分で、費用がとても小さい（9章） |
| テスト | Vitest | 業務ルール（売れた数、賞味期限の判定、ロットの割り当て、権限）を自動で確かめる |
| DB の確認（開発用・任意） | Adminer | ブラウザでテーブルの中身を見る。必要なときだけ起動する |

### React 単体ではなく Next.js にする理由
- React 単体は画面の部品だけで、データベースとやりとりするサーバー（API）を別に作る必要がある。
- Next.js なら画面とサーバーの処理を1つのアプリで書けて、コンテナも1つで済む。ログインの確認や権限のチェックも、サーバー側でまとめて行える。

## 3. この構成にする理由（CLAUDE.md との対応）

| CLAUDE.md の要件 | この構成での対応 |
|---|---|
| 6章 費用：無料または安く | すべて無料のソフトで、ローカルで動く。かかるのは Claude API の利用料だけ（9章） |
| 6章 スマホだけで操作できる | スマホの幅に合わせた画面を作る。ブラウザだけで使え、インストールはいらない |
| 6章 続けやすさ | `docker compose up` だけで同じ環境が立ち上がる。PC が変わっても手順は同じ |
| 6章 安全性 | パスワードはハッシュ化だけで保存。API キーと DB のパスワードは `.env` に置き、Git に入れない。MySQL はコンテナの外に公開しない。カード情報は扱わない |
| 6章 AI は下書き係 | AI はサーバーからだけ呼ぶ。原材料・アレルゲン・賞味期限は AI に作らせず、データベースの値を差し込む |
| 7章 構成を小さく保つ | コンテナは nginx・アプリ・MySQL の3つだけ（Adminer は必要なときだけ） |
| 7章 STEP2 を見越した設計 | 注文に窓口の欄を持たせ、状態はマイグレーションで増やせる。Docker のままサーバーへ移せる（10章） |
| 7章 モデル ID は設定で切り替え | `.env` の `ANTHROPIC_MODEL` で変えられる |
| 7章 秘密情報は `.env` | `.env` に置き、`.env.example` だけを Git に入れる |

## 4. 全体の構成

```
ブラウザ（PC のブラウザのスマホ表示）
   │  http://localhost:8080
   ▼
[nginx コンテナ]  入口。写真（/uploads/）はここから直接返す
   │  それ以外はアプリへ中継（http://app:3000）
   ▼
[app コンテナ]  Next.js（画面・業務ルール・ログイン・権限）
   ├─ [db コンテナ]  MySQL 8.4（データはボリューム db-data に保存）
   ├─ 写真のボリューム uploads（nginx と共有）
   └─ Claude API（インターネット経由。Instagram の下書きのときだけ）
```

### コンテナの一覧

| コンテナ | イメージ | PC から開くポート | 役割 |
|---|---|---|---|
| `nginx` | nginx（安定版） | 8080 | 入口。アプリへの中継、写真の配信、アップロードの上限（10MB） |
| `app` | Node.js LTS ＋ Next.js | なし（nginx 経由のみ） | 画面とサーバーの処理 |
| `db` | MySQL 8.4 | なし（コンテナの中だけ） | データの保存。時刻は日本時間、文字コードは utf8mb4 |
| `adminer`（任意） | Adminer | 8081 | 開発中にテーブルの中身を見る。`--profile tools` を付けたときだけ起動 |

## 5. フォルダ構成

```
2026_kozin/
├─ CLAUDE.md                要件（Claude Code が読むためルートに置く）
├─ README.md                全体の案内と動かし方
├─ 01_requirements/         要件定義
│  ├─ requirements.html     要件のまとめ
│  └─ source/               元になった資料
├─ 02_design/               設計
│  ├─ tech_proposal.md/.html 技術提案（この文書）
│  ├─ screens/              画面設計書・画面遷移図（SCR-00〜11）
│  └─ tools/                設計書を作るスクリプト
├─ 03_implementation/       実装（コマンドはこのフォルダで実行する）
│  ├─ app/                  Next.js の画面（SCR-00〜11 と1対1で対応）
│  ├─ components/           共通の部品（ヘッダー、タブバー、−／＋ の数入力、お知らせ）
│  ├─ lib/
│  │  ├─ rules/             業務ルール（売れた数、賞味期限の判定、ロットの割り当て、製造数の初期値）
│  │  ├─ auth/              ログイン、パスワード、ログイン状態、権限
│  │  ├─ db.ts              Prisma の接続
│  │  └─ ai/                Claude API の呼び出し
│  ├─ prisma/
│  │  ├─ schema.prisma      テーブルの定義
│  │  ├─ migrations/        テーブル変更の履歴
│  │  ├─ seed.ts            サンプルデータ（架空の15商品・店長・スタッフ）
│  │  └─ demo.ts            画面確認用のデモデータ
│  ├─ docker/
│  │  ├─ app/Dockerfile     アプリのコンテナ
│  │  ├─ nginx/default.conf nginx の設定
│  │  └─ mysql/init/        MySQL の初期化スクリプト（文字コード・時刻は compose.yaml の起動オプション）
│  ├─ setup/                WSL に Docker Engine を入れるスクリプト
│  ├─ scripts/              バックアップ（backup.sh）と、バックアップから戻す（restore.sh）
│  ├─ compose.yaml          Docker Compose の定義
│  ├─ .env.example          設定の見本（Git に入れる）
│  └─ .env                  実際の設定と秘密情報（Git に入れない）
└─ 04_test/                 テスト
   └─ unit/                 Vitest のテスト（コンテナの中では /app/tests）
```

### 画面と URL の対応

| 画面ID | 画面名 | URL |
|---|---|---|
| SCR-00 | ログイン | `/login` |
| SCR-01 | ホーム | `/` |
| SCR-02 | 今日の製造数 | `/production` |
| SCR-03 | 電話注文の登録 | `/orders/new`、変更は `/orders/[id]` |
| SCR-04 | 注文一覧 | `/orders` |
| SCR-05 | 閉店後の残数入力 | `/closing` |
| SCR-06 | 売上 | `/sales` |
| SCR-07 | 商品と在庫 | `/products` |
| SCR-08 | Instagram 投稿文の下書き | `/products/[id]/instagram` |
| SCR-09 | 利用者の管理 | `/users` |
| SCR-10 | 商品の登録 | `/products/new`、変更は `/products/[id]` |
| SCR-11 | お店の設定 | `/settings` |

## 6. データベース（MySQL）

画面設計書の「データの一覧」（[screens/README.md](screens/README.md)）の9つのデータを、そのままテーブルにする。

| テーブル | 内容 | 補足 |
|---|---|---|
| `users` | 利用者 | ログインID は重複不可。失敗回数とロック解除の時刻を持つ |
| `sessions` | ログイン状態 | 有効期限（30日、またはブラウザを閉じるまで） |
| `products` | 商品 | 賞味期限の日数、アレルゲン（8品目＋ほか）、ネット出品の対象、販売中かどうか |
| `lots` | 製造ロット | 製造日・期限日・作った数・残り数。在庫はロットの残りの合計 |
| `daily_production` | 製造数 | 日付と商品で1行（日付＋商品で重複不可） |
| `daily_closing` | 閉店後の記録 | 日付と商品で1行。価格と売上金額を記録として残す |
| `orders` ／ `order_items` | 注文と明細 | 窓口（店頭／電話／ネット）を最初から持つ。明細に登録時の価格を残す |
| `stock_adjustments` | 在庫修正の記録 | だれがいつ何個直したか |
| `settings` | 設定 | お知らせする在庫数（5）、定休日（水曜） |

- 文字コードは `utf8mb4`（絵文字や旧字体も保存できる）。
- 金額は円の整数（`INT`）で持つ。
- 営業日の日付（製造日・期限日・受け取り日など）は `"2026-12-05"` の形の文字（`CHAR(10)`）で持つ。日本時間の日付を時差でずらさないため。登録日時は `DATETIME` 型。
- 閉店後の確定など、複数のテーブルをまとめて書き換える処理はトランザクションで行う（途中で失敗したら全部取り消す）。
- 消さずに「販売をやめる」「利用停止」にするデータは、フラグで持つ。

## 7. 主な仕組み

### ログインと権限（SCR-00・SCR-09）
- パスワードは Node.js 標準の scrypt でハッシュ化して保存する。元のパスワードはどこにも残さない。
- ログイン状態は `sessions` テーブルに保存し、ブラウザには HttpOnly の Cookie で ID だけを渡す。
- 「ログインしたままにする」は30日。5回続けてまちがえたら10分ロック。
- 画面ごとに、サーバー側で役割を確かめる。店長だけの画面をスタッフが開いたときは、ホームへ戻す（画面の表示を隠すだけにしない）。

### 業務ルール（SCR-02・SCR-05 など）
- 計算はすべて `lib/rules/` に、画面から切り離した関数として書く。
  - 製造数の初期値 ＝ 前の営業日の売れた数 ＋ 今日お渡しの取り置き数
  - 売れた数 ＝ 前日の残り ＋ 製造数 − 閉店時の残り − 試食・割れなど
  - 残りのロットの割り当て（古いものから先に売れたとみなす）
  - 賞味期限の判定（入力日 ≦ 期限日 → 明日も販売、入力日 ＞ 期限日 → 廃棄。期限の当日は明日も販売）
- これらは Vitest で、境界の日付（期限の当日・翌日）や、製造日の違うロットが混ざる場合も含めてテストする。
- 日付は日本時間で扱う。定休日は設定から読む。

### AI（SCR-08）
- Claude API はサーバー側（Server Actions）からだけ呼ぶ。API キーはブラウザに渡さない。
- AI に渡すのは、商品名・内容量・保存方法・ひとことメモだけ。紹介文とハッシュタグだけを作らせる。
- 原材料・アレルゲンは、データベースの値を文の決まった位置に差し込む。
- モデルは `.env` の `ANTHROPIC_MODEL` で決める（初期値 `claude-haiku-5-5`）。
- AI が答えなかったときや通信できないときは、画面設計書のメッセージを出す。下書きは保存しない。

### nginx
- PC の 8080 番ポートで受けて、アプリ（`app:3000`）へ中継する。
- `/uploads/` の写真は、アプリを通さず nginx が直接返す。
- アップロードの上限は 10MB（画面設計書 SCR-10 に合わせる）。
- 開発中は Next.js の画面の自動更新（ホットリロード）が効くように、WebSocket も中継する。

### 写真・バックアップ・サンプルデータ
- 写真は `uploads` ボリュームに保存し、保存の前に長い辺を 1,200px に縮める。
- `03_implementation/scripts/backup.sh` で、MySQL の中身（mysqldump）と写真を、日付付きで `03_implementation/backups/` に書き出す。戻すときは `scripts/restore.sh backups/<日時>`（yes と入れたときだけ戻す）。
- バックアップは今は手で実行する。週に1回など、決まったタイミングで実行し、`backups/` を PC の外（USB メモリなど）にもコピーしておくと安心。
- `npx prisma db seed` で、架空の焼き菓子15商品・店長1人・スタッフ1人を入れる（CLAUDE.md 9章）。
- プロジェクトを Windows 側（`/mnt/c`）に置くと、ファイルの変更がコンテナに通知されない。そのため `next.config.ts` の `watchOptions.pollIntervalMs` で1秒ごとに確かめている。WSL 側（`/home/...`）に置けば不要になる。

## 8. ローカルでの動かし方

```bash
# 0. 実装のフォルダに移る（以下のコマンドはすべてここで実行する）
cd 2026_kozin/03_implementation

# 1. WSL の Ubuntu に Docker Engine を入れる（初回だけ。sudo のパスワードを聞かれる）
bash setup/install_docker_wsl.sh
#    終わったら、PowerShell で wsl --shutdown を実行し、WSL を開き直す

# 2. 設定ファイルを作り、DB のパスワードと Claude API の API キーを書く
cp .env.example .env

# 3. 起動する（初回はイメージの作成に数分かかる）
docker compose up -d

# 4. テーブルを作り、サンプルデータを入れる
docker compose exec app npx prisma migrate deploy
docker compose exec app npx prisma db seed
# 画面の確認用に、前の営業日の記録と今日の注文を入れる（任意。記録が空のときだけ入る）
docker compose exec app npm run db:demo

# 5. ブラウザで開く
#    → http://localhost:8080

# テーブルの中身を見たいとき（任意）
docker compose --profile tools up -d adminer   # → http://localhost:8081

# テストを動かす
docker compose exec app npm test

# 止める（データは残る）
docker compose down
```

- Claude API はコンテナの中から呼ぶので、認証は `.env` の `ANTHROPIC_API_KEY` に API キーを書く方法にする。
- AI の下書き（SCR-08）だけはインターネットが必要。ほかの画面はインターネットなしで動く。
- 画面は PC のブラウザで開き、開発者ツール（F12）の端末表示で、スマホの幅（390px 前後）にして確認する。

## 9. 費用

| 項目 | 費用 |
|---|---|
| ソフト（Docker、nginx、Next.js、MySQL など） | 0円（すべて無料） |
| 動かす場所 | 0円（手元の PC） |
| Claude API（Instagram 下書き） | 1回あたり1円未満。月30回でも数円〜数十円程度 |

Claude Haiku 5.5 の料金（入力 $0.10・出力 $0.50／100万トークン）で見積もった。下書きの質が足りないときは、`.env` で上位のモデル（Claude Sonnet 5.5 など）に変えられる。料金は変わることがあるので、使う前に公式の料金表で確かめる。Docker Engine は無料で使える（Docker Desktop は使わない）。

## 10. 将来お店で使うとき（今回は作らない）

- Docker で作るので、同じ `compose.yaml` をインターネット上のサーバー（VPS など）に置けば、ほぼそのまま動く。
- そのときに足すもの：HTTPS（証明書）、独自ドメイン、MySQL の自動バックアップ、本番用のアプリのイメージ（`next build` したもの）。
- VPS の月額は数百円〜千円台が目安。費用と運用の手間は、公開を決めるときに改めて比べる。

## 11. 決定事項（2026-12-05）

| 項目 | 決定 |
|---|---|
| Docker の入れ方 | WSL の Ubuntu に Docker Engine を直接入れる（`03_implementation/setup/install_docker_wsl.sh`） |
| AI のモデル | Claude Haiku 5.5（`claude-haiku-5-5`） |
| 画面の確認方法 | PC のブラウザのスマホ表示だけ |
| 進め方 | Docker の環境づくり → テーブルの定義 → ログイン（SCR-00）の順に実装する |
