// 画面の確認用のデモデータ（前の営業日の製造と閉店後の記録、期限切れになるロット、今日お渡しの注文）を入れる。
// 実行：docker compose exec app npm run db:demo
// 閉店後の記録が1件もないときだけ入れる（本番の運用データがある環境では何もしない）。
import "dotenv/config";
import { prisma } from "../lib/db";
import { addDays, previousBusinessDay, todayInTokyo } from "../lib/date";
import { computeClosing } from "../lib/rules/closing";
import { expiryDate } from "../lib/rules/production";

async function main() {
  if ((await prisma.dailyClosing.count()) > 0 || (await prisma.lot.count()) > 0) {
    console.log("すでに記録があるため、デモデータは入れません");
    return;
  }
  const manager = await prisma.user.findFirst({ where: { role: "MANAGER" } });
  if (!manager) throw new Error("先に npx prisma db seed を実行してください");

  const closedRow = await prisma.setting.findUnique({ where: { key: "closed_weekdays" } });
  const closed = (closedRow?.value ?? "3").split(",").map(Number);
  const today = todayInTokyo();
  const prev = previousBusinessDay(today, closed);
  const products = await prisma.product.findMany({ orderBy: { sortOrder: "asc" } });

  for (const [i, p] of products.entries()) {
    const made = 12 + ((i * 7) % 13); // 12〜24 個
    const lots = [];
    // マドレーヌだけ、前の営業日の時点で期限当日のロットを2個残しておく（今日は期限切れ → 廃棄の例）
    if (p.name === "マドレーヌ") {
      const madeOn = addDays(prev, -p.shelfLifeDays);
      lots.push(await prisma.lot.create({ data: { productId: p.id, madeOn, expiresOn: expiryDate(madeOn, p.shelfLifeDays), qtyMade: 15, qtyRemaining: 2 } }));
    }
    lots.push(await prisma.lot.create({ data: { productId: p.id, madeOn: prev, expiresOn: expiryDate(prev, p.shelfLifeDays), qtyMade: made, qtyRemaining: made } }));
    await prisma.dailyProduction.create({ data: { date: prev, productId: p.id, qty: made, confirmedById: manager.id } });

    const displayed = lots.reduce((s, l) => s + l.qtyRemaining, 0);
    const leftover = p.name === "マドレーヌ" ? 2 + 3 : i % 4; // マドレーヌは古いロットも売れ残った想定
    const r = computeClosing({
      date: prev,
      lots: lots.map((l) => ({ id: l.id, madeOn: l.madeOn, expiresOn: l.expiresOn, qty: l.qtyRemaining })),
      leftover,
      wasteOther: 0,
      price: p.price,
    });
    if (!r.ok) throw new Error(r.error);
    // 残りの割り当て：新しいロットから。マドレーヌは古いロットの2個も残す
    const keep = new Map(r.result.lots.filter((l) => l.carry).map((l) => [l.id, l.remaining]));
    if (p.name === "マドレーヌ") keep.set(lots[0].id, 2), keep.set(lots[1].id, 3);
    for (const l of lots) await prisma.lot.update({ where: { id: l.id }, data: { qtyRemaining: keep.get(l.id) ?? 0 } });
    const carriedOver = lots.filter((l) => l.madeOn < prev).reduce((s, l) => s + l.qtyRemaining, 0);
    const carryNext = [...keep.values()].reduce((s, v) => s + v, 0);
    await prisma.dailyClosing.create({
      data: {
        date: prev,
        productId: p.id,
        carriedOver,
        produced: displayed - carriedOver,
        displayed,
        leftover,
        carryNext,
        wasteExpired: leftover - carryNext,
        wasteOther: 0,
        sold: r.result.sold,
        price: p.price,
        salesAmount: r.result.salesAmount,
        lotsBefore: lots.map((l) => ({ id: l.id, qtyRemaining: l.qtyRemaining })),
        confirmedById: manager.id,
      },
    });
  }

  const byName = new Map(products.map((p) => [p.name, p]));
  const orders = [
    { customerName: "田中", phone: "090-0000-1234", pickupTime: "11:00", items: [["マドレーヌ", 6]] as const, memo: null },
    { customerName: "山本", phone: "080-0000-5678", pickupTime: "15:30", items: [["フィナンシェ", 4], ["プレーンクッキー", 10]] as const, memo: "箱に入れてほしい" },
  ];
  for (const o of orders) {
    const items = o.items.map(([name, qty]) => ({ productId: byName.get(name)!.id, qty, price: byName.get(name)!.price }));
    await prisma.order.create({
      data: {
        channel: "PHONE",
        customerName: o.customerName,
        phone: o.phone,
        pickupDate: today,
        pickupTime: o.pickupTime,
        memo: o.memo,
        total: items.reduce((s, i) => s + i.qty * i.price, 0),
        createdById: manager.id,
        items: { create: items },
      },
    });
  }
  console.log(`デモデータを入れました：${prev} の製造と閉店後の記録、今日（${today}）お渡しの注文 2件`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
