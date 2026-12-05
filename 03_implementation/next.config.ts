import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 商品写真（10MB まで）を Server Actions で受け取るため
  experimental: {
    serverActions: { bodySizeLimit: "11mb" },
    // proxy.ts を使うと送信内容が一度読み込まれるため、こちらの上限（初期値 10MB）も写真に合わせる
    proxyClientMaxBodySize: "11mb",
  },
  // データベースのドライバーはサーバー側でそのまま読み込む
  serverExternalPackages: ["mariadb", "@prisma/adapter-mariadb", "sharp", "exceljs"],
  // プロジェクトが Windows 側（/mnt/c）にあり、ファイルの変更が通知されないため、1秒ごとに確かめる（開発用）
  watchOptions: { pollIntervalMs: 1000 },
};

export default nextConfig;
