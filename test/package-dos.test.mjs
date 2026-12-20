import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { LANGS, filesError, loadPlugin, makeCtx, pluginFile, runPlugin } from './harness.mjs';

const PD = pluginFile('package-dos');

/** dos を「名前 → 値」にする（本体と同じ切り方） */
const entries = text => {
  const m = new Map();
  for (const seg of text.split('|')) {
    const p = seg.indexOf('=');
    if (p > 0) m.set(seg.slice(0, p), seg.slice(p + 1));
  }
  return m;
};

/** できた dos.txt（externalDosInit の JS）を動かして、出来上がりの dos を取り出す */
const runJs = text => {
  const scope = { g_externalDos: '' };
  vm.runInNewContext(`${text}\nexternalDosInit();`, scope);
  return scope.g_externalDos;
};

const build = async (dos, params = {}, lang = 'ja') => {
  const r = await runPlugin(PD, makeCtx({ project: { dos }, params, lang }));
  const text = r.files?.[0]?.text;
  return { r, text, got: text === undefined ? null : entries(runJs(text)) };
};

/** 作品に書いてあった見出しが、名前も値もそのまま入っているか（except は、選曲パッケージが書き直すもの） */
const assertKept = (dos, got, except = []) => {
  for (const [key, value] of entries(dos)) {
    if (except.includes(key) || /^dne_/.test(key)) continue;
    assert.equal(got.get(key), value, key);
  }
};

const REWRITTEN = ['musicTitle', 'musicUrl', 'musicNo', 'difData', 'adjustment', 'endFrame', 'fadeFrame', 'makerView', 'level'];

// 2 曲 3 譜面（1 曲目の曲名の欄にパッケージ名・4 番目に本当の曲名）
const BASE = [
  '|musicTitle=Pkg,Artist A,https://a.example/,Song A,150$Song B,Artist B,https://b.example/|',
  '|musicUrl=a.mp3$b.mp3|',
  '|musicNo=0$1$1|',
  '|difData=7,Easy,3$7,Normal::Bob,3.5,70,2,7,25$7,Hard,4|',
  '|blankFrame=200$150$150|',
  '|startFrame=0|',
  '|endFrame=$9000$9000|',
  '|adjustment=0$-5$|',
  '|fadeFrame=$$8800|',
  '|tuning=Alice,https://alice.example/|',
  '|makerView=false|hashTag=#tag|',
  '|setColor=#111111,#222222|',
  '|setColor2=#333333,#444444|',
  '|setColor3=#555555,#666666|',
  '|customGauge=Normal::V|customGauge2=Hard::V|customGauge3=Hard::V|',
  '|gaugeNormal=70,2,7,25$70,2,8,25$70,2,9,25|',
  '|level=3|level2=5|level3=8|',
  '|left_data=200,300|frzLeft_data=400,500|',
  '|left2_data=210,310|speed2_data=300,2|',
  '|left3_data=220,320|word3_data=220,0,Hello\n300,0,World|',
  '|dne_schemaVersion=1|dne_bpm=0,150|dne_bpm2=0,180.004|',
].join('\n');

test('選曲パッケージの dos: 作品全体のデータが無いエディタでは、一言だけ返す（ファイルは作らない）', async () => {
  const r = await runPlugin(PD, makeCtx({}));
  assert.equal(r.files, undefined);
  assert.equal(r.message, 'このエディタでは使用できません。エディタを更新してから、もう一度実行してください');
});

test('選曲パッケージの dos: dos.txt を 1 つ返す。動かすと、選曲パッケージの見出しが入った dos になる', async () => {
  const { r, text, got } = await build(BASE);
  assert.deepEqual(r.files.map(f => f.name), ['dos.txt']);
  // エディタの、ファイルの決まり（名前・拡張子・数・大きさ）に合っている
  assert.equal(filesError(r.files), null);
  assert.equal(r.notes, undefined);
  assert.match(text, /^function externalDosInit\(\) \{/);
  assert.equal(r.message, 'dos.txt を作成しました（2 曲・3 譜面）。結果のファイルを保存してください');
  // 曲: 1 曲目はパッケージ名・4 番目に本当の曲名・5 番目に BPM（無い曲は、はじめのテンポ）
  assert.equal(got.get('musicTitle'), 'Pkg,Artist A,https://a.example/,Song A,150$Song B,Artist B,https://b.example/,,180');
  assert.equal(got.get('musicUrl'), 'a.mp3$b.mp3');
  assert.equal(got.get('previewMusicUrl'), './preview/a.m3u8$./preview/b.m3u8');
  assert.equal(got.get('musicNo'), '0$1$1');
  // 制作者: 書いていない譜面は、作品の tuning
  assert.equal(got.get('difData'), '7,Easy::Alice,3$7,Normal::Bob,3.5,70,2,7,25$7,Hard::Alice,4');
  assert.equal(got.get('tuningUrl'), 'https://alice.example/$$https://alice.example/');
  // 空の adjustment は、本体と同じく 1 譜面目の値
  assert.equal(got.get('adjustment'), '0$-5$0');
  assert.equal(got.get('endFrame'), '$9000$9000');
  assert.equal(got.get('fadeFrame'), '$$8800');
  // 選曲パッケージの js が番号つきで読むもの（1 譜面目も 1 を付ける）
  assert.deepEqual([1, 2, 3].map(i => got.get(`BPM${i}`)), ['150', '180', '180']);
  assert.deepEqual([1, 2, 3].map(i => got.get(`blankFrame${i}`)), ['200', '150', '150']);
  assert.deepEqual([1, 2, 3].map(i => got.get(`level${i}`)), ['3', '5', '8']);
  assert.equal(got.has('level'), false);
  assert.equal(got.has('BPM'), false);
  // 全体の見出し
  assert.equal(got.get('musicSelect'), 'true');
  assert.equal(got.get('difSelectorUse'), 'false');
  assert.equal(got.get('msLocalStorageSplit'), 'true');
  assert.equal(got.get('customjs'), 'danoni_custom_musicSelect.js');
  assert.equal(got.get('makerView'), 'true');
  // 譜面のデータ・色・ゲージ・blankFrame の並びなどは、名前も値もそのまま
  assertKept(BASE, got, REWRITTEN);
  // エディタの復元の情報は入れない
  assert.equal([...got.keys()].some(k => /^dne_/.test(k)), false);
  // 作っていない名前が紛れていない
  const made = ['previewMusicUrl', 'tuningUrl', 'musicSelect', 'difSelectorUse', 'msLocalStorageSplit', 'customjs', 'level1'];
  for (const key of got.keys()) {
    assert.ok(entries(BASE).has(key) || made.includes(key) || /^(BPM|blankFrame)\d+$/.test(key), `思っていない名前: ${key}`);
  }
});

test('選曲パッケージの dos: 曲の一覧と制作者の表は、これまでの選曲パッケージと同じ形で書く', async () => {
  const { text, r } = await build(BASE);
  assert.match(text, /dos_data\.packageTitle = `Pkg`;/);
  assert.match(text, /\t\ttitle  : `Song A`,\n\t\tartist : `Artist A`,\n\t\turl    : `https:\/\/a\.example\/`,\n\t\tfile   : `a\.mp3`,\n\t\ttime   : ``,\n\t\tBPM    : `150`,/);
  // 曲の譜面が同じ endFrame なら、曲の time に 1 つだけ書く（譜面には書かない）
  assert.match(text, /\t\ttitle  : `Song B`,[^}]*\t\ttime   : `9000`,/);
  assert.equal(text.includes('new_data.endFrame   = `'), false);
  assert.match(text, /maker_data\[`Alice`\] = \{ url : `https:\/\/alice\.example\/` \};\nmaker_data\[`Bob`\] = \{ url : `` \};/);
  assert.match(text, /new_data\.title      = `Song B`;\nnew_data\.maker      = `Bob`;\nnew_data\.difData    = `7,Normal,3\.5,70,2,7,25`;\nnew_data\.adjustment = `-5`;/);
  // 2 譜面目からは、番号なしで書いて、動かすときに番号が付く
  assert.match(text, /\t\|setColor=#333333,#444444\|/);
  assert.match(text, /\t\|left_data=210,310\|/);
  assert.equal(text.includes('left2_data'), false);
  // 一覧
  assert.equal(r.report.title, '選曲パッケージの dos');
  assert.deepEqual(r.report.table.rows, [
    [1, 'Song A', 'Artist A', '150', 1, 'Alice'],
    [2, 'Song B', 'Artist B', '180', 2, 'Bob / Alice'],
  ]);
  assert.ok(r.report.summary.includes('パッケージ名: Pkg'));
  assert.ok(r.report.summary.includes('制作者名の無い 2 譜面は、作品の tuning の「Alice」を制作者にしました（例: Easy / Hard）'));
  assert.ok(r.report.summary.includes('URL の無い制作者: Bob'));
  assert.ok(r.report.summary.includes('BPM の欄が空なので、最初のテンポを BPM にした曲: Song B'));
  assert.ok(r.report.summary.includes('エディタの復元用の情報（dne_ など 3 件）は含めていません'));
});

test('選曲パッケージの dos: 番号を付け直すと壊れる値（=・`・${・\\）や、譜面のものでない番号つきの見出しも、そのまま入る', async () => {
  const dos = [
    '|musicTitle=A,Art,https://a.example/?x=1&y=2$B,Art2,|',
    '|musicUrl=a.mp3$b.mp3|musicNo=0$1|',
    '|difData=7,One::M1,3$2,Two::M2,3|',
    // 値に = ・ ` ・ ${ ・ \ が入っている
    '|commentVal=a=b`c${d}\\e\\n|',
    '|setColor2=#fff=1|',
    '|titleX2=`${cnt}`\\|',
    '|word_data=100,0,x=y`|',
    '|word2_data=100,0,p=q${1+1}\\n`|',
    // 番号のあとに字が続くデータ・譜面の数を超えた番号（ダミー）・数字のキー名のカスタムキー定義
    '|word2Ja_data=100,0,こんにちは=やあ|',
    '|left1001_data=5,6|dummyId=$1001|',
    '|keyExtraList=2|chara2=a,b|keyCtrl2=A,B|color2=0,1|stepRtn2=0,90|',
    '|left_data=1,2|a_data=3|',
    '|a2_data=4|b2_data=5|',
  ].join('\n');
  const { got, text } = await build(dos, { title: 'P' });
  assertKept(dos, got, ['musicTitle', 'musicUrl', 'musicNo', 'difData']);
  assert.equal(got.get('musicTitle'), 'P,Art,https://a.example/?x=1&y=2,A,$B,Art2,,,');
  // 番号を付け直さない行は、その譜面のブロックに、出来上がりの名前で書いてある
  assert.match(text, /new_data\.dos \+= `\n(\t\|[^\n]*\n)*\t\|word2Ja_data=/);
  // カスタムキーの定義は、2 譜面目の見出しとして扱わない（全体の所に、そのまま）
  assert.match(text, /\t\|chara2=a,b\|/);
});

test('選曲パッケージの dos: 同じ曲名の曲があるときは、ファイルを作らずに知らせる', async () => {
  const dos = '|musicTitle=Same,A,$Same,B,|musicUrl=a.mp3$b.mp3|musicNo=0$1|difData=7,One,3$7,Two,3|left_data=1|left2_data=2|';
  const { r } = await build(dos, { title: 'P' });
  assert.equal(r.files, undefined);
  assert.equal(r.message, '同じ曲名の曲があります: Same。パッケージは曲名で曲を区別するので、曲名を変更してください');
});

test('選曲パッケージの dos: 譜面が無い・曲名が無い・曲の番号が曲の数を超えるときも、ファイルを作らずに知らせる', async () => {
  assert.equal((await build('|musicTitle=A,B,|')).r.message, '譜面がありません（difData が読めません）');
  assert.equal((await build('|musicTitle=A,B,$,C,|musicNo=0$1|difData=7,One,3$7,Two,3|')).r.message, '2 曲目の曲名が空です。曲名を入力してください');
  const over = await build('|musicTitle=A,B,|musicNo=0$3|difData=7,One,3$7,Two,3|');
  assert.equal(over.r.files, undefined);
  assert.equal(over.r.message, '2 譜面目の曲の番号が、曲の数（1）を超えています');
});

test('選曲パッケージの dos: customjs は入力欄の値を書く。空（はじめの値）なら作品の customjs、作品にも無ければ danoni_custom_musicSelect.js', async () => {
  const dos = '|musicTitle=A,B,|musicUrl=a.mp3|difData=7,One::M,3|customjs=mine.js,other.js|left_data=1|';
  const mine = await build(dos);
  assert.equal(mine.got.get('customjs'), 'mine.js,other.js');
  assert.ok(mine.r.report.summary.includes('customjs: mine.js,other.js'));
  assert.equal((await build(dos, { customjs: 'a.js,b.js' })).got.get('customjs'), 'a.js,b.js');
  assert.equal((await build(dos, { customjs: '' })).got.get('customjs'), 'mine.js,other.js');
  const none = await build(dos.replace('|customjs=mine.js,other.js', ''));
  assert.equal(none.got.get('customjs'), 'danoni_custom_musicSelect.js');
  assert.ok(none.r.report.summary.includes('customjs: danoni_custom_musicSelect.js'));
  assert.equal((await build(dos.replace('mine.js,other.js', ' '))).got.get('customjs'), 'danoni_custom_musicSelect.js');
  // 見出しの区切りになる字は、入力欄から入れない
  const cut = await build(dos, { customjs: 'a.js|evil=1\n' });
  assert.equal(cut.got.get('customjs'), 'a.jsevil=1');
  assert.equal(cut.got.has('evil'), false);
});

test('選曲パッケージの dos: 曲の順番は、譜面の並び順（その曲のはじめの譜面が出てくる順）。「作品の曲の順」にもできる', async () => {
  // 作品の曲は A・B・C。譜面のタブは C・A・A・B の順（C の譜面を先頭へ動かした）。D は譜面の無い曲
  const dos =
    '|musicTitle=Pkg,ArtA,urlA,A,100$B,ArtB,urlB,,200$C,ArtC,urlC,,300$D,ArtD,urlD,,400|musicUrl=a.js$b.js$c.js$d.js|musicNo=2$0$0$1|' +
    '|difData=7,C1::Mc,3$7,A1::Ma,3$7,A2::Ma,3$7,B1::Mb,3|endFrame=30$10$10$20|level=3$1$1$2|left_data=3|left2_data=1|left3_data=11|left4_data=2|';
  const { r, got, text } = await build(dos);
  assert.ok(r.files, r.message);
  // 曲は C・A・B・D の順。1 曲目の欄は「パッケージ名,…,曲名」の形
  assert.equal(got.get('musicTitle'), 'Pkg,ArtC,urlC,C,300$A,ArtA,urlA,,100$B,ArtB,urlB,,200$D,ArtD,urlD,,400');
  assert.equal(got.get('musicUrl'), 'c.js$a.js$b.js$d.js');
  assert.equal(got.get('previewMusicUrl'), './preview/c.m3u8$./preview/a.m3u8$./preview/b.m3u8$./preview/d.m3u8');
  assert.equal(got.get('musicNo'), '0$1$1$2');
  // 譜面は動かさない（譜面ごとの値は、作品のまま）
  assert.equal(got.get('difData'), '7,C1::Mc,3$7,A1::Ma,3$7,A2::Ma,3$7,B1::Mb,3');
  assert.equal(got.get('left_data'), '3');
  assert.equal(got.get('left2_data'), '1');
  assert.equal(got.get('left4_data'), '2');
  assert.deepEqual([1, 2, 3, 4].map(n => got.get(`level${n}`)), ['3', '1', '1', '2']);
  assert.deepEqual([1, 2, 3, 4].map(n => got.get(`BPM${n}`)), ['300', '100', '100', '200']);
  assert.equal(got.get('endFrame'), '30$10$10$20');
  assert.match(text, /title  : `C`,[\s\S]*time   : `30`,[\s\S]*title  : `A`,[\s\S]*time   : `10`,/);
  assert.deepEqual(r.report.table.rows.map(row => row[1]), ['C', 'A', 'B', 'D']);
  assert.ok(r.report.summary.some(line => line.includes('譜面の並び順に合わせました')));

  // 「作品の曲の順」: 曲は作品のまま
  const kept = await build(dos, { order: 'music' });
  assert.equal(kept.got.get('musicTitle'), 'Pkg,ArtA,urlA,A,100$B,ArtB,urlB,,200$C,ArtC,urlC,,300$D,ArtD,urlD,,400');
  assert.equal(kept.got.get('musicNo'), '2$0$0$1');
  assert.ok(!kept.r.report.summary.some(line => line.includes('譜面の並び順に合わせました')));

  // 作品に previewMusicUrl があれば、曲と同じ順に並べ直す
  const pv = await build(dos.replace('|left_data=3|', '|previewMusicUrl=pa$pb$pc$pd|left_data=3|'));
  assert.equal(pv.got.get('previewMusicUrl'), 'pc$pa$pb$pd');

  // 譜面の並びが曲の順のままなら、何も変わらない（知らせも出ない）
  const plain = '|musicTitle=A,x,$B,y,|musicUrl=a.js$b.js|musicNo=0$1|difData=7,A1::M,3$7,B1::M,3|left_data=1|left2_data=2|';
  const same = await build(plain);
  assert.equal(same.text, (await build(plain, { order: 'music' })).text);
  assert.ok(!same.r.report.summary.some(line => line.includes('譜面の並び順に合わせました')));
});

test('選曲パッケージの dos: プレビューは、切れば書かない。作品に previewMusicUrl があれば、そのまま', async () => {
  const dos = '|musicTitle=A,B,|musicUrl=dir/a.b.mp3|difData=7,One::M,3|left_data=1|';
  assert.equal((await build(dos)).got.get('previewMusicUrl'), './preview/dir/a.m3u8');
  assert.equal((await build(dos, { preview: false })).got.has('previewMusicUrl'), false);
  const own = await build(`${dos}previewMusicUrl=p/x.m3u8|`);
  assert.equal(own.got.get('previewMusicUrl'), 'p/x.m3u8');
  assert.equal(own.text.includes('楽曲プレビューファイルアドレス一覧作成'), false);
});

test('選曲パッケージの dos: パッケージ名は入力欄が先。空で、4 番目の曲名も無ければ、1 曲目の曲名を使って知らせる', async () => {
  const dos = '|musicTitle=Song,Art,|musicUrl=a.mp3|difData=7,One::M,3|left_data=1|';
  const named = await build(dos, { title: ' My Package ' });
  assert.equal(named.got.get('musicTitle'), 'My Package,Art,,Song,');
  const plain = await build(dos);
  assert.equal(plain.got.get('musicTitle'), 'Song,Art,,Song,');
  assert.ok(plain.r.report.summary.includes('パッケージ名が入力されていません。1 曲目の曲名（Song）をパッケージ名にしました'));
  assert.ok(plain.r.report.summary.includes('BPM の無い曲: Song'));
  // 欄の区切りになる字（, $ |）は、本体の書き換えの書き方にする。改行は空白にする
  const marks = await build(dos, { title: 'A, B $1 | C\nD' });
  assert.equal(marks.got.get('musicTitle'), 'A*comma* B *dollar*1 *pipe* C D,Art,,Song,');
  assert.equal(marks.got.get('difData'), '7,One::M,3');
  // 入力欄に入れると、作品の 1 曲目の欄の名前より先
  const both = await build('|musicTitle=Old Pkg,Art,,Song,120|musicUrl=a.mp3|difData=7,One::M,3|left_data=1|', { title: 'New Pkg' });
  assert.equal(both.got.get('musicTitle'), 'New Pkg,Art,,Song,120');
});

test('選曲パッケージの dos: 同じ曲の中で endFrame が違うときは、譜面ごとに書く（空の欄は空のまま）', async () => {
  const dos = '|musicTitle=A,B,|musicUrl=a.mp3|musicNo=0$0$0|difData=7,One::M,3$7,Two::M,3$7,Three::M,3|endFrame=5000$$6000|left_data=1|left2_data=2|left3_data=3|';
  const { got, text } = await build(dos);
  assert.equal(got.get('endFrame'), '5000$$6000');
  assert.match(text, /\t\ttime   : ``,/);
  assert.equal(text.split('new_data.endFrame   = `').length - 1, 2);
});

test('選曲パッケージの dos: 制作者名も tuning も無い譜面は、制作者を付けずに知らせる', async () => {
  const dos = '|musicTitle=A,B,|musicUrl=a.mp3|musicNo=0$0|difData=7,One,3$7,Two::Carol,3|left_data=1|left2_data=2|';
  const { got, r } = await build(dos);
  assert.equal(got.get('difData'), '7,One,3$7,Two::Carol,3');
  assert.equal(got.get('tuningUrl'), '$');
  assert.ok(r.report.summary.includes('制作者名の無い譜面が 1 つあります（例: One）。譜面名を「譜面名::制作者」にするか、作品の tuning を入力してください'));
});

test('選曲パッケージの dos: 音源がほかの曲と同じ曲は知らせる（musicUrl の欄が空の曲は、1 曲目の音源になる）', async () => {
  // 2 曲目の musicUrl が空（本体は 1 曲目の音源を鳴らす）
  const empty = await build(BASE.replace('|musicUrl=a.mp3$b.mp3|', '|musicUrl=a.mp3$|'));
  assert.equal(empty.got.get('musicUrl'), 'a.mp3$a.mp3');
  assert.ok(empty.r.report.summary.includes('音源がほかの曲と同じ曲: Song B（a.mp3）。musicUrl が空の曲は、1 曲目の音源になります'), empty.r.report.summary.join('\n'));
  // エディタの書き出しのように、1 曲目の名前が入っているときも同じ
  const filled = await build(BASE.replace('|musicUrl=a.mp3$b.mp3|', '|musicUrl=a.mp3$a.mp3|'));
  assert.ok(filled.r.report.summary.some(l => l.startsWith('音源がほかの曲と同じ曲: Song B（a.mp3）')));
  // 曲ごとに違えば、知らせない
  const { r } = await build(BASE);
  assert.ok(!r.report.summary.some(l => l.includes('音源がほかの曲と同じ')));
  const en = await build(BASE.replace('|musicUrl=a.mp3$b.mp3|', '|musicUrl=a.mp3$|'), {}, 'en');
  assert.ok(en.r.report.summary.includes("Songs with the same audio as another song: Song B (a.mp3). A song with an empty musicUrl uses the first song's audio"), en.r.report.summary.join('\n'));
});

test('選曲パッケージの dos: 制作者の URL は、作品の tuningUrl（並び・番号つき）からも読む。BPM の番号つきは、その譜面の値にする', async () => {
  const dos =
    '|musicTitle=A,B,,,100|musicUrl=a.mp3|musicNo=0$0$0|difData=7,One::M1,3$7,Two::M2,3$7,Three::M1,3|tuningUrl=https://m1.example/$|tuningUrl2=https://m2.example/|BPM2=100-200|left_data=1|left2_data=2|left3_data=3|';
  const { got } = await build(dos);
  assert.equal(got.get('tuningUrl'), 'https://m1.example/$https://m2.example/$https://m1.example/');
  assert.deepEqual([1, 2, 3].map(i => got.get(`BPM${i}`)), ['100', '100-200', '100']);
  assert.equal(got.has('tuningUrl2'), false);
});

test('選曲パッケージの dos: level を $ で並べた作品は、譜面ごとに配る。READY のヘッダーは、番号つきの無い譜面すべてに作品全体の値を書く', async () => {
  const dos =
    '|musicTitle=A,B,|musicUrl=a.mp3|musicNo=0$0$0|difData=7,One::M,3$7,Two::M,3$7,Three::M,3|level=2$9$a=b|readyColor=#ff0000|readyColor2=#00ff00|readyDelayFrame=30|left_data=1|left2_data=2|left3_data=3|';
  const { got } = await build(dos);
  // 値に = があっても、番号の付け直しで壊れない
  assert.deepEqual([got.get('level1'), got.get('level2'), got.get('level3'), got.has('level')], ['2', '9', 'a=b', false]);
  // 選曲パッケージの js は、番号つきが無い譜面の READY を既定に戻すので、作品全体の値を配る（譜面ごとの値がある譜面は、そのまま）
  assert.deepEqual(['', 1, 2, 3].map(k => got.get(`readyColor${k}`)), ['#ff0000', '#ff0000', '#00ff00', '#ff0000']);
  assert.deepEqual(['', 1, 2, 3].map(k => got.get(`readyDelayFrame${k}`)), ['30', '30', '30', '30']);
  assert.equal(got.has('readyAnimationFrame1'), false);
  // 番号つきで書いてある譜面は、そちらが先（書いてある順番によらない）
  const explicit = await build(dos.replace('|level=2$9$a=b|', '|level1=7|level=2$9$a=b|level3=|'));
  assert.deepEqual([1, 2, 3].map(k => explicit.got.get(`level${k}`)), ['7', '9', '']);
});

test('選曲パッケージの dos: 改行が CRLF の作品でも、同じ結果になる', async () => {
  const lf = await build(BASE);
  const crlf = await build(BASE.replace(/\n/g, '\r\n'));
  assert.equal(crlf.text, lf.text);
  assert.equal(crlf.got.get('word3_data'), '220,0,Hello\n300,0,World');
});

test('選曲パッケージの dos: 1 曲 1 譜面の作品でも作れる', async () => {
  const dos = '|musicTitle=Solo,Art,https://x.example/|musicUrl=solo.mp3|difData=5,Only::Me,2.5|setColor=#fff|left_data=10,20|speed_data=|';
  const { got } = await build(dos, { title: 'One Song Package' });
  assert.equal(got.get('musicTitle'), 'One Song Package,Art,https://x.example/,Solo,');
  assert.equal(got.get('difData'), '5,Only::Me,2.5');
  assert.equal(got.get('musicNo'), '0');
  assertKept(dos, got, ['musicTitle', 'difData']);
});

test('試験の土台: ファイルの決まり（エディタと同じ）。.js・長い名前・同じ名前・5 個・大きすぎる中身は断る', () => {
  const f = (name, text = 'x') => ({ name, text });
  assert.equal(filesError(undefined), null);
  assert.equal(filesError(null), null);
  assert.equal(filesError([f('dos.txt'), f('a.json'), f('B_1-2.csv')]), null);
  for (const bad of ['dos.js', 'dos.TXT', '.txt', '_a.txt', 'a b.txt', 'a/b.txt', 'あ.txt', 'dos', `${'a'.repeat(61)}.txt`]) assert.notEqual(filesError([f(bad)]), null, bad);
  assert.equal(filesError([f(`${'a'.repeat(60)}.txt`)]), null);
  assert.notEqual(filesError([f('a.txt'), f('A.txt')]), null);
  assert.notEqual(filesError([f('a.txt'), f('b.txt'), f('c.txt'), f('d.txt'), f('e.txt')]), null);
  assert.notEqual(filesError([f('a.txt', 'x'.repeat(10_000_001))]), null);
  assert.notEqual(filesError([{ name: 'a.txt', text: 1 }]), null);
  assert.notEqual(filesError({ name: 'a.txt', text: '' }), null);
});

test('選曲パッケージの dos: 英語・韓国語でも読み込めて、同じ dos になる（ファイルの頭の説明だけが違う）', async () => {
  const ja = await build(BASE);
  for (const lang of LANGS) {
    const { plugins } = loadPlugin(PD, lang);
    assert.equal(plugins.length, 1);
    assert.equal(plugins[0].id, 'package-dos');
    assert.ok(plugins[0].name.length > 0 && plugins[0].name.length <= 120);
    assert.ok(plugins[0].description.length > 0 && plugins[0].description.length <= 600);
    for (const p of plugins[0].actions[0].params) assert.ok(p.label.length > 0 && p.description.length <= 600);
    const other = await build(BASE, {}, lang);
    assert.deepEqual([...other.got], [...ja.got]);
    assert.equal(other.r.files[0].name, 'dos.txt');
    assert.ok(other.r.message.length <= 600);
    for (const line of other.r.report.summary) assert.ok(line.length <= 600);
  }
  assert.equal((await build(BASE, {}, 'en')).r.message, 'Created dos.txt (songs: 2, charts: 3). Save the file shown in the results');
});

test('選曲パッケージの dos: 乱数で作った作品（記号まじりの値・番号つきの名前）でも、動かした結果が作品と合う', async () => {
  let seed = 20261220;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  // 見出しの区切り（|）のほかは、何でも入る
  const NASTY = ['=', '`', '$', '{', '}', '${', '\\', '\\n', '\n', ',', '::', ' ', '\t', '*/', '//', '<', '"', "'", '0', '1', '2', 'a', 'あ', '\r\n', '$1', '$&', '\\`', '\\${', '=1=', '_data', 'cnt'];
  const value = () => Array.from({ length: int(0, 8) }, () => pick(NASTY)).join('');
  const HEADS = ['setColor', 'frzColor', 'customGauge', 'commentVal', 'level', 'readyColor', 'readyDelayFrame', 'scoreType', 'x', 'ab9c', 'gaugeNormal', 'keyCtrl', 'chara', 'color', 'BPM', 'blankFrame', 'tuningUrl', 'hashTag', 'word', 'back'];
  const DATA = ['left', 'frzLeft', 'speed', 'word', 'back', 'mask', 'color', 'backtitle', 'masktitle', 'wordJa', 'keych', 'ncolor'];
  // 選曲パッケージが作り直す見出し（ここでは値を見ない）
  const REMADE = /^(musicTitle|musicUrl|musicNo|difData|adjustment|endFrame|fadeFrame|tuningUrl|makerView|level|customjs|BPM|level1|(BPM|blankFrame|tuningUrl)\d+|dne_.*)$/;
  let made = 0;
  for (let round = 0; round < 150; round++) {
    const songs = int(1, 4);
    const n = int(songs, songs + 4);
    const titles = Array.from({ length: songs }, (_, i) => `S${i}${pick(['', '`', '\\', '=', '::', '"', "'", '</script>', ' あ'])}`);
    const parts = [
      `musicTitle=${titles.map((title, i) => [title, `Art${i}`, rnd() < 0.5 ? 'https://x.example/?a=1' : '', ...(rnd() < 0.3 ? [`Alt${i}`, rnd() < 0.5 ? '120' : ''] : [])].join(',')).join('$')}`,
      `musicUrl=${titles.map((_, i) => `m${i}.mp3`).join('$')}`,
      `musicNo=${Array.from({ length: n }, (_, i) => Math.min(i, songs - 1)).join('$')}`,
      `difData=${Array.from({ length: n }, (_, i) => `${pick(['7', '11W', '2'])},D${i}${rnd() < 0.5 ? `::M${int(1, 3)}` : ''},${int(1, 9)}`).join('$')}`,
    ];
    if (rnd() < 0.5) parts.push('tuning=Tun,https://t.example/');
    if (rnd() < 0.5) parts.push(`blankFrame=${Array.from({ length: n }, () => pick(['200', '150', '0', ''])).join('$')}`);
    if (rnd() < 0.5) parts.push(`endFrame=${Array.from({ length: n }, () => pick(['9000', '', '8000'])).join('$')}`);
    if (rnd() < 0.3) parts.push(`keyExtraList=${pick(['2', '11W', '2,9A'])}`);
    for (let k = int(3, 25); k > 0; k--) {
      const num = pick(['', '', '1', '2', '3', String(n), String(n + 1), '1001', '02']);
      if (rnd() < 0.5) parts.push(`${pick(HEADS)}${num}=${value()}`);
      else parts.push(`${pick(DATA)}${num}${pick(['', '', '', 'Ja'])}_${pick(['data', 'data', 'change'])}=${value()}`);
    }
    if (rnd() < 0.3) parts.push(`dne_bpm=0,${int(60, 240)}.${int(0, 9999)}`);
    const dos = `|${parts.join(pick(['|', '|\n|', '|\r\n|']))}|`;
    const params = { title: rnd() < 0.5 ? 'Pk`g${1}\\' : '', customjs: rnd() < 0.5 ? '' : 'a.js', preview: rnd() < 0.5 };
    const { r, got } = await build(dos, params);
    assert.ok(r.files, `${round}: ${r.message}\n${JSON.stringify(dos)}`);
    assert.equal(filesError(r.files), null, `${round}`);
    made++;
    for (const [key, v] of entries(dos.replace(/\r\n/g, '\n'))) {
      if (!REMADE.test(key)) assert.equal(got.get(key), v, `${round}: ${key}\n${JSON.stringify(dos)}`);
    }
    assert.equal(got.get('difData').split('$').length, n);
    assert.equal(got.get('musicTitle').split('$').length, songs);
  }
  assert.equal(made, 150);
});

// ---- 選曲単品モード（URL に scoreId）のタイトル ----

/** ページの URL を決めて、できた dos.txt を動かす */
const runJsAt = (text, search) => {
  const scope = { g_externalDos: '', document: { location: `https://example.test/pkg/index.html${search}` }, URL };
  vm.runInNewContext(`${text}\nexternalDosInit();`, scope);
  return entries(scope.g_externalDos);
};

test('選曲パッケージの dos: 単品モードでは、タイトルの色がその譜面の矢印色になる（パッケージの色は、選曲画面だけ）', async () => {
  const dos = `${BASE}\n|titlegrd=#aaaaaa,#bbbbbb|titlearrowgrd=#cccccc|setColor3=0x555555,0x666666,0x777777:0x888888|`;
  const { r, text, got } = await build(dos);
  assert.equal(filesError(r.files), null);
  // scoreId が無ければ、パッケージの色のまま（document の無い所で動かしても落ちない）
  assert.equal(got.get('titlegrd'), '#aaaaaa,#bbbbbb');
  assert.equal(got.get('titlearrowgrd'), '#cccccc');
  assert.deepEqual([...runJsAt(text, '')], [...got]);
  assert.deepEqual([...runJsAt(text, '?other=1')], [...got]);
  // 1 譜面目・2 譜面目は色が 2 つ（3 番目が無いので 1 番目だけ）。3 譜面目は 0x → # にして、グラデーションの 1 つ目
  const at = id => runJsAt(text, `?scoreId=${id}`);
  assert.equal(at(0).get('titlegrd'), '#111111:#111111');
  assert.equal(at(0).get('titlearrowgrd'), '#111111');
  assert.equal(at(1).get('titlegrd'), '#333333:#333333');
  assert.equal(at(2).get('titlegrd'), '#555555:#777777');
  assert.equal(at(2).get('titlearrowgrd'), '#555555');
  // 本体と同じく、数字でない scoreId は 0。譜面の数を超えた番号では、何も足さない
  assert.equal(at('abc').get('titlegrd'), '#111111:#111111');
  assert.equal(at(99).get('titlegrd'), '#aaaaaa,#bbbbbb');
  // ほかの見出しは、単品モードでも同じ
  for (const [key, value] of got) if (!/^title/.test(key)) assert.equal(at(1).get(key), value, key);
});

test('選曲パッケージの dos: single_ のヘッダーは、単品モードのときだけ、single_ を外した名前で入る', async () => {
  const dos = [
    BASE,
    '|titlegrd=#aaaaaa|titleSize=50|',
    // 2 譜面目（2 曲目）に書く。3 譜面目は同じ曲
    '|single_titlesize2=40|single_titlegrd2=180deg,#ff0000,#ffffff$#00ff00|single_titlefont2=Century Gothic|',
    '|single_titlesize3=44|',
  ].join('\n');
  const { r, text, got } = await build(dos);
  assert.equal(filesError(r.files), null);
  // ふだんの dos には入らない
  for (const key of got.keys()) assert.ok(!key.startsWith('single_'), key);
  assert.equal(got.get('titleSize'), '50');
  assert.equal(got.get('titlesize'), undefined);
  assert.ok(r.report.summary.includes('選曲単品モードだけで使用するヘッダー（single_◯◯）: 1 曲'));
  const at = id => runJsAt(text, `?scoreId=${id}`);
  // 2 譜面目: 書いた値。大文字と小文字だけ違う名前（titleSize）が作品にあれば、そちらにも同じ値（本体は titleSize を先に読む）
  assert.equal(at(1).get('titlesize'), '40');
  assert.equal(at(1).get('titleSize'), '40');
  assert.equal(at(1).get('titlegrd'), '180deg,#ff0000,#ffffff$#00ff00');
  assert.equal(at(1).get('titlefont'), 'Century Gothic');
  assert.equal(at(1).get('titlearrowgrd'), '#333333');
  assert.equal(at(1).get('titleArrowgrd'), undefined);
  // 3 譜面目: 自分の値が先。無い名前は、同じ曲の 2 譜面目のもの。矢印の色は自分の矢印色
  assert.equal(at(2).get('titlesize'), '44');
  assert.equal(at(2).get('titleSize'), '44');
  assert.equal(at(2).get('titlegrd'), '180deg,#ff0000,#ffffff$#00ff00');
  assert.equal(at(2).get('titlefont'), 'Century Gothic');
  assert.equal(at(2).get('titlearrowgrd'), '#555555');
  // 1 譜面目（別の曲）には効かない
  assert.equal(at(0).get('titleSize'), '50');
  assert.equal(at(0).get('titlefont'), undefined);
  assert.equal(at(0).get('titlegrd'), '#111111:#111111');
});

test('選曲パッケージの dos: 番号なしの single_ は 1 譜面目。譜面の番号が合わないものは、そのまま書いて知らせる', async () => {
  const { r, text, got } = await build(`${BASE}\n|single_titlesize=30|single_titlesize9=20|single_customTitleUse1=true|`);
  assert.equal(filesError(r.files), null);
  assert.equal(got.get('single_titlesize9'), '20');
  assert.equal(got.get('single_titlesize'), undefined);
  assert.ok(r.report.summary.includes('譜面の番号が合わない single_ のヘッダーは、そのまま書きました: single_titlesize9'));
  const at0 = runJsAt(text, '?scoreId=0');
  assert.equal(at0.get('titlesize'), '30');
  assert.equal(at0.get('customTitleUse'), 'true');
  assert.equal(runJsAt(text, '?scoreId=1').get('titlesize'), undefined);
});

test('選曲パッケージの dos: 大文字と小文字だけ違う名前が作品にあっても、単品モードの値が使われる', async () => {
  // 作品全体は titleArrowgrd（エディタのヘッダーの欄の名前）、単品モードは小文字で書いた場合。本体は titleArrowgrd を先に読む
  const { text } = await build(`${BASE}\n|titleArrowgrd=#cccccc|single_titlearrowgrd2=#ffffff30|single_titleSize2=40|`);
  const at1 = runJsAt(text, '?scoreId=1');
  assert.equal(at1.get('titleArrowgrd'), '#ffffff30');
  assert.equal(at1.get('titlearrowgrd'), '#ffffff30');
  assert.equal(at1.get('titleSize'), '40');
  // 書いていない譜面は、矢印色（こちらも両方の名前に）
  const at0 = runJsAt(text, '?scoreId=0');
  assert.equal(at0.get('titleArrowgrd'), '#111111');
  assert.equal(at0.get('titlearrowgrd'), '#111111');
});
