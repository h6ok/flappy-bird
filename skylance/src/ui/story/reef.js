/**
 * Stage 2, Sunken Reef. Quill gives his word before the flight and keeps it
 * after: the lamps were a light for something asleep. Nothing said on stage 1
 * is taken back (see the notes in index.js). Undertow is not killed; what is
 * shot are the swollen lights that torment it.
 */
export default {
  before: [
    {
      id: 'reef-glow', picture: 'glow', music: 'deep', cast: [],
      lines: [
        { text: { en: 'The third evening without a lamp. Every night, the sea off the coast glows a little brighter.', ja: '灯が消えて、三度目の夕暮れ。沖の海は、夜ごとに明るさを増していた。' } },
        { text: { en: 'Coral stands where there was only sand a week ago. It opens and closes, slowly, like something breathing.', ja: '砂地だったはずの海に、珊瑚が森をつくっている。ゆっくりと、息をするように揺れながら。' } },
        { text: { en: 'And beneath it, something is swimming in circles.', ja: 'そしてその下を、何かがぐるぐると泳いでいる。' } },
      ],
    },
    {
      id: 'reef-graves', picture: 'graves', music: 'deep', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { speaker: 'mara', mood: 'calm', text: { en: 'Flight control to Lancers. What do you see out there?', ja: '管制よりランサー各機。そっちの様子は？' } },
        { speaker: 'tobi', mood: 'worried', text: { en: 'Ships. Dozens of them, all the ones the Warden sank. And somebody has moved in.', ja: '船だ。何十隻もある。ウォーデンにやられた船だよ。……で、もう誰かが住みついてる。' } },
        { speaker: 'tobi', mood: 'smile', text: { en: 'Careful with the pretty ones. They spit. Ask me how I know.', ja: 'きれいなやつには気をつけろよ。唾を吐く。なんで知ってるかは聞くな。' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'The long one is circling under the wrecks. Every night it comes a little closer to the harbour.', ja: '例の長い反応は、沈没船の下を回ってる。夜ごとに、港へ近づいてきてるわ。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'Undertow. That is what the keepers called it. It always slept closest to the lamp.', ja: 'アンダートウ。灯台守は、そう呼んでおった。いつも灯のいちばん近くで眠っていたやつだ。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'It has a name? You people gave it a name?', ja: '名前があるのか？ 待てよ、名前までつけてたのか？' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'You told us the Warden was built to keep us out.', ja: 'ウォーデンは、私たちを締め出すために造られた。そう言ったわよね。' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'And so it was. You never asked what from.', ja: 'そのとおりだ。何から遠ざけるためかは、誰も聞かなかった。' } },
        { speaker: 'quill', mood: 'worried', text: { en: 'Help it find some rest first. Then I will tell you everything. My word as a keeper.', ja: 'まず、あれを楽にしてやってくれ。戻ったら全部話す。灯台守の名にかけて。' } },
        { speaker: 'mara', mood: 'calm', text: { en: 'I will hold you to that. Lancer One, aim for the swollen lights. I think they are what hurts it.', ja: '約束よ。ランサー1、狙うのは腫れて光っているところ。たぶん、あれが苦しめてるの。' } },
      ],
    },
  ],
  after: [
    {
      id: 'reef-parting', picture: 'parting', music: 'story', cast: [],
      lines: [
        { text: { en: 'The fury goes out of Undertow like a flame. For the length of a breath, it looks at Lancer One.', ja: 'アンダートウから、怒りの色がすっと引いた。ほんのつかのま、その目がランサー1を見つめる。' } },
        { text: { en: 'Then the long back turns, and slips away towards the open sea.', ja: 'それから長い背をひるがえし、沖へとすべるように泳ぎ去っていった。' } },
      ],
    },
    {
      id: 'reef-wake', picture: 'wake', music: 'story', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { speaker: 'tobi', mood: 'smile', text: { en: 'It said goodbye. You all saw that, right? It said goodbye!', ja: '今、挨拶したよな？ 見ただろ、みんな！ さよならって言ったぞ！' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'It is not even slowing down for the harbour. It never wanted us. It only wanted to get past.', ja: '港には目もくれないわ。……狙ってたんじゃない。ただ、通り抜けたかっただけなのよ。' } },
        { speaker: 'tobi', mood: 'worried', text: { en: 'Get past us, to where? What does something that big run away from?', ja: '通り抜けて、どこへ？ あんなデカいやつが、いったい何から逃げるんだ？' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'Quill. You gave your word.', ja: 'クイル。約束したわよね。' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'I did. Follow me in. There is a room you should see.', ja: 'ああ。ついてきてくれ。見せたい部屋がある。' } },
      ],
    },
    {
      id: 'reef-keeper', picture: 'lamproom', music: 'story', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { text: { en: 'High in the cliffs, a lamp room that has been dark for years. Quill still wears the key.', ja: '断崖の上に、何年も前に灯の消えた灯室があった。鍵は今も、クイルの胸に下がっている。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'The lamps were never for the ships. They were for what sleeps below.', ja: '灯台の灯はな、船のためじゃない。海の底で眠るもののために、ともしていたんだ。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'A night light. For a hundred years, you kept a night light for... for that eye?', ja: '夜の明かりか？ 百年も、あの……あのでっかい目玉のために？' } },
        { speaker: 'quill', mood: 'smile', text: { en: 'It is afraid of the dark. As long as it saw a light, it slept, and so did all the others.', ja: 'あれは、暗いのが怖いのさ。灯が見えていれば眠っていられる。ほかのみんなも、一緒にな。' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'And the ships? The Warden fired on them for eleven years, Quill.', ja: 'じゃあ、船は？ ウォーデンは十一年間も、船を撃ち続けたのよ。' } },
        { speaker: 'quill', mood: 'worried', text: { en: 'I used to wave them around the quiet water. Eleven years ago I was tired, and I went home.', ja: '静かな海には入るなと、昔はわしが手を振っておった。十一年前、わしは疲れて、持ち場を離れた。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'I thought the machine could manage alone. It did, the only way a machine knows.', ja: 'あとは機械に任せればいいと思った。……機械は守ったさ。機械なりの、やり方でな。' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'We put out that lamp, and you let us.', ja: '私たちがあの灯を消すのを、あなたは止めなかった。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'Four hundred people wanted to go home. I hoped it was only an old man’s fear.', ja: '四百人が、家に帰りたがっていた。……年寄りの取り越し苦労であってくれと、願ったんだ。' } },
        { speaker: 'tobi', mood: 'calm', text: { en: 'You should have said so. But all right. How do we get it back to sleep?', ja: '言ってくれりゃよかったんだ。……まあいいさ。で、どうすりゃまた眠ってくれる？' } },
        { speaker: 'quill', mood: 'stern', text: { en: 'There is a second lamp, inland, in the valley. If its glass is whole, it can burn again.', ja: '内陸の谷に、もうひとつ灯がある。ガラスさえ無事なら、もう一度ともせるはずだ。' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'Then that is where you go next. And Quill? No more secrets.', ja: 'それなら、次の行き先は決まりね。それからクイル、隠しごとはもうなしよ。' } },
        { text: { en: 'Behind the old glass, far inland, the valley has begun to glow.', ja: '古いガラスの向こう、陸のずっと奥で、谷がぼんやりと光りはじめていた。' } },
      ],
    },
  ],
};
