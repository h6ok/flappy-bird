/** 日本語テキスト。キーは en.js と同じ。 */
export default {
  tagline: '紺碧の海岸を駆けるレールシューター',
  stage: { coast: '紺碧の海岸', reef: '沈める珊瑚礁' },
  campaign: {
    title: '海岸の海図', places: '行き先', stage: 'ステージ{number}', fly: '出撃する', story: 'ストーリー', back: 'タイトルへ', noRank: '未出撃',
    unknown: '未知の海域', locked: '「{stage}」をクリアすると進めます。', uncharted: 'この先は、まだ誰も海図にしていない。',
    status: { open: '{name}', cleared: '{name}、クリア済み', locked: '{name}、未開放', uncharted: '未知の海域' },
  },
  briefing: {
    label: 'ブリーフィング', launch: '発進', chart: '海図に戻る',
    loading: 'ステージを準備中', waiting: '準備ができしだい発進します', ready: '準備完了', leaving: 'まもなく発進',
    failed: 'ステージを読み込めませんでした。通信環境を確認して、もう一度お試しください。', retry: 'もう一度試す',
    coast: [
      ['進路', '海面すれすれを飛び、岩の柱と古い信号リングの間を抜ける。'],
      ['敵影', 'ダート、ガンシップ、機雷。海岸の中ほどを、ハロウが守っている。'],
      ['目標', 'ウォーデン。両腕に砲台、鉄の扉の奥に心臓がある。'],
    ],
    reef: [
      ['進路', '珊瑚のアーチと海藻の塔を抜け、船の墓場へ。途中で日が沈む。'],
      ['生き物', '魚の群れ、唾を吐くイソギンチャク、鎧ガニ、漂うクラゲ。'],
      ['目標', 'アンダートウ。体に並ぶ腫れた光と、開いた喉を狙え。'],
    ],
  },
  story: { label: 'ストーリー', skip: 'スキップ', log: 'ログ', logTitle: 'これまでの会話', close: '閉じる' },
  objective: { coast: '敵陣を突破し、ウォーデンを沈黙させろ', reef: '光る珊瑚礁を越え、アンダートウを静めろ' },
  difficulty: { easy: 'イージー', normal: 'ノーマル', hard: 'ハード' },

  menu: {
    label: 'メインメニュー', start: '出撃', settings: '設定', controls: '操作方法', back: '戻る',
    paused: 'ポーズ', resume: '再開', restart: '最初からやり直す', title: 'タイトルへ戻る',
    best: 'ベスト記録', rank: 'ランク{rank}',
  },
  prompt: {
    keyboard: '<kbd>↑</kbd><kbd>↓</kbd> 選択 <kbd>Enter</kbd> 決定',
    mouse: 'クリックで決定',
    gamepad: '<kbd>スティック</kbd> 選択 <kbd>A</kbd> 決定 <kbd>B</kbd> 戻る',
    touch: 'タップで決定',
  },

  settings: {
    sound: 'サウンド', music: '音楽', sfx: '効果音', off: 'オフ', percent: '{value}パーセント',
    mission: 'ミッション', difficulty: '難易度', difficultyNote: '次の出撃から反映されます。',
    handling: '操作', language: '言語',
    touchSide: 'タッチスティック', left: '左手', right: '右手',
    invertY: '上下操作を反転', invertYNote: '上で下降、下で上昇',
    reducedMotion: '動きを減らす', reducedMotionNote: '揺れ・点滅・動きを控えめに',
    mouse: 'マウス操縦', mouseNote: '飛行中にクリックで切り替え',
    rumble: '振動', rumbleNote: 'ゲームパッドとスマートフォン',
  },

  controls: {
    device: '操作デバイス', keyboard: 'キーボード', mouse: 'マウス', gamepad: 'パッド', touch: 'タッチ',
    steer: '移動', fire: 'ショット', lock: 'ロックオン', boost: 'ブースト', brake: 'ブレーキ', roll: 'ローリング', bomb: 'スマートボム',
    pause: 'ポーズ', takeOver: 'マウスに切替',
    arrows: '矢印キー', holdSpace: 'Space長押しで離す', doubleTapKeys: '← → を2回',
    clickInFlight: '飛行中にクリック', point: 'カーソル', leftButton: '左ボタン', rightButton: '右ボタン', holdLeft: '左長押しで離す',
    leftStick: '左スティック', dpad: '十字キー', holdA: 'A長押しで離す', menuButton: 'メニュー',
    dragStick: 'スティック側をドラッグ', fireButton: 'ショットボタン', holdFire: 'ショット長押しで離す', boostButton: 'ブーストボタン',
    brakeButton: 'ブレーキボタン', rollButton: 'ロールボタン', flick: 'フリック', doubleTap: '2回タップ', bombButton: 'ボムボタン', topRight: '画面右上',
  },

  results: {
    clear: 'ミッション成功', over: 'ミッション失敗', score: 'スコア', rank: 'ランク',
    hits: '撃破数', accuracy: '命中率', chain: '最大連鎖', formations: '編隊撃破', damage: '被ダメージ', lives: '残機',
    record: '新記録', best: 'ベスト {score}', again: 'もう一度出撃', retry: '再挑戦', next: '次へ', chart: '海図へ',
  },

  next: {
    top: '最高ランク達成', close: '次のランクまであと少し', lost: 'ミッションを成功させればランクアップ',
    one: '{a}でランク{rank}', two: '{a}、{b}でランク{rank}', goal: '次の目標：{a}',
    hits: 'あと{value}機撃破', accuracy: '命中率{value}%', chain: '{value}連鎖',
    formations: '編隊撃破あと{value}つ', damage: '被ダメージ{value}以下', lives: '残機{value}',
  },

  hud: {
    score: 'スコア', hits: '撃破', chain: '連鎖 ×{count}', phase: 'フェーズ{phase}', bossHealth: 'ボスの耐久力', pause: 'ポーズ',
    lives: '残り{count}機', shield: 'シールド', low: '危険', boost: 'ブースト', recharging: '回復待ち', boosting: '加速中', braking: '減速中',
    noBombs: 'ボムなし', twin: 'ツイン', lock: 'ロック',
    obstacle: '障害物', behind: '後方注意', shieldLow: 'シールド低下',
  },
  pop: { part: '部位破壊', freed: '光を解放', formation: '編隊撃破', gates: 'リング全通過', bonus: 'ボーナス', ring: 'リング {index}/{count}' },
  toast: {
    ring: 'シールド回復', ringValue: '+30', bomb: 'スマートボム', bombValue: '+1', laser: 'ツインレーザー', laserValue: '装備',
  },
  banner: {
    mission: 'ミッション{number}',
    lost: 'ランサー大破', rebuilt: '予備機で復帰', livesOne: '残り1機', livesMany: '残り{count}機',
    warning: '警告', rising: { coast: '巨大兵器、海中より浮上', reef: '巨大な生き物、礁の下より浮上' },
  },
  rollHint: { keyboard: 'Q / E でロール', mouse: 'Q / E でロール', gamepad: 'LB / RB でロール', touch: 'フリックでロール' },
  hint: {
    steer: '移動', fire: 'ショット（長押しでロック）', boost: 'ブースト', brake: 'ブレーキ', roll: 'ロール', bomb: 'ボム',
    move: '移動', left: '左', right: '右', stick: 'スティック',
    touchSteer: 'ドラッグで移動', touchFire: 'ショット長押しでロックオン', touchRoll: '横フリックでロール',
  },
  touch: {
    fire: 'ショット', boost: 'ブースト', brake: 'ブレーキ', bomb: 'ボム', roll: 'ロール',
    fireLabel: 'ショット、長押しでチャージ', boostLabel: 'ブースト', brakeLabel: 'ブレーキ', bombLabel: 'スマートボム', rollLabel: 'ローリング',
  },

  boss: {
    warden: 'ウォーデン', wardenTitle: '海に沈んだ灯台要塞',
    undertow: 'アンダートウ', undertowTitle: '珊瑚礁の大海蛇',
    harrow: 'ハロウ', harrowTitle: '重迎撃機',
  },
  speaker: {
    mara: 'マーラ', maraRole: '管制官', tobi: 'トビー', tobiRole: 'ランサー2',
    quill: 'クイル', quillRole: 'ランサー3', warden: 'ウォーデン', wardenRole: '正体不明の機械',
  },
  radio: {
    'Lancer One, the coast is yours. Weapons free.': 'ランサー1、海岸は任せたわ。攻撃を許可します。',
    'Tap for lasers. Hold for the big green one.': '軽く押せばレーザー、長押しで緑のデカいのが出るぜ。',
    'Wobbly ones! Lock on and let go!': 'ふらふら飛ぶやつだ！ロックオンして放て！',
    'Old signal hoops ahead. Thread them if you dare.': '前方に古い信号リング。腕に自信があるなら、くぐってみて。',
    'Heavy contact, high and behind. It is a Harrow!': '後方上空に大型反応。ハロウよ！',
    'I lit this coast once, when the lamps were ours.': '灯台が味方だった頃、ここの灯はわしがともしておった。',
    'He gets poetic near water. Eyes up!': '海に来ると詩人になるんだよな。ほら、前を見ろ！',
    'Two gunships. Someone woke the good silver.': 'ガンシップが2機。とっておきを出してきたな。',
    'The water is boiling ahead. That is no ship.': '前方の海面が沸き立ってる。あれは船じゃない。',
    'The Warden. It was built to keep us out.': 'ウォーデンだ。我々を締め出すために造られた。',

    'Whole flight down! Show-off.': '編隊まるごと撃墜！見せつけてくれるね。',
    'Six flights. They will write reports about you.': '6編隊か。敵の報告書はおまえの話でもちきりだな。',
    'Lasers bounce off! Hold fire, then let go!': 'レーザーが弾かれる！長押しで溜めて、放て！',
    'Three birds, one very green stone!': '緑の一発で3機まとめてだ！',
    'A barrel roll turns their shots away. Use it.': 'ローリングで敵弾を弾ける。使え。',
    'The scenery bites back! Mind the stone.': '景色に噛みつかれたぞ！岩に気をつけろ。',
    'Shield critical. Find a repair ring.': 'シールド危険域。修理リングを探して。',
    'Last airframe, Lancer. Make it count.': 'これが最後の機体よ、ランサー。大事に使って。',
    'Spare airframe is live. You are back in.': '予備機、起動完了。戦線に復帰して。',
    'Rammer behind you! Break off its line!': '後ろから突撃機！進路から離れて！',
    'Contacts on your six, coming past!': '真後ろに敵影、追い抜いてくる！',
    'Missed a hoop. I saw nothing.': 'ひとつ外したな。俺は何も見てないぜ。',
    'Every hoop. The old crew would salute you.': '全部くぐったのね。昔のクルーも敬礼するわ。',

    'It is running. Let it carry the story home.': '逃げていく。放っておけ、噂を持ち帰らせてやれ。',
    'Pods gone. Now crack the middle.': 'ポッドは片づいた。次は中央を叩き割れ。',
    'One pod down! Get the other!': 'ポッドひとつ撃破！もう片方もいけ！',
    'The Harrow is confetti! Drinks on me!': 'ハロウは紙吹雪だ！今夜は俺のおごり！',

    'COAST CLOSED. TURN BACK OR SINK.': '海岸ハ閉鎖。引キ返セ。サモナクバ沈メ。',
    'Batteries on both arms. Take them off.': '両腕に砲台がある。もぎ取ってやれ。',
    'One arm off! Same again, please!': '片腕もらった！もう一本も頼む！',
    'ARMS LOST. LANTERN LIT.': '両腕喪失。灯火点灯。',
    'The lantern sweeps the marked zone. Stay out of it.': '印の範囲を灯火がなぎ払うわ。中に入らないで。',
    'DARK. ALL HANDS TO THE HEART.': '消灯。全力ヲ心臓ヘ。',
    'There is its heart! Hit the glowy bit!': '心臓が見えた！光ってるところを撃て！',
    'It is going to ram! Cross to the other side!': '体当たりが来る！反対側へ逃げて！',
    'It is cooking itself. Every shot counts double now.': '自分の熱で焼けておる。今なら威力は倍だ。',
    "Light's out, big guy! Lancer, you beauty!": '消灯だぜ、デカブツ！ランサー、最高だ！',

    'There it is. It is... beautiful. Keep moving, Lancers.': '来たわ。……なんて、きれい。ランサー各機、動き続けて。',
    'Undertow. Easy now, old friend. Easy.': 'アンダートウ。落ち着け、古い友よ。落ち着くんだ。',
    'Its gills are swollen with light. Aim there.': 'えらが光って腫れてる。狙うのは、そこよ。',
    'It coils when it is afraid. The lights on its flank!': '怯えると、とぐろを巻くんだ。脇腹の光を狙え！',
    'Are we flying through it? We are flying through it!': 'これ、あいつの輪の中だよな？ 輪の中を飛んでるよな！？',
    'The last light is in its throat. Wait until it opens.': '最後の光は喉の奥よ。口を開けるまで待って。',
    'So we wait for the teeth. Lovely. Big fan of the teeth.': 'つまり、牙が見えたら撃て、と。いいね、牙。大好きだ。',
    'The lights are gone. Hold your fire, all of you.': '光が消えた。全機、もう撃たんでくれ。',
    'It is breathing easy. Look, it is swimming away.': '呼吸が落ち着いてる。……見て、泳いでいくわ。',
  },

  unsupported: {
    title: 'このブラウザではゲームを表示できません',
    reason: 'SKYLANCEには、ブラウザの3D描画機能「WebGL 2」が必要ですが、起動できませんでした。次の方法をお試しください。',
    acceleration: 'ブラウザの設定で「ハードウェア（グラフィック）アクセラレーション」を有効にし、ブラウザを再起動する。',
    browser: 'ブラウザを更新するか、最新のChrome、Edge、Firefox、Safariで開く。',
    tabs: '3Dグラフィックを使っているほかのタブを閉じてから、もう一度試す。',
    retry: 'もう一度試す',
  },
};
