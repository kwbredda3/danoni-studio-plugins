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
