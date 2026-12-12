---
id: privacy
title: プライバシーと Cookie
order: 10
updated: 2026-12-12
---

## ローカルデータ

路線図、駅、路線、ビューはすべて**ブラウザ内にローカル保存**（IndexedDB）されます。アカウントは不要で、プロジェクトがサーバーに送信されることはありません。

## 利用統計（Google Analytics）

WikiTransport は、**統計目的のみ**（全体的な利用状況の把握とエディタの改善）で Google Consent Mode 対応の **Google Analytics** を使用しています。広告ストレージおよび広告のパーソナライズは常に無効です。

## Cookie バナー

初回訪問時、画面左下に控えめなウィジェットが表示されます：

- **同意する** — 匿名の利用統計を許可します。
- **拒否する** — 分析ストレージ（`analytics_storage: denied`）を即座に無効化し、設定をブラウザに保存します。

選択内容は `localStorage`（`wikitransport_analytics_consent`）に保存され、次回以降の訪問時にも記憶されます。
