// プラグインを、エディタなしで動かして確かめるための道具。
//
// エディタは、プラグインのファイルを隔離した Worker の中で読み、danoniEditor.registerPlugin で名乗った中身を受け取り、
// ボタンが押されたら run(ctx) を呼ぶ。ここでは同じことを Node の vm でする（隔離の確かめはエディタ側の試験でする）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const LANGS = ['ja', 'en', 'ko'];

/** プラグインのファイルを読み、名乗った中身（registerPlugin に渡したもの）を返す */
export const loadPlugin = (file, lang = 'ja') => {
  const plugins = [];
  const logs = [];
  const log = (...args) => logs.push(args.map(String).join(' '));
  const scope = {
    danoniEditor: { apiVersion: 2, lang, registerPlugin: p => plugins.push(p) },
    console: { log, info: log, warn: log, error: log, debug: log },
  };
  scope.self = scope;
  scope.window = scope;
  vm.runInNewContext(readFileSync(file, 'utf8'), scope, { filename: file });
  return { plugins, logs };
};

/** 何も特別でない n レーンのキーモード（キーの名前は 1・2・3…） */
export const plainMode = n => ({
  id: String(n),
  num: n,
  charas: Array.from({ length: n }, (_, i) => `lane${i}`),
  colorGroups: Array.from({ length: n }, () => 0),
  keyLabels: Array.from({ length: n }, (_, i) => String(i + 1)),
  order: Array.from({ length: n }, (_, i) => i),
});

export const KEY_MODES = {
  7: {
    id: '7',
    num: 7,
    charas: ['left', 'leftdia', 'down', 'space', 'up', 'rightdia', 'right'],
    colorGroups: [0, 1, 0, 2, 0, 1, 0],
    keyLabels: ['S', 'D', 'F', 'G', 'J', 'K', 'L'],
    order: [0, 1, 2, 3, 4, 5, 6],
  },
  '11L': {
    id: '11L',
    num: 11,
    charas: ['sleft', 'sdown', 'sup', 'sright', 'left', 'leftdia', 'down', 'space', 'up', 'rightdia', 'right'],
    colorGroups: [3, 3, 3, 3, 0, 1, 0, 2, 0, 1, 0],
    keyLabels: ['W', 'E', '3', 'R', 'S', 'D', 'F', 'G', 'J', 'K', 'L'],
    order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },
};

/**
 * run(ctx) に渡すものを作る。全部 4/4・BPM 120・60fps（1 小節 = 120 フレーム）。
 * notes は { lane, at: [小節, n, d], end?: [小節, n, d], selected?, id? } の配列。
 * words（歌詞の行）は { at: [小節, n, d], text, depth?, locale?, fadeIn?, fadeOut?, atStart?, id? } の配列。cursor は [小節, n, d]
 */
export const makeCtx = ({ keyMode = KEY_MODES[7], notes = [], words = [], cursor = [0], params = {}, lang = 'ja', grid = 16 } = {}) => {
  const pos = ([measure, n = 0, d = 1]) => ({ measure, n, d, beat: (measure + n / d) * 4, frame: Math.round((measure + n / d) * 120) });
  // 歌詞の行。種類は文字から決まる（エディタと同じ）。次の歌詞は、同じ段・同じ言語の、あとに出る歌詞（コマンドの行は数えない）
  const kindOf = text =>
    text === '[fadein]' ? 'fadein' : text === '[fadeout]' ? 'fadeout' : ['[left]', '[center]', '[right]'].includes(text) ? 'align' : /^\[fontSize=\d+\]$/.test(text) ? 'fontSize' : 'text';
  const wordList = words
    .map((x, i) => ({ id: x.id ?? i + 1, ...pos(x.at), depth: x.depth ?? 0, locale: x.locale ?? '', kind: kindOf(x.text), text: x.text, fadeIn: x.fadeIn ?? 0, fadeOut: x.fadeOut ?? 0, atStart: !!x.atStart }))
    .sort((a, b) => a.frame - b.frame || a.depth - b.depth);
  // 出る順は、書き出すフレームで見る（開始と同時の歌詞は、置いた位置に関係なく 0）
  const start = o => (o.atStart ? 0 : o.frame);
  for (const w of wordList) {
    const later = wordList.filter(o => o.id !== w.id && o.kind === 'text' && o.depth === w.depth && o.locale === w.locale && start(o) > start(w));
    w.nextFrame = w.kind === 'text' && later.length > 0 ? Math.min(...later.map(start)) : null;
  }
  const list = notes
    .map((x, i) => {
      const head = pos(x.at);
      const end = x.end ? pos(x.end) : undefined;
      return { id: x.id ?? i + 1, lane: x.lane, type: end ? 'freeze' : 'tap', ...head, ...(end ? { end, endFrame: end.frame } : {}), selected: !!x.selected };
    })
    .sort((a, b) => a.frame - b.frame || a.lane - b.lane);
  const picked = list.filter(n => n.selected);
  const last = picked.reduce((m, n) => (m === null || (n.end ?? n).frame >= (m.end ?? m).frame ? n : m), null);
  const bare = p => ({ measure: p.measure, n: p.n, d: p.d, beat: p.beat, frame: p.frame });
  return {
    apiVersion: 2,
    lang,
    keyMode,
    chart: { index: 0, label: 'Normal', notes: list, words: wordList, dos: '' },
    selection:
      picked.length > 0
        ? { noteIds: picked.map(n => n.id), lanes: [...new Set(picked.map(n => n.lane))].sort((a, b) => a - b), from: bare(picked[0]), to: bare(last.end ?? last) }
        : null,
    cursor: pos(cursor),
    grid,
    timeline: { fps: 60, sigs: [{ measure: 0, beats: 4, unit: 4 }], bpms: [{ ...pos([0]), bpm: 120 }] },
    headers: {},
    blankFrame: 200,
    startNumber: 0,
    params,
    log() {},
  };
};

/** 入力欄の既定の値を埋める（エディタと同じ決まり） */
export const withDefaults = (action, ctx) => {
  const all = Array.from({ length: ctx.keyMode.num }, (_, i) => i);
  const params = { ...ctx.params };
  for (const spec of action.params ?? []) {
    if (spec.id in params) continue;
    if (spec.type !== 'lanes') params[spec.id] = spec.default;
    else if (spec.default === 'all') params[spec.id] = all;
    else if (Array.isArray(spec.default)) params[spec.id] = spec.default.filter(l => l < ctx.keyMode.num);
    else params[spec.id] = ctx.selection && ctx.selection.lanes.length > 0 ? ctx.selection.lanes : all;
  }
  return { ...ctx, params };
};

/** ファイルを読んで、操作を 1 回動かす。戻り値は run が返したもの */
export const runPlugin = async (file, ctx, actionId) => {
  const { plugins } = loadPlugin(file, ctx.lang);
  const plugin = plugins[0];
  const action = actionId ? plugin.actions.find(a => a.id === actionId) : plugin.actions[0];
  // エディタでは、結果は Worker から写しで届く。ここでも写しにする（関数などが入っていれば、ここで落ちる）
  return structuredClone(await action.run(withDefaults(action, ctx)));
};

/** 返ってきた notes を当てはめたあとの、id → レーン */
export const lanesAfter = (ctx, result) => {
  const out = new Map(ctx.chart.notes.map(n => [n.id, n.lane]));
  for (const n of result.notes ?? []) out.set(n.id, n.lane);
  return out;
};

/** 当てはめたあとに、同じレーンで重なるノートが無いか（フレームの区間で見る） */
export const overlaps = (ctx, result) => {
  const after = lanesAfter(ctx, result);
  const spans = ctx.chart.notes.map(n => ({ lane: after.get(n.id), from: n.frame, to: n.end ? n.end.frame : n.frame }));
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i];
      const b = spans[j];
      if (a.lane === b.lane && a.from <= b.to && b.from <= a.to) return true;
    }
  }
  return false;
};

export const pluginFile = name => `${ROOT}plugins/${name}.js`;
