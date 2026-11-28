# grad-experiment

在宅版 本実験システム(jsPsych 8)。仕様は [CLAUDE.md](CLAUDE.md)。

## ローカルでの起動

ES modules を使っているため、`index.html` をダブルクリック(`file://`)では動きません。リポジトリの直下でローカルサーバーを起動して開きます。

```
python -m http.server 8000
```

ブラウザ(PCの Chrome か Edge)で開く:

```
http://localhost:8000/?pid=P01&order=1&debug=1
```

## URLの形式

| パラメータ | 形式 | 例 |
| --- | --- | --- |
| `pid` | `P` + 2桁の数字(必須) | `P01` |
| `order` | 1〜10 の整数(必須)。条件の順番(Williams計画) | `1` |
| `debug` | `1` のときだけ開発用モード(任意) | `1` |

次のような URL はエラー画面で止まります:`?pid=X1&order=1`、`?pid=P01&order=11`、`?pid=P01`(order なし)。

debug モードでは本番が各30試行・休憩5秒になり、データは OSF に送らずダウンロードだけになります。
