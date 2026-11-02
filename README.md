# トレーニングタイマー

Elm 画面の各レシピの開始ボタンと停止ボタンで操作し、Raspberry Pi 4 のスピーカーで案内します。画面を閉じても継続します。残り時間の表示や状態の定期取得はありません。

- 実行先: `tsukimi@192.168.50.232:/home/tsukimi/train`
- 操作画面: `http://192.168.50.232:8765`
- 実行環境: Node.js 24、Open JTalk、ALSA の `aplay`
- Elm のビルド: 開発用 Mac

## コード

| ファイル | 役割 |
| --- | --- |
| `workouts.ts` | レシピ・秒数・読み上げ内容 |
| `timer.ts` | レシピの進行・二重起動防止・停止 |
| `audio.ts` | Open JTalk で合成して aplay で再生 |
| `server.ts` | 画面の配信とレシピ一覧・開始・停止API |
| `main.ts` | LAN アドレスでサーバーを起動 |
| `src/Main.elm` | 開始・停止ボタン |

## 開発

Mac に Node.js 24、Nushell、just、Command Line Tools が必要です。

```nu
npm ci
just check
```

`just check` は型検査・テスト・Elm ビルドを実行します。ビルド時に setem でレコードのセッターも生成します。Chrome を使った画面のテストは `npm run test:ui` です。テストでは合成・再生を代替し、実際の音は出しません。

## Pi の準備

Node.js 24 を用意し、Open JTalk・日本語辞書・ALSA をインストールします。

```nu
ssh tsukimi@192.168.50.232 sudo apt-get install -y open-jtalk open-jtalk-mecab-naist-jdic alsa-utils
```

音声モデルを一度インストールします。使用するのは [NIT ATR503 M001](https://open-jtalk.sourceforge.net/)（名古屋工業大学・東京工業大学、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）です。

```nu
ssh tsukimi@192.168.50.232 curl -fL https://downloads.sourceforge.net/open-jtalk/hts_voice_nitech_jp_atr503_m001-1.05.tar.gz -o /tmp/train-voice.tar.gz
ssh tsukimi@192.168.50.232 sudo mkdir -p /usr/local/share/open-jtalk
ssh tsukimi@192.168.50.232 sudo tar -xzf /tmp/train-voice.tar.gz -C /usr/local/share/open-jtalk
ssh tsukimi@192.168.50.232 aplay -L
```

再生先は ALSA の `default` を使います。Pi 側で既定出力をスピーカーに設定してください。アプリ側のデバイス設定はありません。

## デプロイ

```nu
just deploy
```

検査と Elm ビルド後にコードと画面を転送し、`train.service` を更新・再起動します。初回は自動起動も有効にします。

```nu
ssh tsukimi@192.168.50.232 sudo -n systemctl enable train.service
```

音声の事前生成や転送は不要です。読み上げのたびに Pi 上で一時 WAV を生成し、再生後に削除します。停止時は合成中・再生中のプロセスを終了してから一時ファイルを削除します。実行時のインターネット接続は不要です。

レシピの追加・変更は `workouts.ts` を編集して `just deploy` します。準備と各ステップの計測は案内音声の終了後に始まります。合成・再生が遅れた場合、古いカウントダウンはスキップします。Pi を再起動すると実行中のレシピは停止します。

合成・再生のエラーはログに出力します。

```nu
ssh tsukimi@192.168.50.232 journalctl -u train.service -n 50 --no-pager
```

## 公開範囲

`main.ts` で指定した LAN アドレスだけで待ち受けます。Host と操作APIの Origin を確認し、別サイトからのブラウザ経由の操作を拒否します。

ログイン認証はありません。信頼する自宅 LAN 内だけで使い、ファイアウォールで接続元を自宅サブネットに限定してください。Funnel やルーターのポート開放で一般公開しないでください。
