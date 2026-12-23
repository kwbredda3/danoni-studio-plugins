import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

// グリッドに合わせる（BPM 120・60fps: 全音符 = 120 フレーム。f フレーム = 全音符の f/120）
const GC = pluginFile('grid-check');
const fixRun = (ctx, lang) => runPlugin(GC, lang ? { ...ctx, lang } : ctx, 'fix');

test('グリッドに合わせる: ずれが 1 フレームより小さいノートを、いちばん近いグリッドの位置へ動かす。大きくずれたノートは動かさず、選ぶ。48 分・64 分の位置は動かさない', async () => {
  const notes = [
    { lane: 0, at: [0, 101, 400] }, // 1/4 から 0.3 フレーム後ろ
    { lane: 1, at: [0, 97, 192] }, // 1/2 から 192 分 1 つ後ろ（0.625 フレーム）
    { lane: 2, at: [0, 107, 400] }, // 1/4 から 2.1 フレーム後ろ
    { lane: 3, at: [1], end: [1, 77, 1200] }, // 終点が 1/16 から 0.2 フレーム後ろ
    { lane: 4, at: [0, 18000000001, 72000000000] }, // 分母がとても大きい（グリッドに揃えずに取り込んだ譜面）
    { lane: 5, at: [0, 3, 16] }, // 乗っている
    { lane: 6, at: [0, 13, 48] }, // 48 分（1/4 から 2.5 フレーム）＝わざと置いた位置
    { lane: 7, at: [0, 3, 4], end: [0, 49, 64] }, // 終点が 64 分（3/4 から 1.875 フレーム）
  ];
  const ctx = makeCtx({ notes });
  const r = await fixRun(ctx);
  assert.deepEqual(
    r.notes.map(n => [n.id, n.measure, n.n, n.d, n.end && [n.end.measure, n.end.n, n.end.d]]),
    [
      [1, 0, 1, 4, undefined],
      [5, 0, 1, 4, undefined],
      [2, 0, 1, 2, undefined],
      [4, 1, 0, 1, [1, 1, 16]], // 始点は、もらった位置のまま
    ],
  );
  assert.deepEqual(r.select, [3], 'まだ乗っていないノートを選ぶ');
  assert.deepEqual(r.report.summary, [
    'グリッドに合わせたノート: 4 個',
    'ずれが 1 フレーム以上なので、動かさなかったノート: 1 個',
    '48 分・64 分のグリッドに乗っているノート（フリーズの終点も）は、わざと置いたものとして動かしませんでした: 2 個',
  ]);
  assert.equal(r.message, '4 個のノートをグリッドに合わせました');
  const text = new Map(r.report.items.map(i => [i.noteId, i.text]));
  assert.equal(r.report.items[0].noteId, 3, '動かさなかったノートが先');
  assert.equal(text.get(3), 'ずれが大きいので、動かしていません（2.10 フレーム）');
  assert.equal(text.get(1), 'グリッドに合わせました（ずれ 0.30 フレーム）');
  assert.match(text.get(2), /^グリッドに合わせました（ずれ 0\.6[23] フレーム）$/);
  assert.equal(text.get(4), '終点をグリッドに合わせました（ずれ 0.20 フレーム）');
  assert.equal(text.get(5), 'グリッドに合わせました（ずれ 0.01 フレーム未満）');
  assert.equal(text.has(6), false);
  assert.equal(text.has(7), false, 'わざと置いた位置は、一覧に出さない');
  assert.equal(text.has(8), false);
  // 大きくしても、48 分・64 分の位置は動かさない
  const wide = await fixRun(makeCtx({ notes, params: { within: 10 } }));
  assert.deepEqual(wide.notes.map(n => n.id).sort(), [1, 2, 3, 4, 5]);

  // 0.5 フレームまでなら、192 分 1 つぶんのずれ（0.625 フレーム）は動かさない
  const half = await fixRun(makeCtx({ notes, params: { within: 0.5 } }));
  assert.deepEqual(half.notes.map(n => n.id), [1, 5, 4]);
  assert.deepEqual(half.select, [3, 2]);
  // 終点を合わせない
  const heads = await fixRun(makeCtx({ notes, params: { ends: false } }));
  assert.deepEqual(heads.notes.map(n => n.id), [1, 5, 2]);
  // 48 分なら、2.1 フレームのノートも 48 分の位置（0.4 フレーム）へ。64 分の終点は動かさない
  const g48 = await fixRun(makeCtx({ notes, params: { grid: 48 } }));
  assert.deepEqual(g48.notes.map(n => n.id), [1, 5, 3, 2, 4]);
  assert.deepEqual(g48.select, [], '全部合ったら、選択を外す（次に動かすとき、全部を見る）');
  assert.equal(g48.report.summary.at(-1), '48 分・64 分のグリッドに乗っているノート（フリーズの終点も）は、わざと置いたものとして動かしませんでした: 1 個');
});

test('グリッドに合わせる: 小節の終わりに近ければ、次の小節の頭へ。グリッドで割り切れない拍子（5/16 を 8 分で）でも、小節の終わりへ寄せる', async () => {
  const r = await fixRun(makeCtx({ notes: [{ lane: 0, at: [0, 383, 384] }] }));
  assert.deepEqual(r.notes.map(n => [n.measure, n.n, n.d]), [[1, 0, 1]]);

  const ctx = makeCtx({ notes: [{ lane: 0, at: [0, 371, 1200] }, { lane: 1, at: [0, 151, 1200] }], params: { grid: 8, within: 2 } });
  ctx.timeline.sigs = [{ measure: 0, beats: 5, unit: 16 }];
  const odd = await fixRun(ctx);
  assert.deepEqual(odd.notes.map(n => [n.id, n.measure, n.n, n.d]), [[2, 0, 1, 8], [1, 1, 0, 1]]);
});

test('グリッドに合わせる: 動かすと同じレーンのノートと同じフレームになる・フリーズの長さが 0 になるノートは、動かさずに知らせる', async () => {
  const notes = [
    { lane: 0, at: [0, 1, 4] }, // フレーム 30
    { lane: 0, at: [0, 103, 400] }, // 30.9 → 31。合わせると 30 で重なる
    { lane: 1, at: [0, 101, 200], end: [0, 77, 150] }, // 60.6 → 61 から 61.6 → 62。両方 60 になる
    { lane: 2, at: [0, 101, 200] }, // ほかのレーンは動かす
  ];
  const r = await fixRun(makeCtx({ notes, params: { within: 2 } }));
  assert.deepEqual(r.notes.map(n => n.id), [4]);
  assert.deepEqual(r.select, [2, 3]);
  const text = new Map(r.report.items.map(i => [i.noteId, i.text]));
  assert.equal(text.get(2), 'ほかのノートと重なるので、動かしていません');
  assert.equal(text.get(3), 'フリーズの長さが 0 になるので、動かしていません');
  assert.deepEqual(r.report.summary, ['グリッドに合わせたノート: 1 個', 'ほかのノートと重なる・フリーズの長さが 0 になるので、動かさなかったノート: 2 個']);

  // 前から同じフレームにある 2 つ（取り込んだ譜面など）は、どちらを動かしても重なるので、動かさない
  const both = await fixRun(makeCtx({ notes: [{ lane: 0, at: [0, 250001, 1000000] }, { lane: 0, at: [0, 250002, 1000000] }] }));
  assert.deepEqual(both.notes, []);
  assert.deepEqual(both.select, [1, 2]);
  assert.equal(both.message, '合わせるノートはありません');
});

test('グリッドに合わせる: 重なりは、曲の頭から数えたフレームで見る（BPM が変わったあとも、前の BPM の長さを足して数える）', async () => {
  // 1 小節目は BPM 137（105.1 フレーム）、2 小節目から BPM 120（全音符 = 120 フレーム）。
  // 動かすノート（選んだもの）は 2 小節目の 1/4 から 0.3 フレーム後ろ → 1/4（135.1 → 135）。同じレーンの、選んでいないノートは 0.45 フレーム後ろ（135.56 → 136）。
  // 前の小節の長さを数え忘れると、どちらも 30 フレームになって、重なると見てしまう
  const notes = [{ lane: 0, at: [1, 101, 400], selected: true }, { lane: 0, at: [1, 203, 800] }];
  const r = await fixRun(makeCtx({ notes, bpms: [{ at: [0], bpm: 137 }, { at: [1], bpm: 120 }] }));
  assert.deepEqual(r.notes.map(n => [n.id, n.measure, n.n, n.d]), [[1, 1, 1, 4]]);
  assert.equal(r.report.items[0].text, 'グリッドに合わせました（ずれ 0.30 フレーム）');
});

/** 返ってきた notes を、makeCtx の notes（at・end の配列）に当てはめる */
const applyNotes = (spec, result) => {
  const byId = new Map((result.notes ?? []).map(n => [n.id, n]));
  return spec.map(x => {
    const e = byId.get(x.id);
    if (!e) return x;
    return { ...x, at: [e.measure, e.n, e.d], ...(e.end ? { end: [e.end.measure, e.end.n, e.end.d] } : {}) };
  });
};
const frzFrames = ctx => ctx.chart.notes.filter(n => n.end).sort((a, b) => a.id - b.id).map(n => n.end.frame - n.frame);

test('グリッドに合わせる: 「フリーズの長さをそろえる」で 1 フレームずらした終点は、元の位置で見る。元の位置が乗っていれば、そのまま（チェックでも数えない）', async () => {
  // 全音符を 192 × 65536 に分けた位置で、番号を 256 で割った余りが奇数（あちらの印）。余り 1 は「元の終点から 192 分で 0 個後ろ」＝元は 1/16
  const DEN = 192 * 65536;
  const notes = [
    { id: 1, lane: 0, at: [1], end: [1, 12 * 65536 + 1, DEN] }, // 元の終点は 1/16（乗っている）
    { id: 2, lane: 1, at: [2], end: [2, 12 * 65536 + 4, DEN] }, // 余りが偶数＝印ではない
    { id: 3, lane: 2, at: [3], end: [3, 12 * 65536 + 3, DEN] }, // 余り 3 ＝元の終点から 192 分 1 つ後ろ＝元は 11/192（乗っていない）
    { id: 4, lane: 3, at: [4, 103, 400], end: [4, 60 * 65536 + 1, DEN] }, // 始点は 0.9 フレームずれていて（合わせると書き出すフレームが 1 つ前へ）、終点は印つき（元は 5/16 で乗っている）
    { id: 5, lane: 4, at: [5, 101, 400], end: [5, 60 * 65536 + 1, DEN] }, // 始点は 0.3 フレームのずれ（合わせても書き出すフレームは同じ＝長さは変わらない）
  ];
  const r = await fixRun(makeCtx({ notes, params: { within: 2 } }));
  const by = new Map(r.notes.map(n => [n.id, n]));
  assert.deepEqual([...by.keys()].sort(), [2, 3, 4, 5]);
  assert.deepEqual([by.get(3).end.measure, by.get(3).end.n, by.get(3).end.d], [3, 1, 16], '元の位置から近いグリッドへ（印は外れる）');
  assert.match(r.report.items.find(i => i.noteId === 3).text, /^終点をグリッドに合わせました（ずれ 0\.6[23] フレーム）$/, 'ずれは元の位置から数える');
  // 元の位置（11/192）と合わせる先（1/16）の間で BPM が 120 → 240 に変わる: ずれは 0.475 + 0.075 = 0.55 フレーム
  const bp = await fixRun(makeCtx({ notes: [{ lane: 0, at: [3], end: [3, 12 * 65536 + 3, DEN] }], bpms: [{ at: [0], bpm: 120 }, { at: [3, 49, 800], bpm: 240 }], params: { within: 2 } }));
  assert.deepEqual([bp.notes[0].end.n, bp.notes[0].end.d], [1, 16]);
  assert.match(bp.report.items[0].text, /^終点をグリッドに合わせました（ずれ 0\.5[45] フレーム）$/, 'BPM の変わり目をまたいでも、元の位置から数える');
  assert.deepEqual([by.get(4).n, by.get(4).d, by.get(4).end.n, by.get(4).end.d], [1, 4, 60 * 65536 + 1, DEN], '始点だけ合わせ、印つきの終点はそのまま');
  assert.ok(r.report.summary.includes('「フリーズの長さをそろえる」で 1 フレームずらした終点（元の位置はグリッドに乗っている）は、そのままにしました: 3 個'));
  assert.ok(r.report.summary.includes('「フリーズの長さをそろえる」で 1 フレームずらした終点のうち、元の位置がグリッドに乗っていないものも、グリッドに合わせました: 1 個'));
  assert.ok(r.report.summary.includes('「フリーズの長さをそろえる」でそろえたフリーズの始点を合わせたので、長さが変わりました: 1 個'));
  assert.ok(r.report.summary.includes('もう一度「フリーズの長さをそろえる」を押すと、長さをそろえ直せます'));
  // チェック: 元の位置が乗っている 2 つは数えない。乗っていないものは、元の位置の細かさで挙げる
  const c = await runPlugin(GC, makeCtx({ notes }), 'check');
  assert.deepEqual(c.report.items, [{ noteId: 2, text: '終点が 12582912 分の位置' }, { noteId: 3, text: '終点が 192 分の位置' }, { noteId: 4, text: '400 分の位置' }, { noteId: 5, text: '400 分の位置' }]);
  assert.ok(c.report.summary.includes('「フリーズの長さをそろえる」で 1 フレームずらした終点（元の位置はグリッドに乗っている）は、数えていません: 1 個'));
});

test('グリッドのチェック: 「フリーズの長さをそろえる」をかけたあとも、24 分のフリーズの終点は 16 分では挙がる（本物の結果で）', async () => {
  // BPM 140: 24 分は 6.43 フレーム。0 → 1/24 と 1/16 → 5/48 は、同じ音価で長さが 6 と 7 に分かれる
  const spec = [{ id: 1, lane: 0, at: [0], end: [0, 1, 24] }, { id: 2, lane: 1, at: [0, 1, 16], end: [0, 5, 48] }];
  const bpms = [{ at: [0], bpm: 140 }];
  const fl = await runPlugin(pluginFile('freeze-length'), makeCtx({ notes: spec, bpms }));
  const after = applyNotes(spec, fl);
  assert.ok(after.some(x => x.end[2] > 192), 'あちらが終点をずらした');
  const c = await runPlugin(GC, makeCtx({ notes: after, bpms }), 'check');
  assert.deepEqual(c.report.items.map(i => i.noteId), [1, 2]);
  assert.ok(c.report.items.every(i => /^終点が (24|48) 分の位置$/.test(i.text)), JSON.stringify(c.report.items));
});

test('グリッドに合わせる: 「フリーズの長さをそろえる」のあとに合わせても、あちらをもう一度押すと、長さがそろい直る（本物の結果で）', async () => {
  // BPM 137 の 16 分のフリーズ 24 本。3 本に 1 本は、全体が 192 分 1 つ後ろにずれている（取り込みのずれ）
  const bpms = [{ at: [0], bpm: 137 }];
  const spec = Array.from({ length: 24 }, (_, i) => {
    const k = i * 2;
    const off = i % 3 === 0 ? 1 : 0;
    return { id: i + 1, lane: 0, at: [Math.floor(k / 16), (k % 16) * 12 + off, 192], end: [Math.floor((k + 1) / 16), ((k + 1) % 16) * 12 + off, 192] };
  });
  const FL = pluginFile('freeze-length');
  const s1 = applyNotes(spec, await runPlugin(FL, makeCtx({ notes: spec, bpms })));
  const s2 = applyNotes(s1, await fixRun(makeCtx({ notes: s1, bpms })));
  // 全部の始点・印の無い終点がグリッドに乗る
  const c = await runPlugin(GC, makeCtx({ notes: s2, bpms }), 'check');
  assert.deepEqual(c.report.items, [], JSON.stringify(c.report.items));
  const s3 = applyNotes(s2, await runPlugin(FL, makeCtx({ notes: s2, bpms })));
  assert.equal(new Set(frzFrames(makeCtx({ notes: s3, bpms }))).size, 1, `長さ: ${frzFrames(makeCtx({ notes: s3, bpms }))}`);
});

test('グリッドに合わせる: ずれがちょうど指定のフレーム数のノートは動かさない。速い曲の 24 分・64 分は動かさず、192 分のずれは動かす', async () => {
  // BPM 120 で 1/4 から 1/120（ちょうど 1 フレーム）
  const just = await fixRun(makeCtx({ notes: [{ lane: 0, at: [0, 31, 120] }] }));
  assert.deepEqual(just.notes, []);
  assert.deepEqual(just.select, [1]);
  const over = await fixRun(makeCtx({ notes: [{ lane: 0, at: [0, 31, 120] }], params: { within: 1.01 } }));
  assert.deepEqual(over.notes.map(n => [n.n, n.d]), [[1, 4]]);
  // BPM 300 の 24 分は 16 分からちょうど 1 フレーム・BPM 240 の 64 分は 0.94 フレーム（わざと置いた位置）。192 分 1 つ（0.25 フレーム）は取り込みのずれ
  const fast = await fixRun(makeCtx({ notes: [{ lane: 0, at: [0, 1, 24] }, { lane: 1, at: [0, 5, 64] }, { lane: 2, at: [0, 49, 192] }], bpms: [{ at: [0], bpm: 300 }], params: { within: 2 } }));
  assert.deepEqual(fast.notes.map(n => [n.id, n.n, n.d]), [[3, 1, 4]]);
  assert.deepEqual(fast.select, []);
  assert.ok(fast.report.summary.includes('48 分・64 分のグリッドに乗っているノート（フリーズの終点も）は、わざと置いたものとして動かしませんでした: 2 個'));
});

test('グリッドに合わせる: 同じ位置へ寄る組がとても多い大きな譜面でも、すぐ終わる', async () => {
  // 1 レーンに 2 万個。うち 2,000 組は、同じグリッドの位置（1/4）へ前後から寄る 2 つ（0.6 フレームずつ。取り込みで二重になったノートなど）。
  // BPM 120 で 49/200 は 29.4 フレーム、1/4 は 30、51/200 は 30.6 → どちらか 1 つなら動かせる
  const notes = [];
  for (let i = 0; i < 16000; i++) notes.push({ lane: 0, at: [i, 0, 1] });
  for (let i = 0; i < 2000; i++) {
    notes.push({ lane: 0, at: [i, 51, 200] });
    notes.push({ lane: 0, at: [i, 49, 200] });
  }
  const t0 = Date.now();
  const r = await fixRun(makeCtx({ notes }));
  const ms = Date.now() - t0;
  assert.ok(ms < 5000, `${ms} ms`);
  assert.equal(r.notes.length, 2000, '組ごとに 1 つだけ動かす');
  assert.equal(r.select.length, 2000);
  assert.equal(new Set(r.notes.map(n => n.measure)).size, 2000);
  // レーンの全体にかかる長いフリーズ（取り込んだ譜面の前からの重なり）の中に、ずれたノートが 2,000 個
  const inner = [{ lane: 0, at: [0], end: [20000] }];
  for (let i = 1; i < 20000; i++) inner.push({ lane: 0, at: i % 10 === 0 ? [i, 1001, 4000] : [i] });
  const t1 = Date.now();
  const r2 = await fixRun(makeCtx({ notes: inner }));
  assert.ok(Date.now() - t1 < 5000, `${Date.now() - t1} ms`);
  assert.deepEqual([r2.notes.length, r2.select.length], [0, 1999]);
  assert.ok(r2.report.summary.includes('ほかのノートと重なる・フリーズの長さが 0 になるので、動かさなかったノート: 1999 個'), JSON.stringify(r2.report.summary));
  // 終点と次の始点が同じフレームのフリーズが、鎖のように 2 万個（前からの重なり。全部ずれている）
  const chain = [];
  for (let i = 0; i < 20000; i++) chain.push({ lane: 0, at: [Math.floor(i / 8), (i % 8) * 125000 + 1, 1000000], end: [Math.floor((i + 1) / 8), ((i + 1) % 8) * 125000 + 1, 1000000] });
  const t2 = Date.now();
  const r3 = await fixRun(makeCtx({ notes: chain }));
  assert.ok(Date.now() - t2 < 5000, `${Date.now() - t2} ms`);
  assert.deepEqual([r3.notes.length, r3.select.length], [0, 20000]);
});

test('グリッドに合わせる: 重なりの解き方は、1 つずつ外して頭から確かめ直す形と、同じノートを動かす（ランダムな譜面 600 通り）', async () => {
  // 1 つずつ外す形（遅いが、決め方の手本）に入れ替えた写しを作る
  const src = readFileSync(GC, 'utf8');
  const from = src.indexOf('      for (;;) {\n        const list = laneNotes.map(spanOf)');
  const endMark = '        if (dropped === 0) break;\n      }\n';
  const to = src.indexOf(endMark, from);
  assert.ok(from > 0 && to > from, '重なりを解く所が見つかる');
  const oneByOne = `      for (;;) {
        const list = laneNotes.map(spanOf).sort((a, b) => a.headBeat - b.headBeat || a.endBeat - b.endBeat);
        let maxAll = -Infinity;
        let maxMoved = -Infinity;
        let mSpan = null;
        let hit = false;
        for (const x of list) {
          const short = x.moved && x.freeze && x.lastMin <= x.headMax;
          if (short || (x.moved && x.headMin <= maxAll)) { drop(x.id, short ? t.short : t.overlap); hit = true; break; }
          if (x.headMin <= maxMoved) { drop(mSpan.id, t.overlap); hit = true; break; }
          maxAll = Math.max(maxAll, x.lastMax);
          if (x.moved && x.lastMax > maxMoved) { maxMoved = x.lastMax; mSpan = x; }
        }
        if (!hit) break;
      }
`;
  const refFile = join(mkdtempSync(join(tmpdir(), 'grid-check-ref-')), 'grid-check.js');
  writeFileSync(refFile, src.slice(0, from) + oneByOne + src.slice(to + endMark.length));
  // 種つきの乱数（mulberry32）
  let seed = 20261221;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const D = 1000000;
  // 全音符 w（小節は 4/4 ＝ 全音符 1 つ）→ [小節, n, d]
  const at = w => {
    const m = Math.floor(w);
    return [m, Math.round((w - m) * D), D];
  };
  let moved = 0;
  let diff = 0;
  for (let round = 0; round < 600; round++) {
    const bpm = pick([90, 120, 150, 200, 300]);
    const frame = 1 / ((bpm / 240) * 60); // 1 フレームの全音符
    const within = pick([1, 2, 5]);
    const g = pick([16, 24]);
    const notes = [];
    const count = 6 + Math.floor(rnd() * 16);
    for (let i = 0; i < count; i++) {
      // グリッドの近く（指定の 1.2 倍までのずれ）。同じ位置の近くに寄るノートが多くなるように、少ない位置から選ぶ
      const k = Math.floor(rnd() * 20);
      const noise = (rnd() * 2 - 1) * within * 1.2 * frame;
      const w = Math.max(0, k / g + noise);
      if (rnd() < 0.45) {
        const len = (1 + Math.floor(rnd() * (rnd() < 0.2 ? 10 : 3))) / g + (rnd() * 2 - 1) * within * 1.2 * frame;
        if (len > 0) notes.push({ lane: 0, at: at(w), end: at(w + len) });
        else notes.push({ lane: 0, at: at(w) });
      } else notes.push({ lane: 0, at: at(w) });
    }
    const params = { grid: g, within };
    const a = await fixRun(makeCtx({ notes, bpms: [{ at: [0], bpm }], params }));
    const b = await runPlugin(refFile, makeCtx({ notes, bpms: [{ at: [0], bpm }], params }), 'fix');
    moved += b.notes.length;
    if (JSON.stringify(a.notes) !== JSON.stringify(b.notes)) diff++;
  }
  assert.equal(diff, 0, `動かした数 ${moved}`);
  assert.ok(moved > 1000, `動かした数 ${moved}`);
});

test('グリッドに合わせる: 外したノートの元の位置で、あとのノートを止めすぎない。一部を動かしたノートは「わざと置いた」に数えない', async () => {
  // BPM 120（全音符 = 120 フレーム）。全部レーン 0
  const notes = [
    { id: 1, lane: 0, at: [0, 1, 4] }, // 30（乗っている）
    { id: 2, lane: 0, at: [0, 103, 400], end: [0, 3, 8] }, // 30.9 → 30 に寄せると 1 と重なる
    { id: 3, lane: 0, at: [0, 379, 1200], end: [0, 173, 400] }, // 37.9..51.9 → 37.5..52.5 に寄せると、2 の元の位置（31..45）に重なる
    { id: 4, lane: 0, at: [0, 133, 300] }, // 53.2 → 52.5（53）。3 を動かした先には重なるが、元の位置（..52）には重ならない
  ];
  const r = await fixRun(makeCtx({ notes }));
  assert.deepEqual(r.notes.map(n => [n.id, n.n, n.d]), [[4, 7, 16]]);
  assert.deepEqual(r.select, [2, 3]);
  // 始点を合わせ、64 分の終点は動かさないフリーズは、「合わせた」にだけ数える
  const p = await fixRun(makeCtx({ notes: [{ lane: 0, at: [0, 101, 400], end: [0, 49, 64] }] }));
  assert.deepEqual(p.report.summary, ['グリッドに合わせたノート: 1 個']);
});

test('グリッドに合わせる: 選んでいるノートがあれば、その中だけを動かす。英語・韓国語でも動く', async () => {
  const notes = [{ lane: 0, at: [0, 101, 400] }, { lane: 1, at: [1, 101, 400], selected: true }];
  const r = await fixRun(makeCtx({ notes }));
  assert.deepEqual(r.notes.map(n => n.id), [2]);
  const en = await fixRun(makeCtx({ notes, lang: 'en' }), 'en');
  assert.equal(en.message, 'Snapped 1 note to the grid');
  assert.equal(en.report.items[0].text, 'Snapped to the grid (off by 0.30 frames)');
  const ko = await fixRun(makeCtx({ notes, lang: 'ko' }), 'ko');
  assert.equal(ko.message, '노트 1개를 그리드에 맞췄습니다');
  assert.equal(en.report.summary[0], 'Notes snapped to the grid: 1');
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

// ---- フリーズの長さをそろえる ----

const FL = pluginFile('freeze-length');
const gcdOf = (a, b) => (b ? gcdOf(b, a % b) : a);
/** 返ってきた終点を、エディタと同じように読み直す（4/4: 1 小節 = 全音符 1 つ。先の小節へ繰り上げて、約分する） */
const normalizedEnd = e => {
  const carry = Math.floor(e.n / e.d);
  const n = e.n - carry * e.d;
  const g = gcdOf(n, e.d) || 1;
  return [e.measure + carry, n / g, e.d / g];
};
/** 結果を当てはめたあとのノート（makeCtx に渡す形） */
const notesAfter = (specs, r) =>
  specs.map((s, i) => {
    const id = s.id ?? i + 1;
    const e = (r.notes ?? []).find(n => n.id === id);
    return e ? { ...s, id, end: normalizedEnd(e.end) } : { ...s, id };
  });
/** フリーズの id → 書き出すフレームの長さ */
const lengthsOf = ctx => Object.fromEntries(ctx.chart.notes.filter(n => n.type === 'freeze').map(n => [n.id, n.end.frame - n.frame]));
/** 16 分のフリーズ（BPM 120・60fps では 7.5 フレーム。始点が 16 分の偶数番なら 8・奇数番なら 7 になる） */
const f16 = (lane, measure, k, extra = {}) => ({ lane, at: [measure, k, 16], end: [measure, k + 1, 16], ...extra });

test('フリーズの長さをそろえる: 7 と 8 が混ざる 16 分のフリーズを、伸ばして 8 にそろえる。始点・レーンは変えない', async () => {
  const specs = [f16(0, 0, 0), f16(1, 0, 1), f16(2, 0, 4), f16(3, 0, 7), { lane: 4, at: [1] }];
  const ctx = makeCtx({ notes: specs });
  assert.deepEqual(lengthsOf(ctx), { 1: 8, 2: 7, 3: 8, 4: 7 });
  const r = await runPlugin(FL, ctx);
  // 直すのは、短いほうだけ
  assert.deepEqual(r.notes.map(n => n.id).sort(), [2, 4]);
  for (const n of r.notes) {
    const before = ctx.chart.notes.find(x => x.id === n.id);
    assert.deepEqual([n.lane, n.type, n.measure, n.n, n.d], [before.lane, 'freeze', before.measure, before.n, before.d]);
    // 終点は、始点の小節からの距離で返す（エディタが、先の小節へ繰り上げる）。数は整数で、エディタの上限の中
    assert.ok(Number.isInteger(n.end.n) && Number.isInteger(n.end.d) && n.end.n > 0 && n.end.d <= 1e9 && n.end.n / n.end.d <= 1000);
  }
  const after = makeCtx({ notes: notesAfter(specs, r) });
  assert.deepEqual(lengthsOf(after), { 1: 8, 2: 8, 3: 8, 4: 8 });
  assert.equal(r.message, '2 個のフリーズの長さをそろえました');
  assert.deepEqual(r.report.summary, ['見たフリーズ: 4 個', 'そろえたフリーズ: 2 個（伸ばした 2・縮めた 0）']);
  assert.deepEqual(r.report.table.rows, [['120', '1/16', '8', 2]]);
  assert.deepEqual(r.report.items, []);
  // もう一度動かしても、何も変えない
  const again = await runPlugin(FL, after);
  assert.equal(again.notes, undefined);
  assert.equal(again.message, 'そろえるフリーズはありません');
  assert.deepEqual(again.report.summary, ['見たフリーズ: 4 個', 'そろえたフリーズ: 0 個（伸ばした 0・縮めた 0）']);
});

test('フリーズの長さをそろえる: 伸ばすと次のノートに重なるフリーズがあれば、その音価は縮めて 7 にそろえる', async () => {
  // 2 のフリーズ（7 フレーム: 8 → 15）のすぐ後ろ、16 フレーム目に同じレーンのノート
  const specs = [f16(0, 0, 0), f16(1, 0, 1), { lane: 1, at: [0, 13, 96] }, f16(2, 0, 4)];
  const ctx = makeCtx({ notes: specs });
  assert.equal(ctx.chart.notes.find(n => n.id === 3).frame, 16);
  const r = await runPlugin(FL, ctx);
  assert.deepEqual(r.notes.map(n => n.id).sort(), [1, 4]);
  const after = makeCtx({ notes: notesAfter(specs, r) });
  assert.deepEqual(lengthsOf(after), { 1: 7, 2: 7, 4: 7 });
  assert.deepEqual(r.report.summary, ['見たフリーズ: 3 個', 'そろえたフリーズ: 2 個（伸ばした 0・縮めた 2）']);
  assert.equal(overlaps(after, {}), false);
});

test('フリーズの長さをそろえる: そろえ方「伸ばす」は、重なるフリーズだけ残して知らせる。「縮める」は、いつも短いほうへ', async () => {
  const specs = [f16(0, 0, 0), f16(1, 0, 1), { lane: 1, at: [0, 13, 96] }, f16(2, 0, 3)];
  const long = await runPlugin(FL, makeCtx({ notes: specs, params: { mode: 'long' } }));
  assert.deepEqual(long.notes.map(n => n.id), [4]);
  assert.deepEqual(long.report.items, [{ noteId: 2, text: '伸ばすと次のノートに重なるので、そのままにしました' }]);
  assert.deepEqual(lengthsOf(makeCtx({ notes: notesAfter(specs, long) })), { 1: 8, 2: 7, 4: 8 });
  const free = [f16(0, 0, 0), f16(1, 0, 1), f16(2, 0, 3)];
  const short = await runPlugin(FL, makeCtx({ notes: free, params: { mode: 'short' } }));
  assert.deepEqual(short.notes.map(n => n.id), [1]);
  assert.deepEqual(lengthsOf(makeCtx({ notes: notesAfter(free, short) })), { 1: 7, 2: 7, 3: 7 });
  // 縮めたフリーズ（終点は、元の位置より手前）も、動かし直しで読み取る
  const again = await runPlugin(FL, makeCtx({ notes: notesAfter(free, short), params: { mode: 'short' } }));
  assert.equal(again.notes, undefined);
  assert.deepEqual(again.report.summary, ['見たフリーズ: 3 個', 'そろえたフリーズ: 0 個（伸ばした 0・縮めた 0）']);
});

test('フリーズの長さをそろえる: 縮めると長さが 0 になる音価は、そろえずに知らせる', async () => {
  // BPM 240・60fps の 64 分は 0.94 フレーム。長さは 1 か 0 になる
  const f64 = (lane, k) => ({ lane, at: [0, k, 64], end: [0, k + 1, 64] });
  const specs = [f64(0, 0), f64(1, 1), f64(2, 8)];
  const opts = { bpms: [{ at: [0], bpm: 240 }] };
  const ctx = makeCtx({ notes: specs, ...opts, params: { mode: 'short' } });
  assert.deepEqual(lengthsOf(ctx), { 1: 1, 2: 1, 3: 0 });
  const r = await runPlugin(FL, ctx);
  assert.equal(r.notes, undefined);
  assert.deepEqual(r.report.items, [
    { noteId: 1, text: '縮めると長さが 0 フレームになるので、そろえていません' },
    { noteId: 2, text: '縮めると長さが 0 フレームになるので、そろえていません' },
  ]);
  assert.equal(r.message, 'そろえたフリーズはありません（一覧を見てください）');
  // 伸ばせるなら、伸ばして 1 にそろえる
  const auto = await runPlugin(FL, makeCtx({ notes: specs, ...opts }));
  assert.deepEqual(auto.notes.map(n => n.id), [3]);
  assert.deepEqual(lengthsOf(makeCtx({ notes: notesAfter(specs, auto), ...opts })), { 1: 1, 2: 1, 3: 1 });
});

test('フリーズの長さをそろえる: 最大の音価より長いフリーズは見ない。選んでいれば、選んだフリーズだけ', async () => {
  // BPM 130: 16 分は 6.92 フレーム・8 分は 13.85 フレーム
  const opts = { bpms: [{ at: [0], bpm: 130 }] };
  const f8 = (lane, measure, k) => ({ lane, at: [measure, k, 8], end: [measure, k + 1, 8] });
  const specs = [f8(0, 0, 0), f8(1, 0, 1), f8(2, 0, 2), f8(3, 0, 3), f8(4, 1, 0), f8(5, 1, 1), f8(6, 1, 2)];
  const ctx = makeCtx({ notes: specs, ...opts });
  const lens = Object.values(lengthsOf(ctx));
  assert.deepEqual([Math.min(...lens), Math.max(...lens)], [13, 14]);
  const r = await runPlugin(FL, ctx);
  assert.ok(r.notes.length > 0);
  assert.ok(Object.values(lengthsOf(makeCtx({ notes: notesAfter(specs, r), ...opts }))).every(l => l === 14));
  // 16 分までにすると、8 分のフリーズは見ない
  const narrow = await runPlugin(FL, makeCtx({ notes: specs, ...opts, params: { max: 16 } }));
  assert.equal(narrow.notes, undefined);
  assert.deepEqual(narrow.report.summary[0], '見たフリーズ: 0 個');
  // 16 分より 192 分 1 つだけ長いフリーズ（7.5 フレーム。7 と 8 が混ざる）も、見ない
  const f13 = (lane, k) => ({ lane, at: [0, k, 192], end: [0, k + 13, 192] });
  const over = [f13(0, 0), f13(1, 1), f13(2, 2), f13(3, 3), f13(4, 4), f13(5, 5)];
  assert.equal(new Set(Object.values(lengthsOf(makeCtx({ notes: over, ...opts })))).size, 2);
  assert.equal((await runPlugin(FL, makeCtx({ notes: over, ...opts, params: { max: 16 } }))).notes, undefined);
  assert.ok((await runPlugin(FL, makeCtx({ notes: over, ...opts }))).notes.length > 0);
  // 選んだフリーズだけ（選んだ中でそろえる）
  const short = Object.entries(lengthsOf(ctx)).filter(e => e[1] === 13).map(e => Number(e[0]));
  const long = Object.entries(lengthsOf(ctx)).filter(e => e[1] === 14).map(e => Number(e[0]));
  const pick = [short[0], long[0]];
  const some = await runPlugin(FL, makeCtx({ notes: specs.map((s, i) => ({ ...s, selected: pick.includes(i + 1) })), ...opts }));
  assert.deepEqual(some.notes.map(n => n.id), [short[0]]);
});

test('フリーズの長さをそろえる: BPM ごとに分けてそろえる。途中で BPM が変わるフリーズ・192 分に無いフリーズは、見ずに知らせる', async () => {
  const opts = { bpms: [{ at: [0], bpm: 120 }, { at: [2], bpm: 150 }], offset: 200.3 };
  const specs = [
    f16(0, 0, 0), f16(1, 0, 1), f16(2, 0, 2), f16(3, 0, 3), f16(4, 0, 5),
    // BPM 150: 16 分は 6 フレームちょうど。24 分は 4 フレームちょうど。32 分は 3 フレームちょうど → 64 分 3 つ（4.5 フレーム）を使う
    { lane: 0, at: [2, 0, 64], end: [2, 3, 64] }, { lane: 1, at: [2, 1, 64], end: [2, 4, 64] }, { lane: 2, at: [2, 2, 64], end: [2, 5, 64] }, { lane: 3, at: [2, 3, 64], end: [2, 6, 64] },
    // 途中で BPM が変わる
    { lane: 5, at: [1, 15, 16], end: [2, 1, 16] },
    // 192 分に無い
    { lane: 6, at: [3, 1, 7], end: [3, 2, 7] },
    f16(0, 4, 0), f16(1, 4, 1),
    // 192 分に無いが、最大の音価（4 分）より長い → 一覧にも出さない
    { lane: 6, at: [5, 1, 7], end: [5, 5, 7] },
  ];
  const ctx = makeCtx({ notes: specs, ...opts });
  const r = await runPlugin(FL, ctx);
  const after = lengthsOf(makeCtx({ notes: notesAfter(specs, r), ...opts }));
  assert.deepEqual([1, 2, 3, 4, 5].map(i => after[i]), [8, 8, 8, 8, 8]);
  assert.deepEqual([6, 7, 8, 9].map(i => after[i]), [5, 5, 5, 5]);
  // BPM 150 の 16 分（6 フレームちょうど）は、BPM 120 の 16 分（8 にそろえる）と別に見る
  assert.deepEqual([12, 13].map(i => after[i]), [6, 6]);
  assert.ok(!r.notes.some(n => n.id === 12 || n.id === 13));
  assert.deepEqual(r.report.table.rows.map(row => row.slice(0, 3)), [['120', '1/16', '8'], ['150', '3/64', '5']]);
  assert.deepEqual(r.report.items, [
    { noteId: 10, text: 'フリーズの途中で BPM が変わるので、見ていません' },
    { noteId: 11, text: '始点か終点が 192 分のグリッドに無いので、見ていません' },
  ]);
  assert.equal(r.report.summary.at(-1), '見なかったフリーズ: 2 個（下の一覧）');
});

test('フリーズの長さをそろえる: 伸ばしたあとで重なるノートを足して動かし直すと、前に伸ばしたフリーズも読み取って、グリッドの位置へ戻して縮める', async () => {
  const specs = [f16(0, 0, 0), f16(1, 0, 1), f16(2, 0, 3), f16(3, 0, 4), f16(4, 0, 5)];
  const first = await runPlugin(FL, makeCtx({ notes: specs }));
  const extended = notesAfter(specs, first);
  assert.deepEqual(lengthsOf(makeCtx({ notes: extended })), { 1: 8, 2: 8, 3: 8, 4: 8, 5: 8 });
  // 伸ばしたフリーズの終点は、192 分のグリッドに無い
  assert.ok(first.notes.every(n => 192 % normalizedEnd(n.end)[2] !== 0));
  // 新しいフリーズ（7 フレーム）と、そのすぐ後ろのノートを足す → 伸ばせないので、全部を 7 に
  const more = [...extended, { ...f16(5, 1, 1), id: 6 }, { lane: 5, at: [1, 13, 96], id: 7 }];
  const second = await runPlugin(FL, makeCtx({ notes: more }));
  const after = makeCtx({ notes: notesAfter(more, second) });
  assert.deepEqual(lengthsOf(after), { 1: 7, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7 });
  // 前に伸ばした 2・3・5 は、元の 16 分の位置に戻る（もともと 7 フレームの位置）
  for (const id of [2, 3, 5]) {
    const n = after.chart.notes.find(x => x.id === id);
    const orig = makeCtx({ notes: specs }).chart.notes.find(x => x.id === id);
    assert.equal(n.end.beat, orig.end.beat, `id ${id}`);
  }
  // 3 回目は何も変えない
  assert.equal((await runPlugin(FL, after)).notes, undefined);
});

test('フリーズの長さをそろえる: いろいろな BPM・fps・ずらしで、どの音価も 1 つの長さにそろう（始点は動かない・重なりを作らない）', async () => {
  let seed = 12345;
  const rnd = n => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    // 下の桁は周期が短いので、上の桁を使う
    return (seed >>> 12) % n;
  };
  const cases = [
    { bpms: [{ at: [0], bpm: 137.5 }], fps: 60, offset: 0.37 },
    { bpms: [{ at: [0], bpm: 174 }], fps: 60, offset: 213.9 },
    { bpms: [{ at: [0], bpm: 98.76 }], fps: 59.94, offset: 12.5 },
    { bpms: [{ at: [0], bpm: 200 }, { at: [8], bpm: 87 }, { at: [16], bpm: 200 }], fps: 60, offset: 100 },
    { bpms: [{ at: [0], bpm: 40 }], fps: 120, offset: 0.999 },
  ];
  for (const opts of cases) {
    // レーンごとに、1 小節に 1 つ。長さは 16 分・24 分・12 分・32 分
    const specs = [];
    for (let lane = 0; lane < 7; lane++) {
      for (let m = 0; m < 24; m++) {
        const start = rnd(96); // 192 分で数えた位置（小節の前半）
        const len = [12, 8, 16, 6][rnd(4)];
        specs.push({ lane, at: [m, start, 192], end: [m, start + len, 192] });
      }
    }
    const ctx = makeCtx({ notes: specs, ...opts });
    const r = await runPlugin(FL, ctx);
    const after = makeCtx({ notes: notesAfter(specs, r), ...opts });
    // 音価と BPM ごとに、長さが 1 つ
    const groups = new Map();
    for (const n of after.chart.notes) {
      const spec = specs[n.id - 1];
      const bpm = opts.bpms.filter(b => b.at[0] <= spec.at[0]).at(-1).bpm;
      const key = `${bpm}|${spec.end[1] - spec.at[1]}`;
      groups.set(key, (groups.get(key) ?? new Set()).add(n.end.frame - n.frame));
    }
    // 4 つの音価が、どれも出ている
    assert.equal(new Set([...groups.keys()].map(k => k.split('|')[1])).size, 4);
    for (const [key, lens] of groups) {
      assert.equal(lens.size, 1, `${JSON.stringify(opts)} ${key}: ${[...lens]}`);
      // その長さは、丸める前の長さ（音価 ÷ BPM × fps）の、切り捨てか切り上げ
      const [bpm, len] = key.split('|').map(Number);
      const exact = (((len / 192) * 240) / bpm) * opts.fps;
      assert.ok(Math.abs([...lens][0] - exact) < 1, `${JSON.stringify(opts)} ${key}: ${[...lens]} / ${exact}`);
    }
    // 始点は動かない
    for (const n of after.chart.notes) assert.equal(n.frame, ctx.chart.notes.find(x => x.id === n.id).frame);
    assert.equal(overlaps(after, {}), false);
    assert.deepEqual(r.report.items, [], JSON.stringify(opts));
    // 動かし直しても、変えない。前に動かしたフリーズも、全部見ている
    const again = await runPlugin(FL, after);
    assert.equal(again.notes, undefined, JSON.stringify(opts));
    assert.equal(again.report.summary[0], r.report.summary[0], JSON.stringify(opts));
    assert.deepEqual(again.report.items, [], JSON.stringify(opts));
  }
});

test('フリーズの長さをそろえる: フレームの数え方がエディタと合わないときは、何もしない', async () => {
  const ctx = makeCtx({ notes: [f16(0, 0, 0), f16(1, 0, 1), { lane: 2, at: [1] }] });
  ctx.chart.notes.find(n => n.id === 3).frame += 3;
  const r = await runPlugin(FL, ctx);
  assert.equal(r.notes, undefined);
  assert.equal(r.message, 'フレームの計算がエディタと合わないので、何もしていません');
});

test('フリーズの長さをそろえる: 英語・韓国語でも、同じ結果を返す', async () => {
  const specs = [f16(0, 0, 0), f16(1, 0, 1), { lane: 1, at: [0, 13, 96] }, f16(2, 0, 3), { lane: 6, at: [3, 1, 7], end: [3, 2, 7] }];
  for (const lang of ['en', 'ko']) {
    const { plugins } = loadPlugin(FL, lang);
    const texts = [plugins[0].name, plugins[0].description, ...plugins[0].actions.flatMap(a => [a.label, ...a.params.flatMap(p => [p.label, p.description, ...(p.options ?? []).map(o => o.label)])])];
    assert.ok(texts.every(x => typeof x === 'string' && x !== '' && !/[ぁ-んァ-ン一-龠]/.test(x)), lang);
    for (const mode of ['auto', 'long', 'short']) {
      const r = await runPlugin(FL, makeCtx({ notes: specs, lang, params: { mode } }));
      const ja = await runPlugin(FL, makeCtx({ notes: specs, params: { mode } }));
      assert.deepEqual(r.notes, ja.notes, `${lang} ${mode}`);
      assert.ok([r.message, r.report.title, ...r.report.summary, ...r.report.items.map(i => i.text), ...(r.report.table?.columns ?? [])].every(x => !/[ぁ-んァ-ン一-龠]/.test(x)), `${lang} ${mode}`);
    }
  }
});

test('フリーズの長さをそろえる: エディタの確かめ（ずらしを入れないフレーム）で断られる位置には置かない', async () => {
  // BPM 240・60fps の 64 分は 0.94 フレーム。ずらしが小数（0.7）だと、書き出すフレームの長さが 1 でも、ずらしを入れないフレームでは 0 になる位置がある
  const f64 = (lane, k) => ({ lane, at: [0, k, 64], end: [0, k + 1, 64] });
  const specs = Array.from({ length: 32 }, (_, k) => f64(k % 7, k * 3));
  const opts = { bpms: [{ at: [0], bpm: 240 }], offset: 0.7 };
  const ctx = makeCtx({ notes: specs, ...opts });
  assert.deepEqual([...new Set(Object.values(lengthsOf(ctx)))].sort(), [0, 1]);
  const r = await runPlugin(FL, ctx);
  assert.ok(r.notes.length > 0);
  const after = notesAfter(specs, r);
  assert.ok(Object.values(lengthsOf(makeCtx({ notes: after, ...opts }))).every(l => l === 1));
  // ずらしを入れないフレームでも、書き換えたフリーズには長さがある
  const raw = makeCtx({ notes: after, bpms: opts.bpms });
  for (const e of r.notes) assert.ok(lengthsOf(raw)[e.id] >= 1, `id ${e.id}`);
  assert.deepEqual(r.report.items, []);
});

test('フリーズの長さをそろえる: 前のノートと同じフレームから始まるフリーズ（取り込んだ譜面などの重なり）は、触らずに知らせる', async () => {
  // 2 のフリーズ（フレーム 9 → 16・長さ 7）と同じフレーム 9 に、同じレーンのノート 3 が先にある
  const specs = [f16(0, 0, 0), { lane: 1, at: [0, 14, 192], end: [0, 26, 192] }, { lane: 1, at: [0, 139, 1920] }, f16(2, 0, 4)];
  const ctx = makeCtx({ notes: specs });
  assert.deepEqual(lengthsOf(ctx), { 1: 8, 2: 7, 4: 8 });
  assert.deepEqual([2, 3].map(id => ctx.chart.notes.find(n => n.id === id).frame), [9, 9]);
  const r = await runPlugin(FL, ctx);
  assert.equal(r.notes, undefined);
  assert.deepEqual(r.report.items, [{ noteId: 2, text: '終点の位置を決められなかったので、そのままにしました' }]);
  assert.deepEqual(r.report.summary, ['見たフリーズ: 3 個', 'そろえたフリーズ: 0 個（伸ばした 0・縮めた 0）', 'そろえられなかったフリーズ: 1 個（下の一覧）']);
});

test('フリーズの長さをそろえる: もう長さがそろっている音価は、短いほうにそろっていても変えない。次のノートが 2 フレーム後ろなら伸ばす', async () => {
  // どちらも 7 フレーム
  const same = [f16(0, 0, 1), f16(1, 0, 3)];
  const ctx = makeCtx({ notes: same });
  assert.deepEqual(lengthsOf(ctx), { 1: 7, 2: 7 });
  const r = await runPlugin(FL, ctx);
  assert.equal(r.notes, undefined);
  assert.equal(r.message, 'そろえるフリーズはありません');
  // 2 のフリーズ（8 → 15）の 2 フレーム後ろ（17）に、同じレーンのノート → 16 まで伸ばせる
  const specs = [f16(0, 0, 0), f16(1, 0, 1), { lane: 1, at: [0, 27, 192] }];
  const near = makeCtx({ notes: specs });
  assert.equal(near.chart.notes.find(n => n.id === 3).frame, 17);
  const ext = await runPlugin(FL, near);
  assert.deepEqual(ext.notes.map(n => n.id), [2]);
  assert.deepEqual(lengthsOf(makeCtx({ notes: notesAfter(specs, ext) })), { 1: 8, 2: 8 });
});

test('フリーズの長さをそろえる: ずらしが小数でも、ずらしを入れないフレーム（エディタの確かめ）で、長さが 0 にならず、次のノートに重ならない', async () => {
  // BPM 240・60fps の 48 分は 1.25 フレーム（長さは 1 か 2）。「縮める」で 1 にそろえる
  const opts = { bpms: [{ at: [0], bpm: 240 }], offset: 0.7 };
  const specs = Array.from({ length: 24 }, (_, k) => ({ lane: k % 7, at: [0, k * 9 + (k % 5), 192], end: [0, k * 9 + (k % 5) + 4, 192] }));
  specs.push({ lane: 0, at: [2, 2, 192], end: [2, 6, 192] });
  const ctx = makeCtx({ notes: specs, ...opts, params: { mode: 'short' } });
  assert.deepEqual([...new Set(Object.values(lengthsOf(ctx)))].sort(), [1, 2]);
  const r = await runPlugin(FL, ctx);
  const after = notesAfter(specs, r);
  assert.ok(Object.values(lengthsOf(makeCtx({ notes: after, ...opts }))).every(l => l === 1));
  const raw = lengthsOf(makeCtx({ notes: after, bpms: opts.bpms }));
  for (const e of r.notes) assert.ok(raw[e.id] >= 1, `id ${e.id}`);
  assert.deepEqual(r.report.items, []);

  // BPM 120・ずらし 0.3: 2 のフリーズ（7 フレーム）を 8 に伸ばす。次のノートは、書き出すフレームでは 1 つ空くが、ずらしを入れないフレームでは隣
  const near = { offset: 0.3 };
  const tight = [f16(0, 0, 0), f16(1, 0, 1), { lane: 1, at: [0, 26, 192] }];
  const before = makeCtx({ notes: tight, ...near });
  assert.deepEqual(lengthsOf(before), { 1: 8, 2: 7 });
  assert.equal(before.chart.notes.find(n => n.id === 3).frame - before.chart.notes.find(n => n.id === 2).end.frame, 2);
  const ext = await runPlugin(FL, before);
  assert.deepEqual(ext.notes.map(n => n.id), [2]);
  const done = notesAfter(tight, ext);
  assert.deepEqual(lengthsOf(makeCtx({ notes: done, ...near })), { 1: 8, 2: 8 });
  const rawCtx = makeCtx({ notes: done });
  const frz = rawCtx.chart.notes.find(n => n.id === 2);
  assert.ok(rawCtx.chart.notes.find(n => n.id === 3).frame > frz.end.frame);
});

test('フリーズの長さをそろえる: 終点が細かい位置にあっても、このプラグインの置いた位置（印が奇数）でなければ、音価を読まない', async () => {
  // 192 × 65536 分の位置にあるが、番号を 256 で割った余りが偶数（印でない）
  const odd = { lane: 2, at: [0, 120, 192], end: [0, 124 * 65536 + 2, 192 * 65536] };
  const specs = [f16(0, 0, 0), f16(1, 0, 1), odd];
  const r = await runPlugin(FL, makeCtx({ notes: specs }));
  assert.deepEqual(r.notes.map(n => n.id), [2]);
  assert.deepEqual(r.report.items, [{ noteId: 3, text: '始点か終点が 192 分のグリッドに無いので、見ていません' }]);
});

test('フリーズの長さをそろえる: 速い BPM でも、前に伸ばしたフリーズを動かし直しで見落とさない（最大の音価ちょうどのフリーズ）', async () => {
  // BPM 200・60fps: 16 分は 4.5 フレーム。1 フレームは 192 分で 2.7 個ぶん（外して置いた終点は、元の位置から 192 分で 2 個より離れる）
  const opts = { bpms: [{ at: [0], bpm: 200 }] };
  const specs = [f16(0, 0, 0), f16(1, 0, 1), f16(2, 0, 2), f16(3, 0, 3), f16(4, 1, 5), f16(5, 1, 7)];
  const first = await runPlugin(FL, makeCtx({ notes: specs, ...opts, params: { max: 16 } }));
  const extended = notesAfter(specs, first);
  assert.deepEqual(Object.values(lengthsOf(makeCtx({ notes: extended, ...opts }))), [5, 5, 5, 5, 5, 5]);
  assert.equal(first.report.summary[0], '見たフリーズ: 6 個');
  const again = await runPlugin(FL, makeCtx({ notes: extended, ...opts, params: { max: 16 } }));
  assert.equal(again.notes, undefined);
  assert.equal(again.report.summary[0], '見たフリーズ: 6 個');
  // 4 フレームのフリーズを足して「短いほうにそろえる」→ 前に伸ばしたものも、全部 4 に
  const more = [...extended, { id: 7, lane: 6, at: [3, 1, 16], end: [3, 2, 16] }];
  const short = await runPlugin(FL, makeCtx({ notes: more, ...opts, params: { max: 16, mode: 'short' } }));
  assert.equal(short.report.summary[0], '見たフリーズ: 7 個');
  assert.deepEqual(Object.values(lengthsOf(makeCtx({ notes: notesAfter(more, short), ...opts }))), [4, 4, 4, 4, 4, 4, 4]);
});

test('フリーズの長さをそろえる: 伸ばしたフリーズをコピーして貼り付けても（終点ごと動く）、あとで BPM を変えても、元の音価を読み取る', async () => {
  const opts = { bpms: [{ at: [0], bpm: 200 }] };
  const specs = [f16(0, 0, 0), f16(1, 0, 1)];
  const first = await runPlugin(FL, makeCtx({ notes: specs, ...opts }));
  assert.deepEqual(first.notes.map(n => n.id), [2]);
  const [m, n, d] = normalizedEnd(first.notes[0].end);
  // 貼り付け: 16 分 k 個ぶん後ろへ（始点も終点も同じだけ動く）
  const pasted = k => {
    const start = 1 + k;
    const end = normalizedEnd({ measure: m, n: n + (k * d) / 16, d });
    return { lane: 1, at: [Math.floor(start / 16), start % 16, 16], end };
  };
  const after = [...notesAfter(specs, first), { ...pasted(16), id: 3 }, { ...pasted(21), id: 4 }, { ...pasted(37), id: 5 }];
  const ctx = makeCtx({ notes: after, ...opts });
  assert.deepEqual(lengthsOf(ctx)[2], 5);
  const again = await runPlugin(FL, ctx);
  assert.equal(again.report.summary[0], '見たフリーズ: 5 個');
  assert.deepEqual(again.report.items, []);
  // 16 分として見る（12 分などに読み違えない）
  assert.ok((again.report.table?.rows ?? []).every(row => row[1] === '1/16'));
  const done = makeCtx({ notes: notesAfter(after, again), ...opts });
  assert.equal(new Set(Object.values(lengthsOf(done))).size, 1);
  // 「短いほうにそろえる」で、4 フレームのフリーズに合わせると、どれも 16 分として縮む（グリッドの位置で 4 フレームになる 2・3 は、16 分の位置へ戻る）
  const base = [...notesAfter(after, again), { id: 6, lane: 5, at: [5, 1, 16], end: [5, 2, 16] }];
  const short = await runPlugin(FL, makeCtx({ notes: base, ...opts, params: { mode: 'short' } }));
  const last = makeCtx({ notes: notesAfter(base, short), ...opts });
  assert.deepEqual(Object.values(lengthsOf(last)), [4, 4, 4, 4, 4, 4]);
  assert.ok(short.report.table.rows.every(row => row[1] === '1/16'));
  for (const id of [2, 3, 6]) {
    const x = last.chart.notes.find(k => k.id === id);
    assert.ok(Math.abs(x.end.beat - x.beat - 0.25) < 1e-9, `id ${id}`);
  }

  // BPM 260 でそろえたあと、BPM を 130 に変える（1 フレームの幅が半分になり、外した終点は元の位置から 2 フレームより離れる）
  const fast = Array.from({ length: 8 }, (_, i) => f16(i % 7, i, i));
  const run260 = await runPlugin(FL, makeCtx({ notes: fast, bpms: [{ at: [0], bpm: 260 }] }));
  assert.ok(run260.notes.length > 0);
  const slow = { bpms: [{ at: [0], bpm: 130 }] };
  const kept = notesAfter(fast, run260);
  const run130 = await runPlugin(FL, makeCtx({ notes: kept, ...slow }));
  assert.equal(run130.report.summary[0], '見たフリーズ: 8 個');
  assert.deepEqual(run130.report.items, []);
  assert.equal(new Set(Object.values(lengthsOf(makeCtx({ notes: notesAfter(kept, run130), ...slow })))).size, 1);
});

test('フリーズの長さをそろえる: 長いフリーズの中に入っているフリーズ（前からある重なり）は、すぐ前のノートに重なっていなくても、触らずに知らせる', async () => {
  // 1 のフリーズ（2 小節ぶん）の中に、同じレーンの 2（単押し）と 3（16 分のフリーズ）がある
  const specs = [{ lane: 0, at: [0], end: [2] }, { lane: 0, at: [0, 1, 2] }, { lane: 0, at: [1, 1, 16], end: [1, 2, 16] }, { lane: 1, at: [1, 0, 16], end: [1, 1, 16] }];
  const ctx = makeCtx({ notes: specs });
  assert.deepEqual([lengthsOf(ctx)[3], lengthsOf(ctx)[4]], [7, 8]);
  const r = await runPlugin(FL, ctx);
  assert.equal(r.notes, undefined);
  assert.deepEqual(r.report.items, [{ noteId: 3, text: '終点の位置を決められなかったので、そのままにしました' }]);
});

test('フリーズの長さをそろえる: 伸ばせず、縮めると 0 フレームになるときは、伸ばせない原因のフリーズも知らせる', async () => {
  // BPM 240 の 64 分（0.94 フレーム）。3 は 0 フレームで、すぐ後ろに同じレーンのノート（伸ばせない）
  const f64 = (lane, k) => ({ lane, at: [0, k, 64], end: [0, k + 1, 64] });
  const specs = [f64(0, 0), f64(1, 1), f64(2, 8), f64(3, 16), { lane: 2, at: [0, 272, 1920] }];
  const ctx = makeCtx({ notes: specs, bpms: [{ at: [0], bpm: 240 }] });
  assert.deepEqual(lengthsOf(ctx), { 1: 1, 2: 1, 3: 0, 4: 1 });
  const r = await runPlugin(FL, ctx);
  assert.equal(r.notes, undefined);
  assert.deepEqual(r.report.items, [
    { noteId: 1, text: '縮めると長さが 0 フレームになるので、そろえていません' },
    { noteId: 2, text: '縮めると長さが 0 フレームになるので、そろえていません' },
    { noteId: 3, text: '伸ばすと次のノートに重なるので、そのままにしました' },
    { noteId: 4, text: '縮めると長さが 0 フレームになるので、そろえていません' },
  ]);
});

// ---- 音符の細かさで色分け ----

/** エディタの core/gridColors.ts と同じ決まり: 上から見て、はじめに乗った段の色 */
const colorAt = (c, d) => c.steps.find(s => s.grid % d === 0)?.color ?? c.other;

test('音符の細かさで色分け: DDR 風は、4分 赤・8分 青・16分 黄・そのほかは全部同じ緑', async () => {
  const { noteColors: c, ...rest } = await runPlugin(pluginFile('note-colors'), makeCtx({ noteColors: false }));
  assert.deepEqual(rest, {}, '譜面を変えるものは返さない');
  const [red, blue, yellow, green] = [4, 8, 16, 12].map(d => colorAt(c, d));
  assert.equal(new Set([red, blue, yellow, green]).size, 4);
  for (const d of [1, 2]) assert.equal(colorAt(c, d), red);
  for (const d of [3, 6, 24, 32, 48, 64, 5, 7, 192]) assert.equal(colorAt(c, d), green, `1/${d}`);
});

test('音符の細かさで色分け: 細かく分ける配色は、段ごとに別の色。色の形と段の数は、エディタが受け取る範囲', async () => {
  const { noteColors: c } = await runPlugin(pluginFile('note-colors'), makeCtx({ noteColors: true, params: { palette: 'fine' } }));
  const grids = [4, 8, 12, 16, 24, 32, 48, 64, 192];
  assert.equal(new Set(grids.map(d => colorAt(c, d))).size, grids.length);
  assert.equal(colorAt(c, 3), colorAt(c, 12), '3 連符は 12分');
  assert.ok(c.steps.length <= 16);
  for (const x of [...c.steps.map(s => s.color), c.other]) assert.match(x, /^#[0-9a-f]{6}$/);
});

test('音符の細かさで色分け: 対応していないエディタでは、一言だけ返す', async () => {
  for (const lang of ['ja', 'en', 'ko']) {
    const r = await runPlugin(pluginFile('note-colors'), makeCtx({ lang }));
    assert.deepEqual(Object.keys(r), ['message']);
  }
});
