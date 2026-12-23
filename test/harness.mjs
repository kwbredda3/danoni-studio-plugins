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

/** エディタが「本体にあるもの」として出すアニメーション名（エディタの core/sprites.ts の ENGINE_ANIMATIONS と同じ） */
export const ENGINE_ANIMATIONS = [
  'fadeIn0',
  'fadeOut0',
  'leftToRight',
  'leftToRightFade',
  'upToDown',
  'upToDownFade',
  'slowlyAppearing',
  'fromBig',
  'smallToNormalY',
  'brightToDark',
  'blur',
  'spinX',
  'spinY',
  'spinZ',
];

/** 背景・マスクのパスの種類（エディタの spritePathKindOf と同じ決まり） */
const pathKindOf = path => {
  const p = path.trim();
  if (p === '') return 'clear';
  if (p.startsWith('[c]')) return 'color';
  if (p.startsWith('[t]')) return 'transform';
  if (p === '[loop]') return 'loop';
  if (p === '[jump]') return 'jump';
  return /\.(png|gif|bmp|jpg|jpeg|svg)$/i.test(p.split('?')[0] ?? '') ? 'image' : 'text';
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
 * 位置 [小節, n, d]（4/4）→ 拍とフレーム。エディタと同じ丸め（floor(秒 × fps + ずらし + 0.5 + 1e-6)）。
 * bpms は [{ at: [小節, n, d], bpm }]（曲の頭のものが要る）。offset は、書き出しのずらし（blankFrame など。小数でもよい）
 */
export const makeTiming = ({ bpms = [{ at: [0], bpm: 120 }], fps = 60, offset = 0 } = {}) => {
  const beatOf = ([measure, n = 0, d = 1]) => (measure + n / d) * 4;
  const marks = [];
  let sec = 0;
  const sorted = bpms.map(b => ({ beat: beatOf(b.at), bpm: b.bpm, at: b.at })).sort((a, b) => a.beat - b.beat);
  sorted.forEach((m, i) => {
    if (i > 0) sec += ((m.beat - sorted[i - 1].beat) * 60) / sorted[i - 1].bpm;
    marks.push({ ...m, sec });
  });
  const frameOfBeat = beat => {
    let m = marks[0];
    for (const k of marks) {
      if (k.beat <= beat + 4e-12) m = k;
      else break;
    }
    return Math.floor((m.sec + ((beat - m.beat) * 60) / m.bpm) * fps + offset + 0.5 + 1e-6);
  };
  const pos = ([measure, n = 0, d = 1]) => ({ measure, n, d, beat: beatOf([measure, n, d]), frame: frameOfBeat(beatOf([measure, n, d])) });
  return { fps, marks, pos, frameOfBeat };
};

/**
 * run(ctx) に渡すものを作る。全部 4/4。何も書かなければ BPM 120・60fps（1 小節 = 120 フレーム）。
 * bpms・fps・offset を書くと、そのテンポとずらしでフレームを数える（makeTiming）。
 * notes は { lane, at: [小節, n, d], end?: [小節, n, d], selected?, id? } の配列。
 * words（歌詞の行）は { at: [小節, n, d], text, depth?, locale?, fadeIn?, fadeOut?, atStart?, id? } の配列。cursor は [小節, n, d]
 * sprites（背景・マスクの行）は { kind: 'back' | 'mask', at: [小節, n, d], path, depth?, locale?, animationName?, animationDuration?, selected?, id? } の配列。
 * animations は、エディタが出すアニメーション名の選択肢（作品の CSS・本体・作品の中で使っている名前）
 * keychs（キー変化の行）は { at: [小節, n, d], text, fadeIn?, fadeOut?, atStart?, selected?, id? } の配列
 * noteColors（ノートの色分けを表示中か）。書かなければ、ctx.noteColors は無い（前のエディタと同じ）
 * project（作品全体）は { title?, dos, charts? }。書かなければ、ctx.project は無い（前のエディタと同じ）
 */
export const makeCtx = ({
  keyMode = KEY_MODES[7],
  notes = [],
  words = [],
  sprites = [],
  keychs = [],
  animations = ENGINE_ANIMATIONS,
  cursor = [0],
  params = {},
  lang = 'ja',
  grid = 16,
  bpms = [{ at: [0], bpm: 120 }],
  fps = 60,
  offset = 0,
  project,
  noteColors,
} = {}) => {
  const timing = makeTiming({ bpms, fps, offset });
  const pos = timing.pos;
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
  // 背景・マスクの行。パスの種類と「付けられるか」は、エディタと同じ決まりで決める
  const spriteList = sprites
    .map((x, i) => {
      const pathKind = pathKindOf(x.path ?? '');
      const depth = x.depth ?? 0;
      return {
        id: x.id ?? i + 1,
        ...pos(x.at),
        kind: x.kind ?? 'back',
        depth,
        locale: x.locale ?? '',
        pathKind,
        animatable: depth !== 'ALL' && ['image', 'text', 'color'].includes(pathKind),
        path: x.path ?? '',
        className: '',
        left: '',
        top: '',
        width: '',
        height: '',
        opacity: '',
        animationName: x.animationName ?? '',
        animationDuration: x.animationDuration ?? '',
        animationFillMode: '',
        atStart: false,
        selected: !!x.selected,
      };
    })
    .sort((a, b) => a.frame - b.frame);
  // キー変化の行。書き出す順（フレーム・番号の順。開始と同時は 0）。付けられるか・作らない理由・前後のフレームは、エディタと同じ決まりで決める
  // 本体の trimStr（タブは全部・前後の半角スペース）
  const trimStr = s => s.split('\t').join('').replace(/^ +| +$/g, '');
  const alphaOk = text =>
    text.split('/').every(part => {
      const a = trimStr(part.split(':')[1] ?? '');
      return a === '' || /^(\d+(\.\d+)?|\.\d+)$/.test(a);
    });
  const keychRows = keychs
    .map((x, i) => ({ id: x.id ?? i + 1, ...pos(x.at), x }))
    .map(r => ({ ...r, out: r.x.atStart ? 0 : r.frame }))
    .sort((a, b) => a.out - b.out || a.id - b.id);
  // 同じフレームの行は、最後の行だけが切り替え。「1 つ前」は前のフレームの最後の行
  const prevOf = k => {
    let j = k - 1;
    while (j >= 0 && keychRows[j].out === keychRows[k].out) j--;
    return j;
  };
  const keychList = keychRows.map((r, k) => {
    const ok = alphaOk(r.x.text);
    const p = prevOf(k);
    const prevOk = p < 0 || alphaOk(keychRows[p].x.text);
    const shadowed = k + 1 < keychRows.length && keychRows[k + 1].out === r.out;
    const blocked = r.x.atStart ? 'atStart' : r.out < 1 ? 'frame' : shadowed ? 'sameFrame' : !ok ? 'alpha' : !prevOk ? 'prevAlpha' : null;
    const later = keychRows.find((x, j) => j > k && x.out > r.out);
    return {
      id: r.id,
      measure: r.measure,
      n: r.n,
      d: r.d,
      beat: r.beat,
      frame: r.frame,
      text: r.x.text,
      targets: r.x.text.split('/').map(s => s.split(':')[0].trim()).filter(s => s !== ''),
      fadeIn: r.x.fadeIn ?? 0,
      fadeOut: r.x.fadeOut ?? 0,
      fadable: !r.x.atStart && ok,
      blocked,
      prevFrame: p < 0 ? 0 : keychRows[p].out,
      nextFrame: later ? later.out : null,
      atStart: !!r.x.atStart,
      selected: !!r.x.selected,
    };
  });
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
    chart: { index: 0, label: 'Normal', notes: list, words: wordList, sprites: spriteList, keychs: keychList, dos: '' },
    animations: [...animations],
    selection:
      picked.length > 0
        ? { noteIds: picked.map(n => n.id), lanes: [...new Set(picked.map(n => n.lane))].sort((a, b) => a - b), from: bare(picked[0]), to: bare(last.end ?? last) }
        : null,
    cursor: pos(cursor),
    grid,
    timeline: { fps, sigs: [{ measure: 0, beats: 4, unit: 4 }], bpms: timing.marks.map(m => ({ ...pos(m.at), bpm: m.bpm })) },
    headers: {},
    blankFrame: 200,
    startNumber: 0,
    params,
    ...(noteColors === undefined ? {} : { noteColors }),
    ...(project ? { project: { title: project.title ?? '', dos: project.dos, charts: project.charts ?? [] } } : {}),
    log() {},
  };
};

/** 入力欄の既定の値を埋める（エディタと同じ決まり） */
export const withDefaults = (action, ctx) => {
  const all = Array.from({ length: ctx.keyMode.num }, (_, i) => i);
  const params = { ...ctx.params };
  for (const spec of action.params ?? []) {
    if (spec.id in params) continue;
    // アニメーションの欄は、エディタでは「選んでいない」（''）から始まる
    if (spec.type === 'animation') params[spec.id] = '';
    else if (spec.type !== 'lanes') params[spec.id] = spec.default;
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

/**
 * 返したファイル（files）が、エディタの決まりに合っているか（エディタの core/pluginV2.ts の checkFiles と同じ決まり）。
 * 合っていれば null、合わなければ理由。エディタは、1 つでも合わなければ、結果を丸ごと断る（ノートなども入らない）
 */
export const filesError = files => {
  if (files === undefined || files === null) return null;
  if (!Array.isArray(files)) return 'files は配列で返す';
  if (files.length > 4) return `ファイルは 4 個まで（${files.length} 個）`;
  const names = new Set();
  let chars = 0;
  for (const [i, f] of files.entries()) {
    if (!f || typeof f !== 'object' || typeof f.name !== 'string' || typeof f.text !== 'string') return `${i + 1} 番目: name と text は文字にする`;
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(f.name) || !/\.(?:txt|json|csv)$/.test(f.name)) return `${i + 1} 番目: 名前（${f.name}）が決まりに合わない`;
    const key = f.name.toLowerCase();
    if (names.has(key)) return `${i + 1} 番目: 同じ名前（${f.name}）が 2 回ある`;
    names.add(key);
    chars += f.text.length;
  }
  return chars > 10_000_000 ? `中身が合わせて ${chars} 文字（1000 万文字まで）` : null;
};
