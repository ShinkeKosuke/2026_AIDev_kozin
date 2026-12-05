# はなまる商店 STEP1 画面遷移図

更新日：2026-12-05　／　[画面設計書の一覧](README.md)　／　[画面の紙芝居](https://claude.ai/artifact/Hinufpm2JPirRmbY1CyAJo)

図は Mermaid で書いています（GitHub や VS Code のプレビューで図として表示されます）。html 版は [screen_flow.html](screen_flow.html)。

- 緑の枠：店長・スタッフが使う画面　／　オレンジの枠：店長だけの画面
- 実線：主な流れ　／　点線：確定後・もどる・ログアウト
- タブバー（画面の下）から、どの画面でもホーム（SCR-01）・注文（SCR-04）・売上（SCR-06、店長だけ）・商品（SCR-07）へ移動できる
- ログインしていないときは、どの画面を開いても SCR-00 ログインを表示する

```mermaid
flowchart LR
  SCR00["SCR-00<br/>ログイン"]
  SCR01["SCR-01<br/>ホーム（今日やること）"]
  SCR02["SCR-02<br/>今日の製造数"]
  SCR03["SCR-03<br/>電話注文の登録"]
  SCR04["SCR-04<br/>注文一覧"]
  SCR05["SCR-05<br/>閉店後の残数入力"]
  SCR06["SCR-06<br/>売上"]
  SCR07["SCR-07<br/>商品と在庫"]
  SCR08["SCR-08<br/>Instagram 投稿文の下書き"]
  SCR09["SCR-09<br/>利用者の管理"]
  SCR10["SCR-10<br/>商品の登録"]
  SCR11["SCR-11<br/>お店の設定"]
  SCR00 -->|"ログイン"| SCR01
  SCR01 -->|"朝の作業カード"| SCR02
  SCR01 -->|"注文の作業カード"| SCR04
  SCR01 -->|"閉店後の作業カード"| SCR05
  SCR01 -->|"くわしく見る（店長）"| SCR06
  SCR01 -->|"＋ 電話注文を登録する"| SCR03
  SCR01 -->|"利用者 ›（店長）"| SCR09
  SCR01 -->|"設定 ›（店長）"| SCR11
  SCR02 -.->|"この数で確定する／もどる"| SCR01
  SCR03 -.->|"登録する／もどる"| SCR04
  SCR04 -->|"＋ 電話注文を登録する／注文カード"| SCR03
  SCR05 -->|"今日の記録を確定する（店長）"| SCR06
  SCR05 -.->|"確定（スタッフ）／もどる"| SCR01
  SCR07 -->|"＋ 商品を追加／商品を押す（店長）"| SCR10
  SCR08 -.->|"もどる"| SCR07
  SCR09 -.->|"ログアウト"| SCR00
  SCR09 -.->|"もどる"| SCR01
  SCR10 -.->|"登録する／もどる"| SCR07
  SCR10 -->|"投稿文をつくる ›（変更のとき）"| SCR08
  SCR11 -.->|"もどる"| SCR01
  classDef manager fill:#FFF4EC,stroke:#B4410A,stroke-width:2px
  classDef both fill:#FFFFFF,stroke:#4f7a40,stroke-width:2px
  class SCR06,SCR08,SCR09,SCR10,SCR11 manager
  class SCR00,SCR01,SCR02,SCR03,SCR04,SCR05,SCR07 both
```

## 遷移の一覧

| 遷移元 | 操作 | 遷移先 | 種類 |
|---|---|---|---|
| [SCR-00](SCR-00_login.md) | ログイン | [SCR-01](SCR-01_home.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | 朝の作業カード | [SCR-02](SCR-02_production.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | 注文の作業カード | [SCR-04](SCR-04_orders.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | 閉店後の作業カード | [SCR-05](SCR-05_closing.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | くわしく見る（店長） | [SCR-06](SCR-06_sales.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | ＋ 電話注文を登録する | [SCR-03](SCR-03_order-form.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | 利用者 ›（店長） | [SCR-09](SCR-09_users.md) | 主な流れ |
| [SCR-01](SCR-01_home.md) | 設定 ›（店長） | [SCR-11](SCR-11_settings.md) | 主な流れ |
| [SCR-02](SCR-02_production.md) | この数で確定する／もどる | [SCR-01](SCR-01_home.md) | 確定後・もどる |
| [SCR-03](SCR-03_order-form.md) | 登録する／もどる | [SCR-04](SCR-04_orders.md) | 確定後・もどる |
| [SCR-04](SCR-04_orders.md) | ＋ 電話注文を登録する／注文カード | [SCR-03](SCR-03_order-form.md) | 主な流れ |
| [SCR-05](SCR-05_closing.md) | 今日の記録を確定する（店長） | [SCR-06](SCR-06_sales.md) | 主な流れ |
| [SCR-05](SCR-05_closing.md) | 確定（スタッフ）／もどる | [SCR-01](SCR-01_home.md) | 確定後・もどる |
| [SCR-07](SCR-07_products.md) | ＋ 商品を追加／商品を押す（店長） | [SCR-10](SCR-10_product-form.md) | 主な流れ |
| [SCR-08](SCR-08_instagram.md) | もどる | [SCR-07](SCR-07_products.md) | 確定後・もどる |
| [SCR-09](SCR-09_users.md) | ログアウト | [SCR-00](SCR-00_login.md) | 確定後・もどる |
| [SCR-09](SCR-09_users.md) | もどる | [SCR-01](SCR-01_home.md) | 確定後・もどる |
| [SCR-10](SCR-10_product-form.md) | 登録する／もどる | [SCR-07](SCR-07_products.md) | 確定後・もどる |
| [SCR-10](SCR-10_product-form.md) | 投稿文をつくる ›（変更のとき） | [SCR-08](SCR-08_instagram.md) | 主な流れ |
| [SCR-11](SCR-11_settings.md) | もどる | [SCR-01](SCR-01_home.md) | 確定後・もどる |
| タブバー | ホーム／注文／売上（店長）／商品 | [SCR-01](SCR-01_home.md)・04・06・07 | タブ |
| （未ログイン） | どの画面を開いても | [SCR-00](SCR-00_login.md) | 確定後・もどる |
