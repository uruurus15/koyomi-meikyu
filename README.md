# こよみの地下迷宮探検

`index.html` をブラウザで開くだけで、こよみが自分で地下を下りていく。
WASD / 矢印で移動、Space で杖を振る、Shift で回避(ゲームパッドも可)。4 秒さわらなければ自動に戻る。クリックかキーで音が出る。
階段のそばの石の祭壇で、お金を使って攻撃・体力・狐火を強化できる。手で遊ぶときは選ぶ画面が出て(←→ で選ぶ、Space で買う、Shift で閉じる。マウスも可)、自動のときは勝手に買う。段階は左上に出る。
はじめの一回だけ、里に入口が生えてくる導入が流れる(押すと次へ、Esc でとばす。`?intro=1` でもう一度)。

地下15階(主の間ひとつ)の奈落のヒュドラを鎮めて大きなかがり火をともすと踏破(早回しで約22分)。敵は中ボス(3・6・9・12階)を倒すごとに顔ぶれが変わる。倒れたら地下1階から。

2段目の攻撃では狐火が前へ飛び、敵を貫く。狐火の強化で傷と届く距離が伸びる。
罠は、突き出る槍・振り子の刃・炎を吐く石の顔・踏むと矢が飛ぶ石板・火薬樽(杖か狐火で火がつく)。どれも敵にも効く。

## 作り直す
    npm install
    node build.mjs

## 調べる
    node tests/sim.mjs     # 自動操作で何階も早回し(詰まり・めり込み・階の秒数・死亡)。ONE=1 SEEDS=24 MIN=50 で 1 周ずつ、踏破率・主の秒数・強化の進みも出る
    node tests/traps.mjs   # 罠と仕掛けの置き場と働き
    node tests/altar.mjs   # 手で遊ぶときの祭壇(選ぶ・買う・閉じる・自動に戻る)
    node tests/jitter.mjs  # 自動操作のこよみが同じ場所で震えていないか
    node tests/sound.mjs   # 効果音の壊れと無音
    node tests/music.mjs   # 曲の譜の間違いと、楽器の音の壊れ

## 中身
- `src/sim.js` `dungeon.js` `ai.js` … 遊びの中身(DOM なし)
- `src/view.js` `world.js` `models.js` `monsters.js` `textures.js` … 描画
- `src/herolit.js` … こよみの一枚絵に、その場の明かりと影をつける(絵そのものは変えない)
- `src/bosses.js` … 主 5 体(骸骨王・大ガエル・ゴーレム・溶岩ワーム・ヒュドラ)の体と動き。技の表は `sim.js` の BOSSES
- `src/hero.js` `art.js` `audio-core.js` … 小狐こよみの十日めぐり(../koyomi)から写したもの。こよみは設定どおり御幣の杖と狐火
- `src/sound.js` 効果音と曲の切りかえ、`src/music/` 曲の譜(songs.js)と和楽器の合成(小狐こよみから写した inst.js・score.js・player.js)
- `src/intro.js` `satoart.js` `sky.js` `season.js` … 導入の場面と里の絵(里の絵は小狐こよみから写したもの)
- 画面の試し: `__game.state()`、`__game.act('depth', {depth: 3})`、`act('die')`、`act('god')`、`act('win')`(踏破の場面)、`act('seconds', {s: 5})`
