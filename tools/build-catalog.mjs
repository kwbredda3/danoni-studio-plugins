// catalog.json（エディタが読む一覧）を、plugins/ のファイルから作る。
//
//   node tools/build-catalog.mjs          … 作って書く
//   node tools/build-catalog.mjs --check  … いまの catalog.json と同じかを確かめるだけ（違えば終了コード 1）
//   node tools/build-catalog.mjs --same-version … 中身を変えたのに version が同じでも書く（まだ公開していない直しのとき）
//
// 名前・説明・バージョンは、プラグインのファイルを 3 つの言語で読んで取り出す（ファイルが正）。
// エディタは sha256 で、取ってきたファイルが一覧と同じ版かを確かめる。
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGS, ROOT, loadPlugin } from '../test/harness.mjs';

const CATALOG = `${ROOT}catalog.json`;

/** 言語が違っても同じはずの部分（id・操作・入力欄の形） */
const shapeOf = p =>
  JSON.stringify({
    id: p.id,
    version: p.version,
    keyModes: p.keyModes ?? null,
    actions: (p.actions ?? []).map(a => ({
      id: a.id,
      params: (a.params ?? []).map(q => ({ id: q.id, type: q.type, default: q.default, min: q.min, max: q.max, step: q.step, options: (q.options ?? []).map(o => o.value) })),
    })),
  });

/** 画面に出る文字（どの言語でも、空であってはいけない） */
const labelsOf = p => [
  ['name', p.name],
  ['description', p.description],
  ...(p.actions ?? []).flatMap(a => [
    [`actions.${a.id}.label`, a.label],
    ...(a.params ?? []).flatMap(q => [[`actions.${a.id}.params.${q.id}.label`, q.label], ...(q.options ?? []).map(o => [`actions.${a.id}.params.${q.id}.options.${o.value}`, o.label])]),
  ]),
];

/**
 * 中身（sha256）が変わったのに、version が同じままのプラグインの id。
 * エディタが「更新」を出すのは、バージョンが上がったときだけ（同じバージョンで中身だけ違うと、どちらが新しいか分からない。
 * 置き場の写しの更新が遅れているときに、前の中身へ戻さないため）。上げ忘れると、足してある人に届かない
 */
export const sameVersionChanges = (before, after) => {
  const old = new Map((Array.isArray(before?.plugins) ? before.plugins : []).map(p => [p.id, p]));
  return after.plugins.filter(p => old.has(p.id) && old.get(p.id).sha256 !== p.sha256 && old.get(p.id).version === p.version).map(p => p.id);
};

export const buildCatalog = () => {
  const config = JSON.parse(readFileSync(`${ROOT}catalog.config.json`, 'utf8'));
  const problems = [];
  const plugins = [];
  const names = readdirSync(`${ROOT}plugins`)
    .filter(f => f.endsWith('.js'))
    .sort();
  for (const name of names) {
    const file = `${ROOT}plugins/${name}`;
    const id = name.slice(0, -3);
    const bytes = readFileSync(file);
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) problems.push(`${name}: 先頭に BOM があります（BOM なしの UTF-8 で保存してください）`);
    if (bytes.includes(0x0d)) problems.push(`${name}: 改行が CRLF です（LF で保存してください。GitHub に上がる中身と sha256 が合わなくなります）`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) problems.push(`${name}: ファイル名は、半角の小文字・数字・ハイフンだけにしてください`);
    const per = {};
    for (const lang of LANGS) {
      try {
        const { plugins: got } = loadPlugin(file, lang);
        if (got.length !== 1) problems.push(`${name}: registerPlugin は 1 回だけ呼んでください（${lang} で ${got.length} 回）`);
        else per[lang] = got[0];
      } catch (e) {
        problems.push(`${name}: ${lang} で読めません（${e.message}）`);
      }
    }
    if (LANGS.some(l => !per[l])) continue;
    const base = per.ja;
    if (base.id !== id) problems.push(`${name}: id（${base.id}）を、ファイル名（${id}）と同じにしてください`);
    if (!/^\d+\.\d+\.\d+$/.test(base.version ?? '')) problems.push(`${name}: version を 1.0.0 の形で書いてください`);
    for (const lang of LANGS) {
      if (shapeOf(per[lang]) !== shapeOf(base)) problems.push(`${name}: ${lang} の操作や入力欄が、ja と違います`);
      for (const [where, label] of labelsOf(per[lang])) {
        if (typeof label !== 'string' || label.trim() === '') problems.push(`${name}: ${lang} の ${where} が空です`);
      }
    }
    for (const lang of LANGS.filter(l => l !== 'ja')) {
      if (per[lang].description === base.description) problems.push(`${name}: ${lang} の説明が ja と同じです（訳が抜けていませんか）`);
    }
    plugins.push({
      id,
      file: `plugins/${name}`,
      version: base.version,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      name: Object.fromEntries(LANGS.map(l => [l, per[l].name])),
      description: Object.fromEntries(LANGS.map(l => [l, per[l].description])),
      ...(Array.isArray(base.keyModes) && base.keyModes.length > 0 ? { keyModes: base.keyModes } : {}),
    });
  }
  const catalog = { format: 1, home: config.home ?? '', request: config.request ?? '', plugins };
  return { catalog, text: `${JSON.stringify(catalog, null, 2)}\n`, problems };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { text, problems, catalog } = buildCatalog();
  for (const p of problems) console.error(`✕ ${p}`);
  if (problems.length > 0) process.exit(1);
  if (process.argv.includes('--check')) {
    let now = '';
    try {
      now = readFileSync(CATALOG, 'utf8');
    } catch {
      // 無ければ、違う扱い
    }
    if (now !== text) {
      console.error('✕ catalog.json が、plugins/ の中身と合っていません。npm run catalog で作り直してください');
      process.exit(1);
    }
    console.log(`✓ catalog.json は合っています（${catalog.plugins.length} 本）`);
  } else {
    let before = null;
    try {
      before = JSON.parse(readFileSync(CATALOG, 'utf8'));
    } catch {
      // 無い・読めないなら、比べない（はじめて作るとき）
    }
    const same = sameVersionChanges(before, catalog);
    if (same.length > 0 && !process.argv.includes('--same-version')) {
      for (const id of same) {
        console.error(`✕ ${id}: 中身が変わったのに、version が同じです（${catalog.plugins.find(p => p.id === id).version}）。version を上げてください`);
      }
      console.error('  エディタは、バージョンが上がったときだけ「更新」を出します。まだ公開していない直しなら: npm run catalog -- --same-version');
      process.exit(1);
    }
    writeFileSync(CATALOG, text);
    console.log(`catalog.json を書きました（${catalog.plugins.length} 本）`);
  }
}
