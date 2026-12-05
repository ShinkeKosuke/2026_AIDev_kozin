// Prisma の設定（Prisma ORM v7）
// Docker では compose.yaml の env_file で .env が読み込まれる。コンテナ外で動かすときのために dotenv も読む。
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
