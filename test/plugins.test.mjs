import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEY_MODES, lanesAfter, loadPlugin, makeCtx, overlaps, plainMode, pluginFile, runPlugin } from './harness.mjs';

const lanesOf = (ctx, result) => [...lanesAfter(ctx, result).entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);

// ---- 反転 ----

test('反転: 全部のレーンで左右に反転する', async () => {
  const ctx = makeCtx({ notes: [{ lane: 0, at: [0] }, { lane: 1, at: [0, 1, 4] }, { lane: 3, at: [0, 1, 2] }, { lane: 6, at: [0, 3, 4] }] });
  const r = await runPlugin(pluginFile('mirror'), ctx);
  assert.deepEqual(lanesOf(ctx, r), [6, 5, 3, 0]);
});

test('反転: レーンを選ぶと、その中だけで反転する（11key の 7key 部など）。ほかのレーンは返さない', async () => {
  const ctx = makeCtx({
    keyMode: plainMode(11),
    notes: [{ lane: 0, at: [0] }, { lane: 4, at: [0, 1, 4] }, { lane: 5, at: [0, 1, 2] }, { lane: 10, at: [0, 3, 4] }],
    params: { lanes: [4, 5, 6, 7, 8, 9, 10] },
  });
  const r = await runPlugin(pluginFile('mirror'), ctx);
  assert.deepEqual(lanesOf(ctx, r), [0, 10, 9, 4]);
  assert.deepEqual(r.notes.map(n => n.id).sort(), [2, 3, 4]);
});

test('反転: 選んでいるノートがあれば、それだけを動かす', async () => {
  const ctx = makeCtx({ notes: [{ lane: 0, at: [0], selected: true }, { lane: 1, at: [0, 1, 4] }, { lane: 2, at: [0, 1, 2], selected: true }] });
  const r = await runPlugin(pluginFile('mirror'), ctx);
  assert.deepEqual(lanesOf(ctx, r), [6, 1, 4]);
});

test('反転: X-Mirror は、7 レーンなら真ん中の 3 つが動かない（本体と同じ）', async () => {
  const notes = Array.from({ length: 7 }, (_, lane) => ({ lane, at: [lane] }));
  const ctx = makeCtx({ notes, params: { xmirror: true } });
  const r = await runPlugin(pluginFile('mirror'), ctx);
  assert.deepEqual(lanesOf(ctx, r), [6, 5, 2, 3, 4, 1, 0]);
});

test('反転: 画面に並んでいる順で反転する（レーン番号の順ではない）', async () => {
  const keyMode = { ...plainMode(4), order: [2, 0, 3, 1] };
  const ctx = makeCtx({ keyMode, notes: [0, 1, 2, 3].map(lane => ({ lane, at: [lane] })) });
  const r = await runPlugin(pluginFile('mirror'), ctx);
  // 画面の並び 2 0 3 1 を逆にすると 1 3 0 2。2→1・0→3・3→0・1→2
  assert.deepEqual(lanesOf(ctx, r), [3, 2, 1, 0]);
});

test('反転: X-Mirror で入れ替えが無いレーンの数（11 など）のときは、ふつうの反転になることを知らせる', async () => {
  const notes = Array.from({ length: 11 }, (_, lane) => ({ lane, at: [lane] }));
  const ctx = makeCtx({ keyMode: plainMode(11), notes, params: { xmirror: true } });
  const r = await runPlugin(pluginFile('mirror'), ctx);
  assert.deepEqual(lanesOf(ctx, r), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  assert.match(r.message, /X-Mirror の入れ替えがありません/);
  assert.match((await runPlugin(pluginFile('mirror'), { ...ctx, lang: 'en' })).message, /nothing to swap/);
  // 入れ替えがあるとき・X-Mirror を選んでいないときは、何も言わない
  const seven = makeCtx({ notes: notes.slice(0, 7), params: { xmirror: true } });
  assert.equal((await runPlugin(pluginFile('mirror'), seven)).message, undefined);
  assert.equal((await runPlugin(pluginFile('mirror'), { ...ctx, params: { xmirror: false } })).message, undefined);
});

// ---- ランダム ----

test('ランダム（Random）: レーンごと入れ替わる。選んだレーンの外は返さない', async () => {
  const notes = Array.from({ length: 12 }, (_, i) => ({ lane: i % 3, at: [i] }));
  notes.push({ lane: 6, at: [20] });
  const ctx = makeCtx({ notes, params: { lanes: [0, 1, 2] } });
  const r = await runPlugin(pluginFile('random'), ctx);
  const after = lanesOf(ctx, r);
  assert.equal(after[12], 6);
  const map = [after[0], after[1], after[2]];
  assert.deepEqual([...map].sort(), [0, 1, 2]);
  for (let i = 0; i < 12; i++) assert.equal(after[i], map[i % 3]);
  assert.equal(r.notes.length, 12);
});

test('ランダム（Random）: 動かさないノートと重なる入れ替えは選ばない。どれかのノートは必ず動く', async () => {
  // レーン 2 の頭に、動かさないノート。選んだノートは、レーン 0 の頭と、レーン 1 の 1 小節目
  const notes = [{ lane: 0, at: [0], selected: true }, { lane: 2, at: [0] }, { lane: 1, at: [1], selected: true }];
  for (let round = 0; round < 40; round++) {
    const ctx = makeCtx({ notes, params: { lanes: [0, 1, 2] } });
    const r = await runPlugin(pluginFile('random'), ctx);
    assert.equal(overlaps(ctx, r), false);
    assert.notDeepEqual(lanesOf(ctx, r), [0, 2, 1]);
  }
});

test('ランダム（Random）: 重ならない入れ替えが無いときは、理由を言って止まる（何度押しても、失敗か変化なし、にしない）', async () => {
  // S の頭（選ぶ）・D の頭（選ばない）・D の 1 小節目（選ぶ）。S と D を入れ替えると、頭で重なる
  const notes = [{ lane: 0, at: [0], selected: true }, { lane: 1, at: [0] }, { lane: 1, at: [1], selected: true }];
  for (let round = 0; round < 20; round++) {
    await assert.rejects(() => runPlugin(pluginFile('random'), makeCtx({ notes })), /置き直せる場所が見つかりませんでした/);
  }
  // 対象のノートが無ければ、何もしない
  assert.deepEqual(await runPlugin(pluginFile('random'), makeCtx({ notes: [], params: { lanes: [0] } })), { notes: [] });
});

for (const mode of ['srandom', 'scatter']) {
  test(`ランダム（${mode}）: 1 つずつ置き直しても、重ならない。動かさないノートも避ける`, async () => {
    for (let round = 0; round < 20; round++) {
      const notes = Array.from({ length: 64 }, (_, i) => ({ lane: i % 4, at: [Math.floor(i / 16), i % 16, 16], selected: true }));
      notes.push({ lane: 4, at: [0], end: [1], selected: true });
      notes.push({ lane: 4, at: [2], end: [3], selected: true });
      notes.push({ lane: 5, at: [0], end: [4] }); // 動かさないフリーズ
      const ctx = makeCtx({ notes, params: { mode, lanes: [0, 1, 2, 3, 4, 5] } });
      const r = await runPlugin(pluginFile('random'), ctx);
      assert.equal(r.notes.length, 66);
      assert.equal(overlaps(ctx, r), false);
      assert.ok(r.notes.every(n => n.lane >= 0 && n.lane <= 4), '動かさないフリーズのあるレーン 5 には置かない');
    }
  });
}

test('ランダム（S-Random）: 置く順で行き止まりになっても、やり直して置ける形を探す', async () => {
  for (let round = 0; round < 20; round++) {
    const ctx = makeCtx({
      notes: [
        { id: 1, lane: 0, at: [0], end: [0, 1, 4], selected: true },
        { id: 2, lane: 1, at: [0, 1, 8], end: [2], selected: true },
        { id: 3, lane: 0, at: [1] }, // 動かさない。id 2 は、ここをまたぐのでレーン 0 に置けない
      ],
      params: { mode: 'srandom', lanes: [0, 1] },
    });
    const r = await runPlugin(pluginFile('random'), ctx);
    const after = lanesAfter(ctx, r);
    assert.equal(after.get(1), 0);
    assert.equal(after.get(2), 1);
  }
});

test('ランダム: 置き直せないときは、理由を言って止まる（画面の言語で）', async () => {
  // レーン 0 だけに、動かさないノートと同じ位置のノートを置こうとする
  const ctx = makeCtx({ notes: [{ lane: 0, at: [0], selected: true }, { lane: 0, at: [0], id: 9 }], params: { mode: 'srandom', lanes: [0] } });
  await assert.rejects(() => runPlugin(pluginFile('random'), ctx), /置き直せる場所が見つかりませんでした/);
  await assert.rejects(() => runPlugin(pluginFile('random'), { ...ctx, lang: 'en' }), /No place was found/);
});

// ---- グリッドのチェック ----

test('グリッドのチェック: 乗っていないノートを一覧にして選ぶ。フリーズの終点も見る', async () => {
  const notes = [
    { lane: 0, at: [0] },
    { lane: 1, at: [0, 3, 16] },
    { lane: 2, at: [0, 1, 12] }, // 3 連
    { lane: 3, at: [1], end: [1, 1, 24] }, // 終点だけ乗らない
  ];
  const ctx = makeCtx({ notes });
  const r = await runPlugin(pluginFile('grid-check'), ctx);
  assert.deepEqual(r.report.items, [{ noteId: 3, text: '12 分の位置' }, { noteId: 4, text: '終点が 24 分の位置' }]);
  assert.deepEqual(r.select, [3, 4]);
  assert.equal(r.notes, undefined, '譜面は変えない');

  const fine = await runPlugin(pluginFile('grid-check'), makeCtx({ notes, params: { grid: 48 } }));
  assert.deepEqual(fine.report.items, []);
  assert.equal(fine.select, undefined, '見つからなければ、選択は変えない');
  assert.match(fine.report.summary[0], /ありません/);

  const headsOnly = await runPlugin(pluginFile('grid-check'), makeCtx({ notes, params: { ends: false } }));
  assert.deepEqual(headsOnly.report.items.map(i => i.noteId), [3]);
});

test('グリッドのチェック: 選んでいるノートがあれば、その中だけを見る', async () => {
  const ctx = makeCtx({ notes: [{ lane: 0, at: [0, 1, 12] }, { lane: 1, at: [1, 1, 12], selected: true }] });
  const r = await runPlugin(pluginFile('grid-check'), ctx);
  assert.deepEqual(r.report.items.map(i => i.noteId), [2]);
});

// ---- パターンの偏り ----

test('パターンの偏り: 並びを数えて表にし、同じ並びが続く場所を挙げる', async () => {
  const seq = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 2, 1, 0];
  const ctx = makeCtx({ notes: seq.map((lane, i) => ({ lane, at: [Math.floor(i / 16), i % 16, 16] })), params: { lanes: [0, 1, 2], length: 3, repeat: 3 } });
  const r = await runPlugin(pluginFile('pattern-bias'), ctx);
  assert.deepEqual(r.report.table.columns, ['パターン', '回数', '割合']);
  assert.deepEqual(r.report.table.rows[0], ['S D F', 4, `${((4 * 100) / 13).toFixed(1)}%`]);
  assert.deepEqual(r.report.items, [{ noteId: 1, text: 'S D F x 4' }]);
});

test('パターンの偏り: 同時押しは 1 歩にまとめる。見るレーンの外のノートは数えない', async () => {
  const notes = [
    { lane: 0, at: [0] },
    { lane: 1, at: [0] },
    { lane: 6, at: [0, 1, 8] }, // 見ない
    { lane: 2, at: [0, 1, 4] },
    { lane: 0, at: [0, 1, 2] },
    { lane: 1, at: [0, 1, 2] },
    { lane: 2, at: [0, 3, 4] },
  ];
  const r = await runPlugin(pluginFile('pattern-bias'), makeCtx({ notes, params: { lanes: [0, 1, 2], length: 2, repeat: 2 } }));
  assert.deepEqual(r.report.table.rows[0].slice(0, 2), ['SD F', 2]);
  assert.equal(r.report.items.length, 1);
});

// ---- 二次元同時押しカウント ----

test('二次元同時押しカウント: 11L の WE3R と SDF の同時押しを、組み合わせごとに数える', async () => {
  const at = (lane, m, n = 0, d = 1) => ({ lane, at: [m, n, d] });
  const notes = [
    at(0, 0), at(4, 0), // W + S
    at(0, 0, 1, 4), at(4, 0, 1, 4), // W + S
    at(0, 0, 1, 2), at(1, 0, 1, 2), at(4, 0, 1, 2), at(5, 0, 1, 2), // WE + SD
    at(0, 1), // W だけ
    at(4, 1, 1, 4), // S だけ
    at(0, 1, 1, 2), at(8, 1, 1, 2), // W + J（右手）は数えない
  ];
  const r = await runPlugin(pluginFile('chords-2d'), makeCtx({ keyMode: KEY_MODES['11L'], notes }));
  assert.deepEqual(r.report.summary, ['合計: 3']);
  assert.deepEqual(r.report.table, { columns: ['組み合わせ', '回数'], rows: [['W + S', 2], ['WE + SD', 1]] });
  assert.deepEqual(r.report.items.map(i => i.text), ['W + S', 'W + S', 'WE + SD']);
});

test('二次元同時押しカウント: 対応は 11L だけ（ほかのキーモードは、レーンの並びが違う）', () => {
  // vm の中で作った配列は、外の配列と型が別なので、写してから比べる
  assert.deepEqual([...loadPlugin(pluginFile('chords-2d')).plugins[0].keyModes], ['11L']);
});

test('二次元同時押しカウント: 段のレーンは変えられる。フリーズは押し始めだけを数える', async () => {
  const notes = [
    { lane: 0, at: [0], end: [1] },
    { lane: 2, at: [0] },
    { lane: 2, at: [0, 1, 2] }, // フリーズの途中。押し始めではないので数えない
  ];
  const r = await runPlugin(pluginFile('chords-2d'), makeCtx({ notes, params: { upper: [0], lower: [2] } }));
  assert.deepEqual(r.report.table.rows, [['S + F', 1]]);
});

// ---- 歌詞のフェード ----

/** 返ってきた words を、id → [fadeIn, fadeOut] にする */
const fadesOf = r => Object.fromEntries((r.words ?? []).map(w => [w.id, [w.fadeIn, w.fadeOut]]));

test('歌詞のフェード: 歌詞の行にだけ、入力欄の長さを入れる（コマンドの行・空の歌詞は飛ばす）。返すのは、番号と数だけ', async () => {
  const words = [
    { at: [1], text: 'あいう' }, // id 1
    { at: [2], text: '[fadein]' }, // id 2（利用者が置いたコマンド）
    { at: [3], text: 'かきく' }, // id 3
    { at: [4], text: '' }, // id 4（消すための行）
    { at: [5], text: 'さしす' }, // id 5（次の歌詞が無い）
  ];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 12, fadeOut: 8 } }), 'add');
  // 5 は、次の歌詞が無いので、フェードアウトは付けない（フェードインだけ）
  assert.deepEqual(fadesOf(r), { 1: [12, 8], 3: [12, 8], 5: [12, 0] });
  for (const w of r.words) assert.deepEqual(Object.keys(w).sort(), ['fadeIn', 'fadeOut', 'id']);
  assert.deepEqual(r.report.summary, [
    'フェードを入れた歌詞: 3',
    '次の歌詞が無いので、フェードアウトを付けなかった歌詞: 1（消えるタイミングが決まりません。あとに空の歌詞を置くと、そこで消えます）',
    '空の歌詞（消すための行）は飛ばしました: 1',
  ]);
  assert.deepEqual(r.report.items.map(i => [i.measure, i.text]), [[5, 'フェードアウトなし（次の歌詞がありません）']]);
  assert.equal(r.notes, undefined);
});

test('歌詞のフェード: 次の歌詞までが短いときは、収まる長さに縮める（割合のまま）。外せば、そのまま入れる', async () => {
  // 1 小節 = 120 フレーム。2 つ目は 30 フレームあと（1/4 小節）
  const words = [{ at: [1], text: 'A' }, { at: [1, 1, 4], text: 'B' }, { at: [3], text: 'C' }];
  const fit = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 40, fadeOut: 20 } }), 'add');
  // A: 30 フレームに 40 + 20 は入らない → 20 + 10。B: 次まで 210 フレームあるので、そのまま
  assert.deepEqual(fadesOf(fit), { 1: [20, 10], 2: [40, 20], 3: [40, 0] });
  assert.deepEqual(fit.report.items.map(i => i.text), ['縮めました（フェードイン 20・フェードアウト 10）', 'フェードアウトなし（次の歌詞がありません）']);
  const raw = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 40, fadeOut: 20, fit: false } }), 'add');
  assert.deepEqual(fadesOf(raw)[1], [40, 20]);
  // 片方だけなら、もう片方のぶんまで使える
  const one = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 40, fadeOut: 0 } }), 'add');
  assert.deepEqual(fadesOf(one)[1], [30, 0]);
});

test('歌詞のフェード: 縮めるのは、入れる長さだけ。0 の欄（いまのまま）は動かさない。いまのフェードで埋まっていたら、その歌詞は変えずに知らせる', async () => {
  // A の次の歌詞 B は 20 フレームあと（1/6 小節）
  const at = (fadeIn, fadeOut) => [{ at: [1], text: 'A', fadeIn, fadeOut }, { at: [1, 1, 6], text: 'B' }, { at: [3], text: 'C' }];
  // いまのフェードイン 15 は動かさず、フェードアウト 10 を、残りの 5 に縮める
  const out = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words: at(15, 0), params: { fadeIn: 0, fadeOut: 10 } }), 'add');
  assert.deepEqual(fadesOf(out)[1], [15, 5]);
  assert.equal(out.report.items[0].text, '縮めました（フェードイン 15・フェードアウト 5）');
  // 逆も同じ（いまのフェードアウト 15 は動かさない）
  const inn = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words: at(0, 15), params: { fadeIn: 10, fadeOut: 0 } }), 'add');
  assert.deepEqual(fadesOf(inn)[1], [5, 15]);
  // いまのフェードイン 100 で埋まっている: A は変えない（返さない）。結果に出す
  const full = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words: at(100, 0), params: { fadeIn: 0, fadeOut: 10 } }), 'add');
  assert.equal(fadesOf(full)[1], undefined);
  assert.equal(full.report.items[0].text, '付けられませんでした（いまのフェードで、次の歌詞までが埋まっています）');
  assert.ok(full.report.summary.includes('いまのフェードで次の歌詞までが埋まっていて、付けられなかった歌詞: 1'));
  assert.ok(!full.report.summary.some(s => s.startsWith('次の歌詞までが短くて')));
});

test('歌詞のフェード: 「開始と同時」の歌詞は、0 フレームから出ているものとして数える', async () => {
  // A は 1 小節目（120 フレーム）に置いた「開始と同時」の歌詞。次の B は 1 小節と 1/4（150 フレーム）
  const words = [{ at: [1], text: 'A', atStart: true }, { at: [1, 1, 4], text: 'B' }, { at: [3], text: 'C' }];
  // 出ているのは 0〜150 の 150 フレーム: 100 + 50 は収まる（置いた位置から数えた 30 フレームだと、縮めてしまう）
  const wide = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 100, fadeOut: 50 } }), 'add');
  assert.deepEqual(fadesOf(wide)[1], [100, 50]);
  // 両方で 150 を超えるときは、割合のまま縮める
  const both = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 200, fadeOut: 100 } }), 'add');
  assert.deepEqual(fadesOf(both)[1], [100, 50]);
});

test('歌詞のフェード: 途中に置いた「開始と同時」の歌詞は、前の歌詞の「次」にならない（0 フレームで出て、あとの歌詞に差し替えられる）', async () => {
  // B（1 小節目 = 120）・A（2 小節目に置いた「開始と同時」= 0）・C（3 小節目 = 360）
  const words = [{ at: [1], text: 'B' }, { at: [2], text: 'A', atStart: true }, { at: [3], text: 'C' }];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 100, fadeOut: 100 } }), 'add');
  // A は 0〜120（B まで）: 100 + 100 は入らない → 60 + 60。B は 120〜360（C まで）: そのまま
  assert.deepEqual(fadesOf(r), { 1: [100, 100], 2: [60, 60], 3: [100, 0] });
});

test('歌詞のフェード: 両方を縮めるときも、どちらも 1 フレームは残す（0 にすると、いまのフェードが外れる）。入らないときは、その歌詞を変えない', async () => {
  // A の次の B は 30 フレームあと。いまのフェードイン 3
  const words = [{ at: [1], text: 'A', fadeIn: 3 }, { at: [1, 1, 4], text: 'B' }, { at: [3], text: 'C' }];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 1, fadeOut: 60 } }), 'add');
  assert.deepEqual(fadesOf(r)[1], [1, 29]);
  // 次の歌詞が 1 フレームあと: 2 つは入らない → 変えずに知らせる
  const tight = [{ at: [1], text: 'A', fadeIn: 3 }, { at: [1, 1, 120], text: 'B' }, { at: [3], text: 'C' }];
  const t1 = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words: tight, params: { fadeIn: 10, fadeOut: 10 } }), 'add');
  assert.equal(fadesOf(t1)[1], undefined);
  assert.equal(t1.report.items[0].text, '付けられませんでした（いまのフェードで、次の歌詞までが埋まっています）');
});

test('歌詞のフェード: 縮めた結果が、いまの値と同じなら、縮めたと数えない（押すたびに出さない）。「変えない」で飛ばした歌詞も数を出す', async () => {
  const words = [{ at: [1], text: 'A', fadeIn: 20, fadeOut: 10 }, { at: [1, 1, 4], text: 'B' }, { at: [3], text: 'C', fadeIn: 5 }, { at: [5], text: 'D' }];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 40, fadeOut: 20 } }), 'add');
  // A: 30 フレームに縮めると 20 + 10 ＝ いまと同じ
  assert.equal(fadesOf(r)[1], undefined);
  assert.ok(!r.report.summary.some(s => s.startsWith('次の歌詞までが短くて')));
  assert.ok(!r.report.items.some(i => i.measure === 1));
  const k = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 40, fadeOut: 20, keep: true } }), 'add');
  assert.ok(k.report.summary.includes('もうフェードが付いていて、変えなかった歌詞: 2'));
});

test('歌詞のフェード: 0 の欄は、いまの値を変えない。「もう付いている歌詞は変えない」を入れると、付いている歌詞を飛ばす', async () => {
  const words = [{ at: [1], text: 'A', fadeIn: 5, fadeOut: 6 }, { at: [3], text: 'B' }, { at: [5], text: 'C' }];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 0, fadeOut: 9 } }), 'add');
  assert.deepEqual(fadesOf(r), { 1: [5, 9], 2: [0, 9] });
  const keep = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 12, fadeOut: 9, keep: true } }), 'add');
  assert.deepEqual(fadesOf(keep), { 2: [12, 9], 3: [12, 0] });
  // 変わらない歌詞は返さない
  const same = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words: [{ at: [1], text: 'A', fadeIn: 10, fadeOut: 10 }, { at: [3], text: '' }], params: {} }), 'add');
  assert.deepEqual(same.words, []);
});

test('歌詞のフェード: 対象は、全部・選んでいるノートの範囲・カーソルから後ろ', async () => {
  const words = [{ at: [1], text: 'A' }, { at: [2], text: 'B' }, { at: [3], text: 'C' }, { at: [4], text: 'D' }];
  const notes = [{ lane: 0, at: [2], selected: true }, { lane: 1, at: [3], selected: true }, { lane: 2, at: [6] }];
  const sel = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, notes, params: { scope: 'selection' } }), 'add');
  assert.deepEqual(Object.keys(fadesOf(sel)), ['2', '3']);
  const after = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, cursor: [3], params: { scope: 'after' } }), 'add');
  assert.deepEqual(Object.keys(fadesOf(after)), ['3', '4']);
  // ノートを選んでいないのに「範囲」なら、何もしないで知らせる
  const none = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { scope: 'selection' } }), 'add');
  assert.equal(none.words, undefined);
  assert.match(none.message, /ノートを選んでいません/);
});

test('歌詞のフェード: 言語と段ごとに、次の歌詞を見る（別の段・別の言語の歌詞は、次の歌詞にならない）', async () => {
  const words = [
    { at: [1], text: 'A', depth: 0 },
    { at: [1, 1, 4], text: 'B', depth: 1 }, // 別の段
    { at: [1, 1, 2], text: 'C', depth: 0, locale: 'En' }, // 別の言語
    { at: [3], text: 'D', depth: 0 },
  ];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, params: { fadeIn: 50, fadeOut: 50 } }), 'add');
  // A の次は D（240 フレームあと）なので、縮めない。B・C は、同じ段・同じ言語の次が無い
  assert.deepEqual(fadesOf(r), { 1: [50, 50], 2: [50, 0], 3: [50, 0], 4: [50, 0] });
});

test('歌詞のフェード: 「外す」は、対象のうち、フェードが付いている歌詞を 0 にする', async () => {
  const words = [{ at: [1], text: 'A', fadeIn: 5 }, { at: [2], text: 'B' }, { at: [3], text: 'C', fadeOut: 7 }, { at: [4], text: '[fadeout]' }];
  const r = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words }), 'remove');
  assert.deepEqual(fadesOf(r), { 1: [0, 0], 3: [0, 0] });
  assert.deepEqual(r.report.summary, ['フェードを外した歌詞: 2']);
  const after = await runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, cursor: [2], params: { scope: 'after' } }), 'remove');
  assert.deepEqual(fadesOf(after), { 3: [0, 0] });
});

test('歌詞のフェード: 歌詞を渡さないエディタ（前のバージョン）・歌詞の無い譜面では、何も返さずに知らせる', async () => {
  const old = makeCtx({});
  delete old.chart.words;
  for (const action of ['add', 'remove']) {
    const r = await runPlugin(pluginFile('lyrics-fade'), old, action);
    assert.equal(r.words, undefined);
    assert.match(r.message, /新しいバージョン/);
    const empty = await runPlugin(pluginFile('lyrics-fade'), makeCtx({}), action);
    assert.equal(empty.words, undefined);
    assert.equal(empty.message, '対象の歌詞がありません');
  }
});

test('歌詞のフェード: 3 つの言語で、同じ結果（文字だけが違う）', async () => {
  const words = [{ at: [1], text: 'A' }, { at: [1, 1, 4], text: 'B' }];
  const runs = await Promise.all(['ja', 'en', 'ko'].map(lang => runPlugin(pluginFile('lyrics-fade'), makeCtx({ words, lang, params: { fadeIn: 40, fadeOut: 20 } }), 'add')));
  for (const r of runs) assert.deepEqual(r.words, runs[0].words);
  assert.match(runs[1].report.summary[0], /^Lyrics given a fade: 2$/);
  assert.match(runs[2].report.summary[0], /^페이드를 넣은 가사: 2$/);
});

// ---- 背景・マスクのアニメーション ----

/** 返ってきた sprites を { id: [名前, 長さ] } に */
const animsOf = r => Object.fromEntries((r.sprites ?? []).map(e => [e.id, [e.animationName, e.animationDuration]]));
/** 背景の画像 3 つ（fade_ が 2 つ）・マスクの画像・マスクのテキスト・色つきオブジェクト・変形の行・深度 ALL の行 */
const SPRITES = [
  { id: 1, kind: 'back', at: [1], path: 'img/fade_a.png' },
  { id: 2, kind: 'back', at: [2], path: 'img/FADE_b.PNG', animationName: 'spinX', animationDuration: '10' },
  { id: 3, kind: 'back', at: [3], path: 'img/other.png' },
  { id: 4, kind: 'mask', at: [4], path: 'img/fade_mask.png', locale: 'Ja' },
  { id: 5, kind: 'mask', at: [5], path: 'fade_ のテキスト' },
  { id: 6, kind: 'back', at: [6], path: '[c]0/#ff0000' },
  { id: 7, kind: 'back', at: [7], path: '[t]rotate(5deg)' },
  { id: 8, kind: 'mask', at: [8], depth: 'ALL', path: 'img/fade_all.png' },
];

test('背景・マスクのアニメーション: パスに含む文字（大文字・小文字は区別しない）で絞り、選んだアニメーションと長さを入れる。返すのは、番号と名前と長さだけ', async () => {
  const ctx = makeCtx({ sprites: SPRITES, params: { match: 'fade_', anim: 'fadeIn0', len: 45 } });
  const r = await runPlugin(pluginFile('sprite-animation'), ctx, 'add');
  // 画像の行だけ（テキスト・色つきオブジェクトは既定で外す。変形・深度 ALL は付けられない）。言語の違う行も入る
  assert.deepEqual(animsOf(r), { 1: ['fadeIn0', 45], 2: ['fadeIn0', 45], 4: ['fadeIn0', 45] });
  for (const e of r.sprites) assert.deepEqual(Object.keys(e).sort(), ['animationDuration', 'animationName', 'id']);
  assert.deepEqual(r.report.summary, ['アニメーションを付けた行: 3', '画像でないので変えなかった行（テキスト・色つきオブジェクト）: 1']);
  assert.equal(r.report.items.length, 3);
  assert.deepEqual(r.report.items[0], { measure: 1, n: 0, d: 1, text: 'back img/fade_a.png' });
});

test('背景・マスクのアニメーション: 背景だけ・マスクだけ。画像だけを外すと、テキスト・色つきオブジェクトにも付ける', async () => {
  const run = params => runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites: SPRITES, params: { anim: 'spinY', len: 20, ...params } }), 'add');
  assert.deepEqual(Object.keys(animsOf(await run({ kind: 'back' }))), ['1', '2', '3']);
  assert.deepEqual(Object.keys(animsOf(await run({ kind: 'mask' }))), ['4']);
  assert.deepEqual(Object.keys(animsOf(await run({ imagesOnly: false }))), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(Object.keys(animsOf(await run({ kind: 'mask', match: 'FADE_', imagesOnly: false }))), ['4', '5']);
});

test('背景・マスクのアニメーション: 右側のレーンで行を選んでいれば、選んだ行だけ（ほかの絞り込みも効く）', async () => {
  const sprites = SPRITES.map(e => ({ ...e, selected: e.id === 3 || e.id === 4 || e.id === 7 }));
  const r = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites, params: { anim: 'blur', len: 30 } }), 'add');
  assert.deepEqual(animsOf(r), { 3: ['blur', 30], 4: ['blur', 30] });
  assert.equal(r.report.summary[0], '右側のレーンで選んでいる行だけを対象にしました: 2');
  // 選んだ行が絞り込みに 1 つも合わなければ、何も返さずに知らせる（選んでいない行には付けない）
  const none = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites, params: { anim: 'blur', match: 'zzz' } }), 'add');
  assert.equal(none.sprites, undefined);
  assert.match(none.message, /対象の行がありません/);
});

test('背景・マスクのアニメーション: もう同じものが付いている行は返さない。「付いている行は変えない」を入れると、別のアニメーションの行も飛ばす', async () => {
  const sprites = [
    { id: 1, at: [1], path: 'a.png', animationName: 'blur', animationDuration: '30' },
    { id: 2, at: [2], path: 'b.png', animationName: 'spinX', animationDuration: '5' },
    { id: 3, at: [3], path: 'c.png' },
  ];
  const r = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites, params: { anim: 'blur', len: 30 } }), 'add');
  assert.deepEqual(animsOf(r), { 2: ['blur', 30], 3: ['blur', 30] });
  assert.deepEqual(r.report.summary, ['アニメーションを付けた行: 2', 'もう同じアニメーションが付いていた行: 1']);
  const keep = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites, params: { anim: 'blur', len: 30, keep: true } }), 'add');
  assert.deepEqual(animsOf(keep), { 3: ['blur', 30] });
  assert.deepEqual(keep.report.summary, ['アニメーションを付けた行: 1', 'もう同じアニメーションが付いていた行: 1', 'もうアニメーションが付いていて、変えなかった行: 1']);
});

test('背景・マスクのアニメーション: アニメーションを選んでいない・選択肢に無い名前なら、何も返さずに知らせる。長さは 1 フレーム以上の整数にする', async () => {
  for (const anim of [undefined, '', 'fadeIn', 'notInWork']) {
    const r = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites: SPRITES, params: anim === undefined ? {} : { anim } }), 'add');
    assert.equal(r.sprites, undefined, String(anim));
    assert.equal(r.message, 'アニメーションを選んでください');
  }
  // 作品の CSS の名前（エディタが選択肢に入れたもの）は使える
  const own = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites: SPRITES, animations: ['myFade', 'fadeIn0'], params: { anim: 'myFade', len: 12.6 } }), 'add');
  assert.deepEqual(animsOf(own)[1], ['myFade', 13]);
  const zero = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites: SPRITES, params: { anim: 'blur', len: 0 } }), 'add');
  assert.deepEqual(animsOf(zero)[1], ['blur', 1]);
});

test('背景・マスクのアニメーション: 「外す」は、対象のうち、アニメーションの付いている行の名前と長さを空にする', async () => {
  const sprites = [
    { id: 1, at: [1], path: 'fade_a.png', animationName: 'blur', animationDuration: '30' },
    { id: 2, at: [2], path: 'fade_b.png' },
    { id: 3, at: [3], path: 'c.png', animationDuration: '20' },
    { id: 4, at: [4], path: 'x.png', animationName: 'spinX' },
  ];
  const r = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites }), 'remove');
  assert.deepEqual(animsOf(r), { 1: ['', ''], 3: ['', ''], 4: ['', ''] });
  assert.deepEqual(r.report.summary, ['アニメーションを外した行: 3']);
  const fade = await runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites, params: { match: 'FADE' } }), 'remove');
  assert.deepEqual(animsOf(fade), { 1: ['', ''] });
});

test('背景・マスクのアニメーション: 背景・マスクを渡さないエディタ（前のバージョン）・行の無い譜面では、何も返さずに知らせる', async () => {
  const noSprites = makeCtx({});
  delete noSprites.chart.sprites;
  const noList = makeCtx({ sprites: SPRITES });
  delete noList.animations;
  for (const action of ['add', 'remove']) {
    for (const old of [noSprites, noList]) {
      const r = await runPlugin(pluginFile('sprite-animation'), { ...old, params: { anim: 'blur' } }, action);
      assert.equal(r.sprites, undefined);
      assert.match(r.message, /新しいバージョン/);
    }
    const empty = await runPlugin(pluginFile('sprite-animation'), makeCtx({ params: { anim: 'blur' } }), action);
    assert.equal(empty.sprites, undefined);
    assert.match(empty.message, /対象の行がありません/);
  }
});

test('背景・マスクのアニメーション: 3 つの言語で、同じ結果（文字だけが違う）', async () => {
  const runs = await Promise.all(
    ['ja', 'en', 'ko'].map(lang => runPlugin(pluginFile('sprite-animation'), makeCtx({ sprites: SPRITES, lang, params: { anim: 'spinZ', len: 8, match: 'fade' } }), 'add')),
  );
  for (const r of runs) assert.deepEqual(r.sprites, runs[0].sprites);
  assert.match(runs[1].report.summary[0], /^Lines given the animation: 3$/);
  assert.match(runs[2].report.summary[0], /^애니메이션을 넣은 행: 3$/);
});

test('背景・マスクのアニメーション: アニメーションの欄は、エディタが選択肢を出す形（animation）で、既定を持たない', () => {
  const { plugins } = loadPlugin(pluginFile('sprite-animation'));
  const add = plugins[0].actions.find(a => a.id === 'add');
  const anim = add.params.find(p => p.id === 'anim');
  assert.equal(anim.type, 'animation');
  assert.equal('default' in anim, false);
});

// ---- キー変化のフェード ----

/** 返ってきた keychs を、id → [fadeIn, fadeOut] にする */
const keychFadesOf = r => Object.fromEntries((r.keychs ?? []).map(k => [k.id, [k.fadeIn, k.fadeOut]]));

test('キー変化のフェード: 切り替えの行に、入力欄の長さを入れる（開始と同時の行は黙って飛ばす）。返すのは、番号と数だけ', async () => {
  const keychs = [
    { at: [0], text: '5', atStart: true }, // id 1（最初の状態）
    { at: [2], text: '11L' }, // id 2
    { at: [4], text: '5/11L:0.5' }, // id 3
  ];
  const r = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs, params: { fadeIn: 12, fadeOut: 8 } }), 'add');
  assert.deepEqual(keychFadesOf(r), { 2: [12, 8], 3: [12, 8] });
  for (const k of r.keychs) assert.deepEqual(Object.keys(k).sort(), ['fadeIn', 'fadeOut', 'id']);
  assert.deepEqual(r.report.summary, ['フェードを入れたキー変化: 2']);
  assert.deepEqual(r.report.items, []);
  assert.equal(r.notes, undefined);
  // 既定は 10・10
  const d = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs }), 'add');
  assert.deepEqual(keychFadesOf(d), { 2: [10, 10], 3: [10, 10] });
});

test('キー変化のフェード: 透明度が数でない行と、その次の行は、飛ばして位置つきで知らせる（書き出すときに作られないので）', async () => {
  const keychs = [
    { at: [0], text: 'a', atStart: true },
    { at: [1], text: 'b:abc' }, // id 2
    { at: [2], text: 'c' }, // id 3（1 つ前が読めない）
    { at: [3], text: 'd' }, // id 4
  ];
  const r = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs, params: { fadeIn: 5, fadeOut: 5 } }), 'add');
  assert.deepEqual(keychFadesOf(r), { 4: [5, 5] });
  assert.deepEqual(r.report.items.map(i => [i.measure, i.text]), [
    [1, '透明度が数でないので付けられません（0.3 のように書きます）'],
    [2, '1 つ前のキー変化の透明度が数でないので付けられません'],
  ]);
  assert.ok(r.report.summary.includes('フェードを付けられないので、飛ばしたキー変化: 2'));
});

test('キー変化のフェード: 前後のキー変化との間が短いと、書き出すときに縮まることを知らせる（エディタと同じ決まりで、縮んだ長さも）', async () => {
  // 1 小節 = 120 フレーム。2 つ目は 1/8 小節（15 フレーム）あと
  const keychs = [{ at: [0], text: 'a', atStart: true }, { at: [2], text: 'b' }, { at: [2, 1, 8], text: 'a' }, { at: [4], text: 'b' }];
  const r = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs, params: { fadeIn: 10, fadeOut: 20 } }), 'add');
  assert.deepEqual(keychFadesOf(r), { 2: [10, 20], 3: [10, 20], 4: [10, 20] });
  // 2 のフェードアウト 20 と 3 のフェードイン 10 が、15 フレームに入らない → 10・5
  assert.deepEqual(r.report.items.map(i => [i.measure, i.n, i.d, i.text]), [
    [2, 0, 1, '書き出すときに縮まります（フェードイン 10・フェードアウト 10）'],
    [2, 1, 8, '書き出すときに縮まります（フェードイン 5・フェードアウト 20）'],
  ]);
  assert.ok(r.report.summary.includes('前後のキー変化との間が短くて、書き出すときに縮まるキー変化: 2（割合のまま縮めます）'));
});

test('キー変化のフェード: 対象（右側のレーンで選んでいる・ノートの範囲・カーソルから後ろ）と「もう付いているものは変えない」', async () => {
  const keychs = [
    { at: [0], text: 'a', atStart: true },
    { at: [1], text: 'b', selected: true }, // id 2
    { at: [3], text: 'a', fadeIn: 4 }, // id 3
    { at: [5], text: 'b' }, // id 4
  ];
  const run = params => runPlugin(pluginFile('keych-fade'), makeCtx({ keychs, params: { fadeIn: 6, fadeOut: 0, ...params }, notes: [{ lane: 0, at: [3], selected: true }, { lane: 1, at: [5], selected: true }], cursor: [2] }), 'add');
  assert.deepEqual(keychFadesOf(await run({ scope: 'picked' })), { 2: [6, 0] });
  assert.deepEqual(keychFadesOf(await run({ scope: 'selection' })), { 3: [6, 0], 4: [6, 0] });
  assert.deepEqual(keychFadesOf(await run({ scope: 'after' })), { 3: [6, 0], 4: [6, 0] });
  const keep = await run({ keep: true });
  assert.deepEqual(keychFadesOf(keep), { 2: [6, 0], 4: [6, 0] });
  assert.ok(keep.report.summary.includes('もうフェードが付いていて、変えなかったキー変化: 1'));
  // 0 の欄は、いまのまま（3 のフェードイン 4 は、フェードアウトだけ入れても残る）
  const outOnly = await run({ fadeIn: 0, fadeOut: 7 });
  assert.deepEqual(keychFadesOf(outOnly)[3], [4, 7]);
  // 選んでいないのに「選んでいる」
  const none = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs: keychs.map(k => ({ ...k, selected: false })), params: { scope: 'picked' } }), 'add');
  assert.equal(none.message, 'キー変化を選んでいません（右側の「キー変化」のレーンで、行を選んでから押します）');
  assert.equal(none.keychs, undefined);
  const noSel = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs, params: { scope: 'selection' } }), 'add');
  assert.match(noSel.message, /^ノートを選んでいません/);
});

test('キー変化のフェード: 同じフレームの行は、最後の行だけに付ける（ほかは飛ばして知らせる）。縮め方も、前のフレームの最後の行との間で数える', async () => {
  const keychs = [
    { at: [0], text: 'a', atStart: true },
    { at: [2], text: 'b' }, // id 2（同じフレームに 3 がある → 画面に出ない）
    { at: [2], text: 'c' }, // id 3
    { at: [2, 1, 8], text: 'a' }, // id 4（15 フレームあと）
  ];
  const ctx = makeCtx({ keychs, params: { fadeIn: 10, fadeOut: 20 } });
  assert.deepEqual(ctx.chart.keychs.map(k => [k.id, k.blocked, k.prevFrame, k.nextFrame]), [
    [1, 'atStart', 0, 240],
    [2, 'sameFrame', 0, 255],
    [3, null, 0, 255],
    [4, null, 240, null],
  ]);
  const r = await runPlugin(pluginFile('keych-fade'), ctx, 'add');
  assert.deepEqual(keychFadesOf(r), { 3: [10, 20], 4: [10, 20] });
  // 3 のフェードアウト 20 と 4 のフェードイン 10 が、15 フレームに入らない → 10・5（3 のフェードインは縮まない）
  assert.deepEqual(r.report.items.map(i => [i.measure, i.n, i.d, i.text]), [
    [2, 0, 1, '同じフレームに後のキー変化があるので付けられません（本体では、同じフレームの最後の行だけが残ります）'],
    [2, 0, 1, '書き出すときに縮まります（フェードイン 10・フェードアウト 10）'],
    [2, 1, 8, '書き出すときに縮まります（フェードイン 5・フェードアウト 20）'],
  ]);
});

test('キー変化のフェード: 外す。キー変化が無い・前のバージョンのエディタ（キー変化を渡さない）は知らせる', async () => {
  const keychs = [{ at: [0], text: 'a', atStart: true }, { at: [1], text: 'b', fadeIn: 3 }, { at: [2], text: 'a' }];
  const r = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs }), 'remove');
  assert.deepEqual(keychFadesOf(r), { 2: [0, 0] });
  assert.deepEqual(r.report.summary, ['フェードを外したキー変化: 1']);
  const empty = await runPlugin(pluginFile('keych-fade'), makeCtx({}), 'add');
  assert.equal(empty.message, '対象のキー変化がありません');
  const ctx = makeCtx({ keychs });
  delete ctx.chart.keychs;
  const old = await runPlugin(pluginFile('keych-fade'), ctx, 'add');
  assert.equal(old.message, 'このエディタでは使えません。エディタを読み込み直して、新しいバージョンにしてください');
});

test('キー変化のフェード: 英語・韓国語でも、同じ数を返す', async () => {
  const keychs = [{ at: [0], text: 'a', atStart: true }, { at: [1], text: 'b:x' }, { at: [2], text: 'a' }, { at: [3], text: 'b' }];
  for (const lang of ['en', 'ko']) {
    const r = await runPlugin(pluginFile('keych-fade'), makeCtx({ keychs, lang, params: { fadeIn: 5, fadeOut: 5 } }), 'add');
    assert.deepEqual(keychFadesOf(r), { 4: [5, 5] }, lang);
    assert.equal(r.report.items.length, 2, lang);
    assert.ok(r.report.items.every(i => !/[ぁ-んァ-ン]/.test(i.text)), lang);
  }
});
