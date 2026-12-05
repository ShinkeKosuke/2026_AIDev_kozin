# はなまる商店 業務ツール：Next.js アプリのコンテナ（開発用）
FROM node:26-bookworm-slim

ENV TZ=Asia/Tokyo \
    NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
 && apt-get install -y --no-install-recommends tzdata ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# ソースは compose.yaml でマウントする。依存パッケージは起動時に npm install する
EXPOSE 3000
CMD ["npm", "run", "dev"]
