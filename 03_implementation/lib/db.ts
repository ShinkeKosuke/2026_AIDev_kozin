// データベース（MySQL）への接続。Prisma ORM v7 ＋ MariaDB ドライバーアダプター（MySQL にも対応）
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

function createClient(): PrismaClient {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error("DATABASE_URL が設定されていません（.env を確認してください）");
  }
  const url = new URL(raw);
  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: 5,
    // MySQL 8 の標準の認証方式（caching_sha2_password）を、SSL なしのローカル接続で使うため
    allowPublicKeyRetrieval: true,
  });
  return new PrismaClient({ adapter });
}

// 開発中はファイルを書き換えるたびにモジュールが読み直されるため、接続を1つにまとめて使い回す
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
