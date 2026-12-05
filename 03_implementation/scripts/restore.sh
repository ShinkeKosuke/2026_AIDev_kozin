#!/usr/bin/env bash
# はなまる商店 業務ツール：バックアップから DB と商品写真を戻す
# 使い方（03_implementation のフォルダで）：bash scripts/restore.sh backups/<日時>
# 注意：今の DB の中身は、バックアップの時点の内容に置き換わります
set -euo pipefail
cd "$(dirname "$0")/.."

src="${1:-}"
if [ -z "$src" ] || [ ! -f "$src/db.sql.gz" ]; then
  echo "使い方：bash scripts/restore.sh backups/<日時>" >&2
  echo "（そのフォルダに db.sql.gz が必要です。ある候補：）" >&2
  ls -1d backups/*/ 2>/dev/null >&2 || echo "  backups/ にバックアップがありません" >&2
  exit 1
fi

echo "今の DB と商品写真を「$src」の時点に戻します。今のデータは消えます。"
read -r -p "よければ yes と入れてください：" answer
[ "$answer" = "yes" ] || { echo "やめました。"; exit 1; }

echo "DB を戻しています…"
gzip -dc "$src/db.sql.gz" | docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --default-character-set=utf8mb4'

if [ -f "$src/uploads.tar.gz" ]; then
  echo "商品写真を戻しています…"
  docker compose exec -T app sh -c 'find /data/uploads -mindepth 1 -delete && tar -C /data/uploads -xzf -' < "$src/uploads.tar.gz"
fi

# ログイン状態もバックアップの時点に戻るため、アプリを起動し直す必要はない
echo "戻しました。ブラウザで開き直してください。"
