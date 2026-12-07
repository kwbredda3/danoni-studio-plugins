import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildCatalog, sameVersionChanges } from '../tools/build-catalog.mjs';
import { ROOT } from './harness.mjs';

test('プラグインのファイルに、決まりから外れたところが無い（3 つの言語で読める・id とファイル名が同じ・改行は LF）', () => {
  assert.deepEqual(buildCatalog().problems, []);
});

test('catalog.json が、plugins/ の中身と合っている（合わなければ npm run catalog）', () => {
  assert.equal(readFileSync(`${ROOT}catalog.json`, 'utf8'), buildCatalog().text);
});

test('一覧の 1 件には、エディタが使うものが全部ある', () => {
  const { catalog } = buildCatalog();
  assert.equal(catalog.format, 1);
  assert.ok(catalog.plugins.length >= 5);
  for (const p of catalog.plugins) {
    assert.match(p.file, /^plugins\/[a-z0-9-]+\.js$/);
    assert.match(p.sha256, /^[0-9a-f]{64}$/);
    for (const lang of ['ja', 'en', 'ko']) {
      assert.ok(p.name[lang], `${p.id} name.${lang}`);
      assert.ok(p.description[lang], `${p.id} description.${lang}`);
    }
  }
});

test('中身を変えたのに version が同じままのプラグインを見つける（エディタは、バージョンが上がったときだけ「更新」を出す）', () => {
  const row = (id, version, sha256) => ({ id, version, sha256 });
  const before = { plugins: [row('a', '1.0.0', 'x'), row('b', '1.0.0', 'x'), row('c', '1.0.0', 'x')] };
  const after = { plugins: [row('a', '1.0.0', 'y'), row('b', '1.0.1', 'y'), row('c', '1.0.0', 'x'), row('d', '1.0.0', 'z')] };
  // a は上げ忘れ。b は上げた。c は変わっていない。d は新しい
  assert.deepEqual(sameVersionChanges(before, after), ['a']);
  // 前の一覧が無い・読めないときは、比べない
  assert.deepEqual(sameVersionChanges(null, after), []);
  assert.deepEqual(sameVersionChanges({ plugins: 'x' }, after), []);
});
