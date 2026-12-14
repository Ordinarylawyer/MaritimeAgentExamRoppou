# 誤りの報告・修正の提案のしかた

## 報告・提案（Issue）

- 条文の誤り・出題実績の誤り（網掛けや【　】の年度・問題番号の間違い、抜け）は、[Issue](https://github.com/Ordinarylawyer/MaritimeAgentExamRoppou/issues) でお知らせください。
- 根拠（条文は e-Gov 法令検索の施行日、出題実績は国土交通省が公表している試験問題・模範解答の年度と問題番号）を添えていただけると助かります。
- GitHub のアカウントが要ります。

## 何を直すか（どのファイルを直すか）

| 直したいもの | 直すファイル |
| --- | --- |
| 条文・出題実績の網掛け・【　】のラベル・◇◆の問題文 | `markdown/*.md`（本文の正本。PDFもページもここから作ります） |
| ダウンロードできるPDFの説明・ページ数 | `data/files.json`（PDFを作り直したら、ページ数もここで直します） |
| 検索のしかた（語の正規化、条番号の読み取り、絞り込み） | `site/js/search.mjs`（`tests/search.mjs` が検査します） |
| 画面（検索結果の並べ方・ダウンロードの一覧） | `site/js/app.mjs`・`site/index.html`・`site/css/app.css` |
| markdown からページのデータを作る処理 | `tools/build-data.mjs`（`tests/data.mjs` が検査します） |
| アイコン | `tools/icon/icon.svg` を直し、`sh tools/render-images.sh` で PNG を作り直す |
| ソーシャルプレビュー | `docs/social-preview.png`（ページの OG 画像にも使っています） |

## 手元で動かす

Node.js 22 以上。依存パッケージはありません。

```sh
node tests/run.mjs          # 検査（markdown からデータを作り直して確かめます）
node tools/build-site.mjs   # site/ をそろえる（条文データ・PDF・OG画像）
python3 -m http.server -d site 8000   # http://localhost:8000/ で開く
```

`site/js/data.mjs`・`site/pdf/`・`site/og-image.png` は `markdown/` と `pdf/` から作られるものなので、コミットしません（`.gitignore` 済み）。公開時は GitHub Actions（`.github/workflows/pages.yml`）が同じ手順で作ります。

## 守ってほしいこと

- **外部との通信をしない**：ページは、入力した語をブラウザの外に出さないことを約束しています。`fetch`・`XMLHttpRequest`・`WebSocket` などの通信、`localStorage` などの保存、外部のスクリプト・スタイル・フォント・画像の読み込みは加えないでください（`tests/privacy.mjs` が検査します）。条文は、作っておいた ES モジュール（`site/js/data.mjs`）として読み込みます。CSP で `style` 属性も使えないので、見た目は CSS のクラスで付けてください。
- **依存パッケージを増やさない**：ビルドは Node.js の標準機能だけで行います。
- **本文は markdown/ が正本**：ページの表示だけを直して、条文の中身を変えないでください。条文を直すときは `markdown/*.md` を直し、PDFを作り直すときはページ数（`data/files.json`）も合わせてください。
- **根拠を書く**：条文・出題実績を変える Pull Request には、根拠（法令名と施行日、試験の年度・問題番号）と確認した日を書いてください。

## 公開（GitHub Pages）

`main` に入ると `.github/workflows/pages.yml` が検査 → `site/` の組み立て → 公開を行います。リポジトリの Settings → Pages で、発行元（Source）を **GitHub Actions** にしておく必要があります。
