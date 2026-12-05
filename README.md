# はなまる商店 業務ツール（STEP1：在庫・注文・売上）

スマホのブラウザで使う、焼き菓子店の業務ツールです。ローカル PC 上で Docker を使って動かします。

| 項目 | 内容 |
|---|---|
| アプリ | Next.js（App Router）＋ React ＋ TypeScript |
| DB | MySQL 8.4（Prisma でマイグレーション） |
| Web サーバー | nginx（PC の 8080 番で受けてアプリへ中継） |
| 動かし方 | Docker ＋ Docker Compose（WSL の Ubuntu に Docker Engine を直接入れる。Docker Desktop は使わない） |

## フォルダ構成

工程ごとにフォルダを分けています。

| フォルダ | 工程 | 主な中身 |
|---|---|---|
| `CLAUDE.md` | 要件（本体） | 要件と作業ルール。Claude Code が読むためルートに置いています |
| `01_requirements/` | 要件定義 | `requirements.html`（要件のまとめ）、`source/`（元の資料）、最初に整理したときの出力物 |
| `02_design/` | 設計 | `tech_proposal.md`（技術提案）、`screens/`（画面設計書・画面遷移図）、`tools/`（設計書を作るスクリプト） |
| `03_implementation/` | 実装 | アプリのソース、Docker の設定、`.env`。**コマンドはこのフォルダで実行します** |
| `04_test/` | テスト | `unit/`（自動テストのコード）、テストの説明（`04_test/README.md`） |

---

## 1. はじめて動かすとき

以下のコマンドはすべて **WSL（Ubuntu）のターミナル** で、実装のフォルダ（`2026_kozin/03_implementation`）に移動してから実行します。

```bash
cd /mnt/c/Users/<Windowsのユーザー名>/claudeAi/2026_kozin/03_implementation
```

### 1-1. Docker を入れる（初回のみ）

```bash
bash setup/install_docker_wsl.sh
```

- 途中で sudo のパスワードを聞かれます
- 終わったら、Windows の PowerShell で `wsl --shutdown` を実行し、WSL を開き直してください（sudo なしで `docker` を使えるようにするため）
- 確認：`docker compose version` でバージョンが表示されれば OK

### 1-2. 設定ファイル `.env` を作る（初回のみ）

```bash
cp .env.example .env
```

`.env` を開いて、次の項目を書き換えます。

| 項目 | 内容 |
|---|---|
| `MYSQL_PASSWORD` / `MYSQL_ROOT_PASSWORD` | DB のパスワード（好きな値） |
| `DATABASE_URL` | `mysql://hanamaru:<MYSQL_PASSWORD と同じ値>@db:3306/hanamaru` |
| `ANTHROPIC_API_KEY` | Claude API のキー（Instagram 投稿文の下書き機能で使う。空でもほかの機能は動く） |
| `SEED_MANAGER_PASSWORD` | サンプルの店長（ID：`sato`）のはじめのパスワード（8文字以上） |
| `SEED_STAFF_PASSWORD` | サンプルのスタッフ（ID：`suzuki`）のはじめのパスワード（8文字以上） |

> `.env` には秘密情報が入るため、Git にコミットしないでください（`.gitignore` 済み）。
> `MYSQL_*` の値は DB を初めて起動したときに使われます。あとから変えるときは「6. 困ったとき」の DB の作り直しを参照してください。

### 1-3. 起動する

```bash
docker compose up -d
```

- nginx・app（Next.js）・db（MySQL）の3つのコンテナが起動します
- 初回は `npm install` と `prisma generate` が走るため、数分かかります。進み具合は次のコマンドで見られます

```bash
docker compose logs -f app
```

`Ready` と表示されたら起動完了です（`Ctrl + C` でログ表示だけ終了。アプリは動いたまま）。

### 1-4. DB のテーブルとサンプルデータを作る（初回のみ）

```bash
# テーブルを作る（マイグレーション）
docker compose exec app npx prisma migrate deploy

# サンプルデータ（商品15件・店長1人・スタッフ1人・設定）を入れる
docker compose exec app npx prisma db seed

# 任意：画面確認用のデモデータ（前の営業日の製造・閉店後の記録、今日お渡しの注文）を入れる
docker compose exec app npm run db:demo
```

seed・demo は何度実行しても大丈夫です（すでにあるデータは作り直しません）。

### 1-5. ブラウザで開く

**http://localhost:8080** を開きます（ログイン画面へ移動します）。

| 役割 | ログインID | パスワード |
|---|---|---|
| 店長 | `sato` | `.env` の `SEED_MANAGER_PASSWORD` |
| スタッフ | `suzuki` | `.env` の `SEED_STAFF_PASSWORD` |

スマホ向けの画面なので、PC のブラウザでは開発者ツール（`F12`）のスマホ表示（幅 390px 前後）で確認するのがおすすめです。

---

## 2. ふだんの起動・停止

```bash
docker compose up -d      # 起動
docker compose down       # 停止（DB のデータ・写真は残る）
docker compose ps         # 状態の確認
docker compose logs -f app  # アプリのログを見る
```

- 開発モードで動いているため、ソースを書き換えると自動で反映されます（Windows 側のフォルダのため、反映まで1〜2秒かかります）
- PC を再起動したあとは、WSL を開いて `03_implementation` で `docker compose up -d` を実行してください

---

## 3. 開発でよく使うコマンド

コンテナの中で実行します。

```bash
docker compose exec app npm test            # テスト（Vitest。テストのコードは 04_test/unit/）
docker compose exec app npm run typecheck   # 型チェック
docker compose exec app npx prisma migrate dev --name <変更名>  # スキーマ（prisma/schema.prisma）を変えたとき
docker compose exec app npx prisma generate # Prisma Client を作り直す
```

### DB の中身をブラウザで見る（任意）

```bash
docker compose --profile tools up -d adminer
```

**http://localhost:8081** を開き、`.env` の `MYSQL_USER` / `MYSQL_PASSWORD`、データベース `hanamaru` でログインします（サーバーは `db`）。

---

## 4. バックアップと戻し方

```bash
bash scripts/backup.sh                         # DB と商品写真を backups/<日時>/ に書き出す
bash scripts/restore.sh backups/20261205-223846  # その時点に戻す（yes と入れたときだけ戻る）
```

- コンテナが動いているときに実行します
- 戻すと、今の DB と写真はバックアップの時点の内容に置き換わります（ログイン状態も戻ります）
- `backups/` は Git に入れません。PC が壊れたときに備えて、ときどき USB メモリなど PC の外にもコピーしてください

---

## 5. ポートとフォルダ

| URL / ポート | 用途 |
|---|---|
| http://localhost:8080 | アプリ（nginx 経由） |
| http://localhost:8081 | Adminer（`--profile tools` のときだけ） |
| MySQL（3306） | PC の外には公開しない。コンテナ間でのみ使う |

`03_implementation/` の中：

| フォルダ | 内容 |
|---|---|
| `app/` | 画面（`app/login`：ログイン、`app/(app)/`：ログイン後の各画面） |
| `components/` | 画面の共通部品 |
| `lib/rules/` | 業務ルール（売れた数・賞味期限・ロット割り当てなど）。テストは `04_test/unit/` |
| `lib/` | DB 接続・認証・AI（Claude API）・写真・Excel など |
| `prisma/` | DB スキーマ・マイグレーション・サンプルデータ（`seed.ts`・`demo.ts`） |
| `docker/` | Dockerfile・nginx 設定・MySQL 初期化スクリプト |
| `setup/` | WSL に Docker Engine を入れるスクリプト |
| `scripts/` | バックアップ（`backup.sh`）と、バックアップから戻す（`restore.sh`） |

- `04_test/unit/` は、コンテナの中では `/app/tests` として見えます（`compose.yaml` でマウント）。そのため `03_implementation/tests/` という空のフォルダができますが、消さなくて大丈夫です

DB のデータ・商品写真・`node_modules` は Docker のボリューム（`db-data`・`uploads`・`node_modules`・`next_cache`）に保存されます。

---

## 6. 困ったとき

| 症状 | 対処 |
|---|---|
| `docker: permission denied` | WSL を開き直す（PowerShell で `wsl --shutdown`）。`docker` グループに入るのは開き直したあと |
| http://localhost:8080 が 502 になる | app がまだ起動中。`docker compose logs -f app` で `Ready` を待つ |
| ログインできない／テーブルがないエラー | 「1-4」の `migrate deploy` と `db seed` を実行したか確認 |
| seed で「SEED_… を .env に8文字以上で設定してください」 | `.env` の `SEED_MANAGER_PASSWORD` / `SEED_STAFF_PASSWORD` を8文字以上にする |
| パスワードを5回まちがえてログインできない | 10分待つ。または店長が利用者の管理画面でパスワードを作り直す |
| `package.json` を変えたのに反映されない | `docker compose restart app`（起動時に `npm install` が走る） |
| 8080 番がほかで使われている | `compose.yaml` の nginx の `ports` を `"8090:80"` などに変える |

### DB を空から作り直す（データはすべて消えます）

```bash
docker compose down -v   # ボリューム（DB・写真・node_modules）ごと削除
docker compose up -d
docker compose exec app npx prisma migrate deploy
docker compose exec app npx prisma db seed
```
