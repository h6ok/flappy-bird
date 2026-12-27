/**
 * Stage 4, Storm Canopy. Mara, who sends the others out, puts down her headset
 * and flies. Everything with wings flees upwards, and Nimbus, the most
 * frightened of all, has carried the dream for the small ones until it could not
 * put it down. It is not killed: it lets go, rains itself out, and rises. Then
 * they see what everybody was fleeing from.
 */
export default {
  before: [
    {
      id: 'canopy-snow', picture: 'desk', music: 'deep', cast: [],
      lines: [
        { text: { en: 'For three days it has been night over the harbour. The cloud swallowed the sun, and now it swallows the radio.', ja: '港が夜に沈んで、三日になる。雲は太陽を飲みこみ、今は無線まで飲みこもうとしていた。' } },
        { text: { en: 'The screens of flight control show nothing but snow.', ja: '管制室の画面には、砂嵐しか映らない。' } },
      ],
    },
    {
      id: 'canopy-desk', picture: 'desk', music: 'deep', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { speaker: 'tobi', mood: 'worried', text: { en: 'Every time we climb into that, we lose your voice, Mara. Up there it is only noise.', ja: 'あの雲に入るたびに、マーラの声が切れるんだ。上じゃ、雑音しか聞こえない。' } },
        { speaker: 'quill', mood: 'stern', text: { en: 'The third lamp stands up there, on the highest island. Every lamp of this coast was lit from its spark.', ja: '三つめの灯は、あの上だ。いちばん高い島にある。海岸の灯はみな、あそこの火種でともした。' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'So we have the glass, and what we need is the fire. In the middle of that.', ja: 'レンズはある。足りないのは、火種。……それが、あの真ん中にあるのね。' } },
        { speaker: 'tobi', mood: 'calm', text: { en: 'We can fly without a voice in our ear. We would just rather not.', ja: '耳もとの声がなくたって、飛べるさ。……まあ、あったほうがいいけどな。' } },
        { speaker: 'mara', mood: 'away', text: { en: 'The last crew I sent against the Warden went silent like that. I sat here and called them until morning.', ja: '前にウォーデンへ送った隊も、こうやって声が途切れたの。私はこの席で、朝まで呼び続けた。' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'And you have not flown since.', ja: 'それきり、飛んでおらんのだな。' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'No. But I will not sit here and listen to that noise again.', ja: 'ええ。でも、ここに座ってあの雑音を聞くのは、もう二度とごめんよ。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'Wait. Are you taking off the headset? You never take off the headset!', ja: '待てよ、ヘッドセットを外すのか？ 外したとこなんて、見たことないぞ！' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'The harbour can mind the desk. The lens flies with me. Lancer Four, taking off. Do keep up.', ja: '留守は港のみんなに頼むわ。レンズは私が積んでいく。ランサー4、発進。遅れないでね。' } },
      ],
    },
    {
      id: 'canopy-takeoff', picture: 'takeoff', music: 'deep', cast: [],
      lines: [
        { text: { en: 'On the desk lies a headset. It is still warm.', ja: '机の上に、ヘッドセットがひとつ。まだ、ぬくもりが残っている。' } },
      ],
    },
    {
      id: 'canopy-flight', picture: 'flight', music: 'story', cast: ['mara', 'quill', 'tobi'], airborne: true,
      lines: [
        { text: { en: 'Above the rain the clouds stand like towers. And everything that has wings is climbing.', ja: '雨の上には、雲が塔のようにそびえていた。翼のあるものはみな、さらに上を目指している。' } },
        { speaker: 'quill', mood: 'worried', text: { en: 'Rays. Eels. They live close to the water. I never saw one above the clouds.', ja: 'エイに、ウナギ。海のそばで暮らす連中だ。雲の上で見たことなど、一度もない。' } },
        { speaker: 'tobi', mood: 'worried', text: { en: 'So the storm chased them up here?', ja: '嵐に追われて、こんなところまで来たのか？' } },
        { speaker: 'quill', mood: 'away', text: { en: 'No. The storm climbs along with them.', ja: 'いや。……嵐のほうも、一緒に昇っておる。' } },
        { speaker: 'mara', mood: 'calm', text: { en: 'Stay close, all of you. The lightning goes for whoever flies in front. That is something we can use.', ja: '全機、離れないで。雷は、先頭を飛ぶものを狙ってくる。……それ、使えるわね。' } },
        { speaker: 'tobi', mood: 'laugh', text: { en: 'Ten minutes in the air, and she already gives orders to the weather!', ja: '飛んで十分で、もう天気に命令してるぞ！' } },
      ],
    },
  ],
  after: [
    {
      id: 'canopy-calm', picture: 'thirdlamp', music: 'story', cast: [],
      lines: [
        { text: { en: 'The last thunder rolls away. What looked like a thunderhead is only very large, and very tired.', ja: '最後の雷鳴が遠ざかる。雷雲に見えたそれは、ただとても大きく、とても疲れていた。' } },
        { text: { en: 'Its arms are wound around a tower on the highest island. It never guarded the lamp. It held on to it.', ja: 'その腕は、いちばん高い島の塔に巻きついている。守っていたのではない。しがみついていたのだ。' } },
        { text: { en: 'Then it begins to rain. Softly, as one cries when it is over.', ja: 'やがて、雨が降りだした。ほっとして泣くときのような、静かな雨だった。' } },
      ],
    },
    {
      id: 'canopy-spark', picture: 'thirdlamp', music: 'story', cast: ['mara', 'quill', 'tobi'], airborne: true,
      lines: [
        { speaker: 'tobi', mood: 'worried', text: { en: 'All that thunder, and it was clinging to a night light. Like me, when I was six.', ja: 'あれだけ雷を鳴らして、灯にしがみついてたのか。……六つのころの俺と、同じだ。' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'It gathered up the whole dream, so that the small ones could pass. Then it could not put it down.', ja: '小さい連中を通すために、夢をひとりで抱えこんだんだ。それきり、下ろせなくなった。' } },
        { speaker: 'mara', mood: 'away', text: { en: 'I know how that is.', ja: '……わかるわ。その気持ち。' } },
        { text: { en: 'One long arm comes loose. A last small lightning runs down it, quite slowly, and into the lamp.', ja: '長い腕が一本、ほどけた。最後の小さな稲妻が、ゆっくりとその腕を伝い、灯の中へ入っていく。' } },
        { speaker: 'quill', mood: 'shocked', text: { en: 'The spark! It is giving us the spark!', ja: '火種だ！ わしらに、火種をくれたぞ！' } },
        { speaker: 'quill', mood: 'smile', text: { en: 'Eleven years since I last saw one catch. Tobi, the lantern. Gently. Gently, I said!', ja: '火がつくのを見るのは、十一年ぶりだ。トビー、ランタンを。そっとだぞ。そっとと言っただろう！' } },
        { speaker: 'tobi', mood: 'smile', text: { en: 'Got it. It tickles. Mara, how is the glass? Tell me it is still in one piece.', ja: '取った。……くすぐったいな、これ。マーラ、レンズは？ 割れてないよな？' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'Not a scratch. It was strapped in better than I was.', ja: '傷ひとつないわ。私よりしっかり、ベルトを締めてたもの。' } },
      ],
    },
    {
      id: 'canopy-opening', picture: 'opening', music: 'deep', cast: ['mara', 'quill', 'tobi'], airborne: true,
      lines: [
        { text: { en: 'It lets go of the tower and rises, lighter and lighter, until it is one star among the others.', ja: 'それは塔を放し、昇っていく。軽く、もっと軽く。やがて、星のひとつになった。' } },
        { text: { en: 'The rain stops. And through the hole that is left in the clouds, they see the sea.', ja: '雨がやんだ。雲にぽっかりとあいた穴の底に、海が見える。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'That is the sea, right? Why is there a hole in the sea?', ja: 'あれ、海だよな？ ……なんで、海に穴があいてるんだ？' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'That is the Warden, there on the edge. All that water, and it simply falls.', ja: '縁に立ってるの、ウォーデンよ。あれだけの水が……ただ、落ちていく。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'So that is what they were climbing away from. Not the storm. Not us.', ja: 'みんな、あれから逃げていたんだ。嵐からでも、わしらからでもない。' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'We have the glass, and we have the spark. What else does a lamp need?', ja: 'レンズがある。火種もある。灯をともすのに、あと何が要るの？' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'Somebody who stays, and winds the clock.', ja: 'そばに残って、時計を巻く者だ。' } },
      ],
    },
    {
      id: 'canopy-awake', picture: 'awake', music: 'deep', cast: [],
      lines: [
        { sound: 'answer', text: { en: 'Far below, where the sea used to be, something opens its eye.', ja: 'はるか下、海のあった場所で。何かが、目を開いた。' } },
      ],
    },
  ],
};
