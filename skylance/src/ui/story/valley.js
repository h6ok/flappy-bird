/**
 * Stage 3, Spore Valley. Tobi, who jokes, goes quiet: he grew up here, and the
 * dream found his fear first. The moths were always there, and never wanted more
 * than a light. Nobody kills the Velvet Queen: she folds her wings over her
 * young. Behind her stands the lamp that nobody put out, only forgot.
 */
export default {
  before: [
    {
      id: 'valley-mist', picture: 'mist', music: 'deep', cast: [],
      lines: [
        { text: { en: 'The road inland ends in mist. What used to grow knee-high here now stands taller than the houses.', ja: '内陸への道は、霧の中で途切れていた。膝ほどだったキノコが、今は家よりも高い。' } },
        { text: { en: 'No birds. No wind. Only a fine gold dust that falls and falls, without a sound.', ja: '鳥も鳴かず、風もない。金色の粉だけが、音もなく降りつづけている。' } },
        { text: { en: 'And on every stem, wings. Closed, for now.', ja: 'そして、どの幹にも翅があった。……今はまだ、閉じている。' } },
      ],
    },
    {
      id: 'valley-home', picture: 'home', music: 'deep', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { speaker: 'mara', mood: 'calm', text: { en: 'Flight control to Lancers. The second lamp is at the far end. Tobi, you know this valley. Talk to us.', ja: '管制よりランサー各機。二つめの灯は、谷のいちばん奥よ。トビー、地元でしょ。何か聞かせて。' } },
        { speaker: 'tobi', mood: 'away', text: { en: '...That is my window. The one with the wings on it.', ja: '……あれ、俺の部屋の窓だ。翅が、びっしり貼りついてるやつ。' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'Tobi?', ja: 'トビー？' } },
        { speaker: 'tobi', mood: 'worried', text: { en: 'I used to be scared of moths. How they knock on the glass at night and want to come in. Go on, laugh.', ja: '子どものころ、蛾が怖くてさ。夜になると窓を叩くだろ、入れてくれって。……笑えよ。' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'Nobody is laughing. The dream grows whatever it finds, and it finds fear first.', ja: '誰も笑わんさ。夢は、見つけたものを育てる。まっ先に見つかるのが、恐れだ。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'So those are mine? I did that?', ja: 'じゃあ、あれは……俺のか？ 俺が、あんなにしたのか？' } },
        { speaker: 'quill', mood: 'smile', text: { en: 'They were always here, only small. And all they ever wanted was the light in your room.', ja: 'もとからいたさ、小さいのがな。あれはただ、おまえさんの部屋の明かりが恋しかっただけだ。' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'They still do. Lancer One, a full charge is a light. The moths will come to it, and the sleepers will wake.', ja: '今もそうよ。ランサー1、溜めきったチャージは灯と同じ。蛾は寄ってくるし、眠る群れは目を覚ます。' } },
        { speaker: 'tobi', mood: 'away', text: { en: 'So we fly dark. Past my old house. In the dark. Great.', ja: 'つまり、明かりなしで飛ぶと。俺んちの前を、真っ暗なまま。……最高だな。' } },
        { speaker: 'mara', mood: 'calm', text: { en: 'I am on the line the whole way, Tobi. Nobody flies alone in there.', ja: '私がずっと聞いてるわ、トビー。誰も、ひとりにはしない。' } },
      ],
    },
  ],
  after: [
    {
      id: 'valley-brood', picture: 'brood', music: 'story', cast: [],
      lines: [
        { text: { en: 'One after another, the lights on her wings go out. The Velvet Queen sinks down among the stems.', ja: '翅の光が、ひとつ、またひとつと消えていく。ヴェルヴェット・クイーンは、茎の間へ静かに降り立った。' } },
        { text: { en: 'Beneath her, hundreds of little ones press together, pale, and wide awake.', ja: 'その下で、白く小さな子らが何百と、身を寄せあっている。みな、目を覚ましたまま。' } },
        { text: { en: 'She folds her wings over them, slowly, as one draws a curtain. And she lets the Lancers pass.', ja: '彼女は、その上にゆっくりと翅をたたんだ。カーテンを引くように。そして、ランサーを通した。' } },
      ],
    },
    {
      id: 'valley-hush', picture: 'brood', music: 'story', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { speaker: 'tobi', mood: 'away', text: { en: 'She was not hunting us. We walked into the nursery and turned on the light.', ja: '襲ってきたんじゃない。俺たちが子ども部屋に入って、明かりをつけちまったんだ。' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'You flew the whole way, Tobi. I heard you. You never turned back.', ja: '最後まで飛んだわね、トビー。ちゃんと聞いてた。一度も、引き返さなかった。' } },
        { speaker: 'tobi', mood: 'smile', text: { en: 'My knees did. Twice. Nobody in the harbour needs to know that.', ja: '膝は二回くらい逃げ出したけどな。港のみんなには、内緒だぞ。' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'Quiet now, and look behind her. That tower in the vines.', ja: '静かに。……彼女のうしろを見てくれ。蔓に埋もれた、あの塔を。' } },
      ],
    },
    {
      id: 'valley-lens', picture: 'lens', music: 'story', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { text: { en: 'The second lamp. Nobody put it out. It was only forgotten, and the valley grew over it.', ja: '二つめの灯。誰かが消したのではない。ただ忘れられ、谷に埋もれていっただけだ。' } },
        { speaker: 'quill', mood: 'worried', text: { en: 'The clockwork is gone. Rust and roots. This one will never turn again.', ja: '時計仕掛けは、もうだめだ。錆と根ばかりで、二度と回らんだろう。' } },
        { speaker: 'tobi', mood: 'calm', text: { en: 'And the glass? ...No, stay where you are, Quill. I will go in.', ja: 'ガラスは？ ……いや、クイルはそこにいてくれ。俺が入る。' } },
        { speaker: 'mara', mood: 'shocked', text: { en: 'Tobi, it is full of moths in there!', ja: 'トビー、中は蛾だらけよ！' } },
        { speaker: 'tobi', mood: 'smile', text: { en: 'I know. Evening, everyone. Excuse me. Only passing through. Mind your wings.', ja: '知ってる。やあ、こんばんは。悪いな、ちょっと通るよ。翅、気をつけてな。' } },
        { text: { en: 'Behind the roots, wrapped in silk as if someone had put it away with care: the lens. Whole.', ja: '根の奥に、誰かが大切にしまったように、絹にくるまれて。レンズは、無傷だった。' } },
        { speaker: 'quill', mood: 'smile', text: { en: 'They could not light it. So they looked after it.', ja: 'ともしてやることは、できんからな。せめて、守っていたんだ。' } },
        { speaker: 'tobi', mood: 'laugh', text: { en: 'I have it! It is heavier than me, it is beautiful, and somebody is sitting on my head!', ja: '取ったぞ！ 俺より重いし、すごくきれいだし、頭の上に誰かとまってる！' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'Then bring them both home. Now it only needs a place to burn.', ja: 'ふたりとも連れて帰ってきて。……あとは、ともす場所だけね。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'The mist is lifting. No. It is climbing.', ja: '霧が晴れていく。……いや、違う。昇っているんだ。' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'Lancers, the harbour just lost the sun. There is a cloud out there, and it will not stop growing.', ja: '全機、港から日の光が消えたわ。沖に雲があるの。……どんどん、大きくなってる。' } },
        { text: { en: 'The dream has left the valley. High above, something has begun to gather it in.', ja: '夢は谷を去った。はるかな高みで、何かがそれを、集めはじめている。' } },
      ],
    },
  ],
};
