// サンプルデータ（架空の焼き菓子15商品・店長1人・スタッフ1人・設定）を入れる。
// 実行：docker compose exec app npx prisma db seed
// 何度実行してもよい（すでにあるデータは作り直さない）。
import { prisma } from "../lib/db";
import { hashPassword } from "../lib/auth/password";

type SeedProduct = {
  name: string;
  price: number;
  shelfLifeDays: number;
  allergens: string[];
  allergenOther?: string;
  ingredients: string;
  content: string;
  storage: string;
  onlineTarget: boolean;
};

const ROOM = "常温・直射日光と高温多湿を避ける";

const PRODUCTS: SeedProduct[] = [
  { name: "プレーンクッキー", price: 180, shelfLifeDays: 30, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、卵", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "ココアクッキー", price: 180, shelfLifeDays: 30, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、ココアパウダー、卵", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "抹茶クッキー", price: 200, shelfLifeDays: 30, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、抹茶、卵", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "塩バタークッキー", price: 190, shelfLifeDays: 30, allergens: ["wheat", "milk"], ingredients: "小麦粉、バター、砂糖、塩", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "アーモンドクッキー", price: 210, shelfLifeDays: 30, allergens: ["wheat", "egg", "milk"], allergenOther: "アーモンド", ingredients: "小麦粉、バター、砂糖、アーモンド、卵", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "くるみのクッキー", price: 220, shelfLifeDays: 30, allergens: ["wheat", "egg", "milk", "walnut"], ingredients: "小麦粉、バター、砂糖、くるみ、卵", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "ピーナッツサブレ", price: 200, shelfLifeDays: 30, allergens: ["wheat", "egg", "milk", "peanut"], ingredients: "小麦粉、バター、砂糖、落花生、卵", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "ガレットブルトンヌ", price: 250, shelfLifeDays: 21, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、発酵バター、砂糖、卵黄、塩", content: "1枚", storage: ROOM, onlineTarget: true },
  { name: "ほうじ茶ラングドシャ", price: 180, shelfLifeDays: 21, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、卵白、ほうじ茶", content: "2枚", storage: ROOM, onlineTarget: true },
  { name: "スノーボール", price: 200, shelfLifeDays: 30, allergens: ["wheat", "milk"], allergenOther: "アーモンド", ingredients: "小麦粉、バター、粉糖、アーモンドパウダー", content: "5個入り", storage: ROOM, onlineTarget: true },
  { name: "フィナンシェ", price: 220, shelfLifeDays: 7, allergens: ["wheat", "egg", "milk"], allergenOther: "アーモンド", ingredients: "焦がしバター、卵白、砂糖、アーモンドパウダー、小麦粉、はちみつ", content: "1個", storage: ROOM, onlineTarget: false },
  { name: "マドレーヌ", price: 200, shelfLifeDays: 3, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、卵、はちみつ", content: "1個", storage: ROOM, onlineTarget: false },
  { name: "レモンケーキ", price: 280, shelfLifeDays: 5, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、卵、レモン果汁、ホワイトチョコレート", content: "1個", storage: ROOM, onlineTarget: false },
  { name: "パウンドケーキ（1切れ）", price: 260, shelfLifeDays: 7, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、卵、ドライフルーツ（洋酒漬け）", content: "1切れ", storage: ROOM, onlineTarget: false },
  { name: "いちごのタルト", price: 380, shelfLifeDays: 1, allergens: ["wheat", "egg", "milk"], ingredients: "小麦粉、バター、砂糖、卵、生クリーム、いちご", content: "1個", storage: "要冷蔵（10℃以下）", onlineTarget: false },
];

function requiredPassword(name: string): string {
  const v = process.env[name];
  if (!v || v.length < 8) {
    throw new Error(`${name} を .env に8文字以上で設定してください`);
  }
  return v;
}

async function main() {
  // 設定
  const settings: Record<string, string> = {
    low_stock_threshold: "5", // 在庫が何個以下でお知らせするか
    closed_weekdays: "3", // 定休日（0=日 … 6=土。複数はカンマ区切り）。初期値は水曜
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  // 利用者（すでにいれば作らない）
  const users = [
    { loginId: "sato", name: "佐藤 美咲", role: "MANAGER" as const, password: requiredPassword("SEED_MANAGER_PASSWORD") },
    { loginId: "suzuki", name: "鈴木 健太", role: "STAFF" as const, password: requiredPassword("SEED_STAFF_PASSWORD") },
  ];
  for (const u of users) {
    const exists = await prisma.user.findUnique({ where: { loginId: u.loginId } });
    if (!exists) {
      await prisma.user.create({
        data: { loginId: u.loginId, name: u.name, role: u.role, passwordHash: await hashPassword(u.password) },
      });
      console.log(`利用者を作りました：${u.name}（ID：${u.loginId}）`);
    }
  }

  // 商品（1件もないときだけ入れる）
  if ((await prisma.product.count()) === 0) {
    await prisma.product.createMany({
      data: PRODUCTS.map((p, i) => ({ ...p, allergenOther: p.allergenOther ?? null, sortOrder: (i + 1) * 10 })),
    });
    console.log(`商品を ${PRODUCTS.length} 件入れました`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
