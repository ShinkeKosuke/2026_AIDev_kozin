# はなまる商店 STEP1 画面設計書　一覧

更新日：2026-12-05　／　[画面遷移図](screen_flow.md)　／　[画面の紙芝居](https://claude.ai/artifact/Hinufpm2JPirRmbY1CyAJo)

CLAUDE.md の STEP1（今の業務のシステム化）の画面を、1画面1つの設計書にまとめたもの。各設計書には md 版と html 版がある（内容は同じ）。

## 画面の一覧

| 画面ID | 画面名 | 紙芝居 | 使う人 | 設計書（md） | 設計書（html） |
|---|---|---|---|---|---|
| SCR-00 | ログイン | ⓪ | 全員（ログイン前） | [SCR-00_login.md](SCR-00_login.md) | [SCR-00_login.html](SCR-00_login.html) |
| SCR-01 | ホーム（今日やること） | ① | 店長・スタッフ | [SCR-01_home.md](SCR-01_home.md) | [SCR-01_home.html](SCR-01_home.html) |
| SCR-02 | 今日の製造数 | ② | 店長・スタッフ | [SCR-02_production.md](SCR-02_production.md) | [SCR-02_production.html](SCR-02_production.html) |
| SCR-03 | 電話注文の登録 | ③ | 店長・スタッフ | [SCR-03_order-form.md](SCR-03_order-form.md) | [SCR-03_order-form.html](SCR-03_order-form.html) |
| SCR-04 | 注文一覧 | ④ | 店長・スタッフ | [SCR-04_orders.md](SCR-04_orders.md) | [SCR-04_orders.html](SCR-04_orders.html) |
| SCR-05 | 閉店後の残数入力 | ⑤ | 店長・スタッフ | [SCR-05_closing.md](SCR-05_closing.md) | [SCR-05_closing.html](SCR-05_closing.html) |
| SCR-06 | 売上 | ⑥ | 店長 | [SCR-06_sales.md](SCR-06_sales.md) | [SCR-06_sales.html](SCR-06_sales.html) |
| SCR-07 | 商品と在庫 | ⑦ | 店長（スタッフは見るだけ） | [SCR-07_products.md](SCR-07_products.md) | [SCR-07_products.html](SCR-07_products.html) |
| SCR-08 | Instagram 投稿文の下書き | ⑧ | 店長 | [SCR-08_instagram.md](SCR-08_instagram.md) | [SCR-08_instagram.html](SCR-08_instagram.html) |
| SCR-09 | 利用者の管理 | ⑨ | 店長 | [SCR-09_users.md](SCR-09_users.md) | [SCR-09_users.html](SCR-09_users.html) |
| SCR-10 | 商品の登録 | ⑩ | 店長 | [SCR-10_product-form.md](SCR-10_product-form.md) | [SCR-10_product-form.html](SCR-10_product-form.html) |
| SCR-11 | お店の設定 | —（紙芝居なし） | 店長 | [SCR-11_settings.md](SCR-11_settings.md) | [SCR-11_settings.html](SCR-11_settings.html) |

## 役割ごとに使える画面

| 画面 | 店長 | スタッフ |
|---|---|---|
| [SCR-00](SCR-00_login.md) ログイン | ○ | ○ |
| [SCR-01](SCR-01_home.md) ホーム（今日やること） | ○ | ○（昨日の売上・利用者・設定は表示しない） |
| [SCR-02](SCR-02_production.md) 今日の製造数 | ○ | ○ |
| [SCR-03](SCR-03_order-form.md) 電話注文の登録 | ○ | ○ |
| [SCR-04](SCR-04_orders.md) 注文一覧 | ○ | ○ |
| [SCR-05](SCR-05_closing.md) 閉店後の残数入力 | ○（確定のやり直しも可） | ○ |
| [SCR-06](SCR-06_sales.md) 売上 | ○ | × |
| [SCR-07](SCR-07_products.md) 商品と在庫 | ○ | △ 見るだけ |
| [SCR-08](SCR-08_instagram.md) Instagram 投稿文の下書き | ○ | × |
| [SCR-09](SCR-09_users.md) 利用者の管理 | ○ | × |
| [SCR-10](SCR-10_product-form.md) 商品の登録 | ○ | × |
| [SCR-11](SCR-11_settings.md) お店の設定 | ○ | × |

スタッフが使えない画面の URL を開いたときは「この画面は店長だけが使えます」と出してホームへ戻す。

## 全画面共通のきまり

| 項目 | 内容 |
|---|---|
| 画面の大きさ | スマホのブラウザで縦向きに使う（幅 360〜430px を基本）。パソコンでは中央に同じ幅で表示する。 |
| 文字とボタン | 本文 15px 以上、ボタンや押せるところは 44px 以上。専門用語を使わず、やさしい日本語で書く。 |
| ヘッダー | 見出しと補足。前の画面に戻る画面は左上に「‹ もどる」。 |
| タブバー（画面の下） | 店長：ホーム／注文／売上／商品。スタッフ：ホーム／注文／商品。ログイン画面には出さない。 |
| 色の使い方 | 主な操作はオレンジ（#B4410A）、状態「準備完了」や「明日も販売」は青、「受付」や「廃棄」はオレンジのラベル。色だけで区別せず、文字でも出す。 |
| 短いお知らせ | 保存や状態の変更のあとは、画面下に短く結果を出す。取り消せる操作には「元にもどす」を付ける。 |
| 入力のエラー | まちがえた欄を赤い枠にし、その下にどう直せばよいかを書く。 |
| 通信できないとき | 「インターネットにつながっていません」と出し、入力中の数は端末に一時保存して消さない。 |
| 日付 | 日本時間で扱う。日付は「12月5日（土）」、短いときは「12/5」。 |
| 定休日 | 設定で持つ（初期値 水曜。SCR-11 で店長が変える）。前の営業日の計算や受け取り日の選択に使う。 |

## データの一覧

| データ名 | 名前 | 主な項目 |
|---|---|---|
| users | 利用者 | 名前、ログインID、パスワードのハッシュ、役割（店長／スタッフ）、利用中かどうか |
| products | 商品 | 商品名、価格、賞味期限の日数、アレルゲン、原材料、内容量、保存方法、写真、ネット出品の対象、販売中かどうか、並び順 |
| lots | 製造ロット | 商品、製造日、期限日、作った数、残り数 |
| daily_production | 製造数 | 日付、商品、製造数、確定した人・日時 |
| daily_closing | 閉店後の記録 | 日付、商品、前日の残り、製造数、並べた数、残り、明日に回す数、期限切れの廃棄数、試食・割れなど、売れた数、価格、売上金額、確定した人・日時 |
| orders | 注文 | 窓口（店頭／電話／ネット）、お名前、電話番号、受け取り日・時間、状態、メモ、合計金額、登録した人 |
| order_items | 注文の明細 | 注文、商品、数、登録時の価格 |
| stock_adjustments | 在庫修正の記録 | 商品、増減、直した人、日時 |
| settings | 設定 | お知らせする在庫数（初期値 5）、定休日（初期値 水曜）。店長が SCR-11 で変える。AI のモデル ID は .env の ANTHROPIC_MODEL |

データの構造は STEP2 を見越して、注文に「窓口（店頭／電話／ネット）」を持たせ、注文の状態を増やせるようにしておく。

## 設計書の直し方

md と html は `02_design/tools/screen_docs/screens_data.py` から生成している。直すときは `screens_data.py` を直し、プロジェクトのフォルダで `python3 02_design/tools/screen_docs/gen_docs.py 02_design/screens` を実行する（md・html を手で直さない）。
