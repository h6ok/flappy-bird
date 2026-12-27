/**
 * Stage 1, Azure Coast. Lines have both languages side by side. A line without
 * a speaker is told, not spoken. `mood` is one of figures.js, `sound` plays as
 * the line opens. What Quill says here is true, but not all he knows.
 */
export default {
  before: [
    {
      id: 'coast-lamps', picture: 'lamps', music: 'story', cast: [],
      lines: [
        { text: { en: 'For eleven years, no ship has come home to the Azure Coast.', ja: '紺碧の海岸に船が帰らなくなって、十一年。' } },
        { text: { en: 'The lamps along the cliffs still turned at night. Whoever followed their light was fired upon.', ja: '断崖の灯台は、夜ごと海を照らし続けた。だが、その光をたどった船は、みな撃たれた。' } },
        { text: { en: 'One by one they were silenced. The last lamp still burning is called the Warden.', ja: '灯はひとつ、またひとつと落とされ、残るはあとひとつ。人はそれを「ウォーデン」と呼ぶ。' } },
      ],
    },
    {
      id: 'coast-hangar', picture: 'hangar', music: 'story', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { speaker: 'mara', mood: 'calm', text: { en: 'Listen up, Lancers. Four hundred people are sitting on packed bags down in the harbour. They want to go home.', ja: 'みんな、聞いて。港で四百人が、荷物をまとめて待ってる。家に帰りたいって。' } },
        { speaker: 'tobi', mood: 'smile', text: { en: 'And between them and their front doors stands one grumpy lighthouse. I like our odds.', ja: 'で、玄関の前に、不機嫌な灯台がひとつ。悪くない勝負だろ？' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'It has sunk everything we sent. You fly in low, you put out that lamp, and you come back. All of you.', ja: '送り出した船は、全部沈められたわ。低く入って、灯を消して、戻ってきて。全員でよ。' } },
        { speaker: 'quill', mood: 'worried', text: { en: 'That lamp has not gone dark in a hundred years.', ja: '……あの灯は、百年のあいだ一度も消えたことがない。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'Hold on. You used to tend it, didn’t you? Any tips for ringing the doorbell?', ja: 'そうか、クイルは昔、あそこの灯台守だったんだよな。呼び鈴の鳴らし方にコツとかある？' } },
        { speaker: 'quill', mood: 'calm', text: { en: 'Polish the glass. Wind the clock. Never let it go dark. That was the whole of the job.', ja: 'ガラスを磨け。時計を巻け。決して灯を絶やすな。わしらの仕事は、それだけだった。' } },
        { speaker: 'mara', mood: 'worried', text: { en: 'Quill? If there is something we should know, now is the time.', ja: 'クイル？ 知っておくべきことがあるなら、今のうちに言って。' } },
        { speaker: 'quill', mood: 'away', text: { en: '...Only that the sea is deep out there. Come. The light is good.', ja: '……あのあたりの海は、深い。それだけだ。さあ、行こう。いい光だ。' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'Lancer One, you have the lead. Give them back a quiet coast.', ja: 'ランサー1、先頭は任せる。みんなに、静かな海を返してあげて。' } },
      ],
    },
  ],
  after: [
    {
      id: 'coast-dark', picture: 'dark', music: 'story', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { text: { en: 'The Warden goes down. For the first time in a hundred years, the coast is dark.', ja: 'ウォーデンが沈んでいく。百年ぶりに、海岸から灯が消えた。' } },
        { speaker: 'tobi', mood: 'laugh', text: { en: 'Did you see that? Lights out! Four hundred people sleep in their own beds tonight!', ja: '見たか、今の！ 消灯だ！ 今夜は四百人が、自分のベッドで眠れるぞ！' } },
        { speaker: 'mara', mood: 'smile', text: { en: 'Every window in the harbour is lit. I can hear them singing. Well flown, all of you.', ja: '港の窓に、全部明かりがついてる。歌まで聞こえるわ。……みんな、よく飛んでくれたね。' } },
        { speaker: 'tobi', mood: 'smile', text: { en: 'Come on, Quill, smile. That is an order from Lancer Two.', ja: 'ほらクイル、笑えって。ランサー2からの命令だぞ。' } },
        { speaker: 'quill', mood: 'away', text: { en: 'Listen.', ja: '……聞け。' } },
        { speaker: 'tobi', mood: 'worried', text: { en: 'To what? I can’t hear a thing.', ja: '聞けって、何を？ 何も聞こえないぜ。' } },
        { speaker: 'quill', mood: 'stern', text: { en: 'Just so. The gulls have stopped. And the waves.', ja: 'そうだ。カモメが黙った。……波もだ。' } },
      ],
    },
    {
      id: 'coast-below', picture: 'below', music: 'deep', cast: ['mara', 'quill', 'tobi'],
      lines: [
        { sound: 'answer', text: { en: 'And from far below, something answers.', ja: 'そして、ずっと深いところから、何かが応えた。' } },
        { speaker: 'mara', mood: 'shocked', text: { en: 'All Lancers, I have a contact by the sunken reef. It... no, that can’t be right. It is longer than the harbour wall.', ja: '全機へ。沈んだ礁の近くに反応……待って、こんなはずない。港の防波堤より、長いわ。' } },
        { speaker: 'tobi', mood: 'shocked', text: { en: 'Tell me that’s a whale. Somebody please tell me that’s a whale.', ja: 'クジラだよな？ 頼む、誰かクジラだって言ってくれ。' } },
        { speaker: 'mara', mood: 'stern', text: { en: 'Quill. What was that lamp for?', ja: 'クイル。あの灯は、何のためにあったの？' } },
        { speaker: 'quill', mood: 'away', text: { en: '...', ja: '…………' } },
        { text: { en: 'Quill watches the dark water, and says nothing.', ja: 'クイルは暗い海を見つめたまま、何も言わなかった。' } },
      ],
    },
  ],
};
