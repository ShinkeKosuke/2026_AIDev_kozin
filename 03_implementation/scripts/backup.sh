#!/usr/bin/env bash
# はなまる商店 業務ツール：DB（MySQL）と商品写真のバックアップ
# 使い方（03_implementation のフォルダで、コンテナが動いているときに）：bash scripts/backup.sh
# 出力先：backups/<日時>/  （db.sql.gz と uploads.tar.gz）。backups/ は Git に入れない
set -euo pipefail
cd "$(dirname "$0")/.."

stamp="$(TZ=Asia/Tokyo date +%Y%m%d-%H%M%S)"
dest="backups/${stamp}"
mkdir -p "$dest"

echo "DB を書き出しています…"
# パスワードはコマンドの引数に出さず、コンテナの中の環境変数から渡す
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --default-character-set=utf8mb4 --no-tablespaces --routines --triggers --databases "$MYSQL_DATABASE"' \
  | gzip > "$dest/db.sql.gz"

echo "商品写真をまとめています…"
docker compose exec -T app tar -C /data/uploads -czf - . > "$dest/uploads.tar.gz"

# 中身が空でないか確かめる（失敗したまま気づかないのを防ぐ）
if ! gzip -dc "$dest/db.sql.gz" | grep -q "CREATE TABLE"; then
  echo "DB の書き出しに失敗しました。コンテナが動いているか（docker compose ps）確かめてください。" >&2
  exit 1
fi

echo "バックアップしました：$dest"
ls -lh "$dest"
