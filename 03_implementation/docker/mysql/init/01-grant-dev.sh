#!/bin/bash
# 開発用：アプリの DB ユーザーに、Prisma の migrate dev が使う一時データベース（shadow database）を
# 作る権限を与える。MySQL の初回起動時に一度だけ実行される。本番環境では使わない。
set -e
mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
GRANT CREATE, ALTER, DROP, INDEX, REFERENCES, SELECT, INSERT, UPDATE, DELETE ON *.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
