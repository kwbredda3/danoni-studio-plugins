// 選曲パッケージの dos（package-dos）
//
// 曲ごとに「別の曲として追加」でまとめた作品を、選曲パッケージ用の dos.txt（externalDosInit の形）にして返す。
// 譜面は変えない。作るのは、保存するファイル 1 つだけ（返す files）。
//
// 作り:
// 1. 作品全体を書き出した dos（ctx.project.dos）を読み、曲・譜面・見出しに分ける
// 2. 出来上がりの dos に入るはずの見出し（名前 → 値）を、先に決める（expected）
//    - 譜面のデータと見出しは、名前も値も、作品を書き出したときのまま
//    - 変えるのは、選曲パッケージのための所だけ（曲名の欄・制作者・BPM・blankFrame の番号つき・customjs など）
// 3. これまでの選曲パッケージと同じ骨組みの JS を書く（曲の一覧 → 制作者 → 譜面のブロック → 結合）
// 4. その JS がすることを、ここでもなぞって（assemble）、2 と同じになるか確かめる。違えば、ファイルを作らない
//
// 選曲単品モード（URL に scoreId を付けて、1 曲だけを出す形）のタイトル:
// - 色は、その譜面の矢印色から作る（単品の作品と同じ。パッケージの titlegrd・titlearrowgrd は使わない）
// - 譜面ごとのヘッダーに single_titlesize のように書いた値は、単品モードのときだけ、single_ を外した名前で効く
//   （エディタは、titlegrd などを作品全体でしか持てないので、別の名前で持つ。同じ曲のどれかの譜面に書けば、その曲の全部の譜面に効く）
(() => {
  const T = {
    ja: {
      name: '選曲パッケージの dos',
      description:
        'インポートの「別の曲として」で曲を追加してまとめた作品から、選曲パッケージ用の dos.txt を作成します（danoni_custom_musicSelect.js 向け）。譜面は変更しません。作成したファイルを保存して使用します',
      run: 'dos.txt を作成',
      title: 'パッケージ名',
      titleHint: '選曲画面のタイトルになる名前です。空のときは、1 曲目の曲名の欄の名前を使用します',
      customjs: 'customjs',
      customjsHint: 'dos.txt に書く customjs です。空のときは、作品の customjs をそのまま書きます（作品にも無ければ danoni_custom_musicSelect.js）',
      order: '曲の順番',
      orderChart: '譜面の並び順',
      orderMusic: '作品の曲の順',
      orderHint: '選曲画面に並ぶ曲の順番です。「譜面の並び順」では、譜面のタブを並べ替えると曲の順番も変わります（その曲のはじめの譜面が出てくる順）',
      preview: '曲のプレビューを書く',
      previewHint: 'previewMusicUrl に ./preview/（音源の名前）.m3u8 を並べます。作品に previewMusicUrl があれば、そのまま書きます',
      needNewer: 'このエディタでは使用できません。エディタを更新してから、もう一度実行してください',
      noCharts: '譜面がありません（difData が読めません）',
      noTitle: '{0} 曲目の曲名が空です。曲名を入力してください',
      dupTitle: '同じ曲名の曲があります: {0}。パッケージは曲名で曲を区別するので、曲名を変更してください',
      badMusicNo: '{0} 譜面目の曲の番号が、曲の数（{1}）を超えています',
      mismatch: '作成した結果が作品と合わないため、ファイルを作成しませんでした（{0} 件。例: {1}）',
      done: 'dos.txt を作成しました（{0} 曲・{1} 譜面）。結果のファイルを保存してください',
      reportTitle: '選曲パッケージの dos',
      sumPackage: 'パッケージ名: {0}',
      sumCount: '{0} 曲・{1} 譜面・{2} 文字',
      sumCustomjs: 'customjs: {0}',
      warnPkgTitle: 'パッケージ名が入力されていません。1 曲目の曲名（{0}）をパッケージ名にしました',
      warnNoMaker: '制作者名の無い譜面が {0} つあります（例: {1}）。譜面名を「譜面名::制作者」にするか、作品の tuning を入力してください',
      warnTuningMaker: '制作者名の無い {0} 譜面は、作品の tuning の「{1}」を制作者にしました（例: {2}）',
      warnMakerUrl: 'URL の無い制作者: {0}',
      warnMakerUrlDiff: '制作者「{0}」の URL が譜面によって違います。最初の URL を使用しました',
      warnArtist: 'アーティスト名の無い曲: {0}',
      warnSameMusic: '音源がほかの曲と同じ曲: {0}。musicUrl が空の曲は、1 曲目の音源になります',
      sameMusicItem: '{0}（{1}）',
      warnBpm: 'BPM の無い曲: {0}',
      warnBpmTempo: 'BPM の欄が空なので、最初のテンポを BPM にした曲: {0}',
      warnUnused: '譜面の無い曲: {0}（曲の一覧には入ります）',
      warnLocaleTitle: '{0} は、そのまま書きました（パッケージ名は入りません）',
      noteDropped: 'エディタの復元用の情報（dne_ など {0} 件）は含めていません',
      noteOrder: '譜面のブロックの順番は変更しないでください（$ で並べたヘッダーが、この順番に合わせてあります）',
      noteSongOrder: '曲の順番は、譜面の並び順に合わせました（作品の曲の順とは違います）',
      noteSingle: '選曲単品モードだけで使用するヘッダー（single_◯◯）: {0} 曲',
      warnSingleRange: '譜面の番号が合わない single_ のヘッダーは、そのまま書きました: {0}',
      colNo: '番号',
      colSong: '曲名',
      colArtist: 'アーティスト',
      colBpm: 'BPM',
      colCharts: '譜面',
      colMakers: '制作者',
      fileHead1: 'このファイルは Danoni Studio のプラグイン「選曲パッケージの dos」で作成しました。',
      fileHead2: '作品を変更したら、プラグインで作成し直してください（手で変更した所は、作成し直すと元に戻ります）。',
      fileOrder: '譜面のブロックの順番は変更しないでください（$ で並べたヘッダーが、この順番に合わせてあります）。',
      fileFirst: '1 譜面目だけは、名前をそのまま書いています（番号を付け直しません）。',
    },
    en: {
      name: 'Song selection package dos',
      description:
        'Creates a dos.txt for a song selection package (for danoni_custom_musicSelect.js) from a project put together by adding songs with "As a different song" in Import. Charts are not changed. Save the created file and use it',
      run: 'Create dos.txt',
      title: 'Package name',
      titleHint: "The name used as the title of the song selection screen. If empty, the name in the first song's title field is used",
      customjs: 'customjs',
      customjsHint: "The customjs written to dos.txt. If empty, the project's customjs is written as is (danoni_custom_musicSelect.js if the project has none)",
      order: 'Song order',
      orderChart: 'Order of the charts',
      orderMusic: 'Order of the songs in the project',
      orderHint: 'The order of the songs on the song selection screen. With "Order of the charts", reordering the chart tabs also changes the song order (songs are listed in the order their first chart appears)',
      preview: 'Write song previews',
      previewHint: 'Lists ./preview/(audio file name).m3u8 in previewMusicUrl. If the project has previewMusicUrl, it is written as is',
      needNewer: 'This plugin cannot be used in this editor. Update the editor and run it again',
      noCharts: 'There are no charts (difData could not be read)',
      noTitle: 'Song {0} has no title. Enter a song title',
      dupTitle: 'Some songs have the same title: {0}. The package tells songs apart by title, so change the titles',
      badMusicNo: 'The song number of chart {0} exceeds the number of songs ({1})',
      mismatch: 'The created result did not match the project, so no file was created (mismatches: {0}; e.g. {1})',
      done: 'Created dos.txt (songs: {0}, charts: {1}). Save the file shown in the results',
      reportTitle: 'Song selection package dos',
      sumPackage: 'Package name: {0}',
      sumCount: 'Songs: {0}, charts: {1}, characters: {2}',
      sumCustomjs: 'customjs: {0}',
      warnPkgTitle: "No package name was entered. The first song's title ({0}) was used as the package name",
      warnNoMaker: 'Charts without a creator name: {0} (e.g. {1}). Set the chart name to "chart name::creator", or enter the project\'s tuning',
      warnTuningMaker: 'Charts without a creator name: {0}. "{1}" from the project\'s tuning was used as their creator (e.g. {2})',
      warnMakerUrl: 'Creators without a URL: {0}',
      warnMakerUrlDiff: 'The URL of creator "{0}" differs between charts. The first URL was used',
      warnArtist: 'Songs without an artist name: {0}',
      warnSameMusic: "Songs with the same audio as another song: {0}. A song with an empty musicUrl uses the first song's audio",
      sameMusicItem: '{0} ({1})',
      warnBpm: 'Songs without a BPM: {0}',
      warnBpmTempo: 'Songs with an empty BPM field (the first tempo was used as the BPM): {0}',
      warnUnused: 'Songs without charts: {0} (they are still included in the song list)',
      warnLocaleTitle: '{0} was written as is (the package name is not included in it)',
      noteDropped: 'Editor restore info (dne_ etc.) is not included (count: {0})',
      noteOrder: 'Do not change the order of the chart blocks (headers listed with $ follow this order)',
      noteSongOrder: 'The song order was matched to the order of the charts (it differs from the order of the songs in the project)',
      noteSingle: 'Headers used only in single-song mode (single_...): {0} song(s)',
      warnSingleRange: 'single_ headers whose number does not match any chart were written as is: {0}',
      colNo: 'No.',
      colSong: 'Song title',
      colArtist: 'Artist',
      colBpm: 'BPM',
      colCharts: 'Charts',
      colMakers: 'Creators',
      fileHead1: 'This file was created with the Danoni Studio plugin "Song selection package dos".',
      fileHead2: 'If you change the project, create this file again with the plugin (manual edits to this file are lost when it is created again).',
      fileOrder: 'Do not change the order of the chart blocks (headers listed with $ follow this order).',
      fileFirst: 'For the first chart only, header names are written as they are (no number is added).',
    },
    ko: {
      name: '선곡 패키지 dos',
      description:
        '가져오기에서 "다른 곡으로"를 선택해 곡을 추가하며 하나로 모은 작품에서 선곡 패키지용 dos.txt를 만듭니다(danoni_custom_musicSelect.js용). 채보는 변경하지 않습니다. 만든 파일을 저장해서 사용합니다',
      run: 'dos.txt 만들기',
      title: '패키지 이름',
      titleHint: '선곡 화면의 타이틀이 되는 이름입니다. 비어 있으면 1번째 곡의 곡명 칸에 있는 이름을 사용합니다',
      customjs: 'customjs',
      customjsHint: 'dos.txt에 적는 customjs입니다. 비어 있으면 작품의 customjs를 그대로 적습니다(작품에도 없으면 danoni_custom_musicSelect.js)',
      order: '곡 순서',
      orderChart: '채보 순서',
      orderMusic: '작품의 곡 순서',
      orderHint: '선곡 화면에 나열되는 곡의 순서입니다. "채보 순서"를 선택하면 채보 탭의 순서를 바꿀 때 곡의 순서도 바뀝니다(각 곡의 첫 번째 채보가 나오는 순서)',
      preview: '곡 미리 듣기 적기',
      previewHint: 'previewMusicUrl에 ./preview/(음원 이름).m3u8을 나열합니다. 작품에 previewMusicUrl이 있으면 그대로 적습니다',
      needNewer: '이 에디터에서는 사용할 수 없습니다. 에디터를 업데이트한 뒤 다시 실행해 주세요',
      noCharts: '채보가 없습니다(difData를 읽을 수 없습니다)',
      noTitle: '{0}번째 곡의 곡명이 비어 있습니다. 곡명을 입력해 주세요',
      dupTitle: '곡명이 같은 곡이 있습니다: {0}. 패키지는 곡명으로 곡을 구분하므로 곡명을 변경해 주세요',
      badMusicNo: '{0}번째 채보의 곡 번호가 곡 수({1})를 넘습니다',
      mismatch: '만든 결과가 작품과 맞지 않아 파일을 만들지 않았습니다({0}건. 예: {1})',
      done: 'dos.txt를 만들었습니다(곡 {0}개, 채보 {1}개). 결과에 있는 파일을 저장해 주세요',
      reportTitle: '선곡 패키지 dos',
      sumPackage: '패키지 이름: {0}',
      sumCount: '곡 {0}개, 채보 {1}개, {2}자',
      sumCustomjs: 'customjs: {0}',
      warnPkgTitle: '패키지 이름이 입력되지 않았습니다. 1번째 곡의 곡명({0})을 패키지 이름으로 사용했습니다',
      warnNoMaker: '제작자 이름이 없는 채보가 {0}개 있습니다(예: {1}). 채보 이름을 "채보명::제작자"로 하거나 작품의 tuning을 입력해 주세요',
      warnTuningMaker: '제작자 이름이 없는 채보 {0}개는 작품의 tuning에 있는 "{1}"을(를) 제작자로 사용했습니다(예: {2})',
      warnMakerUrl: 'URL이 없는 제작자: {0}',
      warnMakerUrlDiff: '제작자 "{0}"의 URL이 채보마다 다릅니다. 첫 번째 URL을 사용했습니다',
      warnArtist: '아티스트 이름이 없는 곡: {0}',
      warnSameMusic: '다른 곡과 음원이 같은 곡: {0}. musicUrl이 비어 있는 곡은 1번째 곡의 음원을 사용합니다',
      sameMusicItem: '{0}({1})',
      warnBpm: 'BPM이 없는 곡: {0}',
      warnBpmTempo: 'BPM 칸이 비어 있어 첫 번째 템포를 BPM으로 사용한 곡: {0}',
      warnUnused: '채보가 없는 곡: {0}(곡 목록에는 포함됩니다)',
      warnLocaleTitle: '{0}은(는) 그대로 적었습니다(패키지 이름은 들어가지 않습니다)',
      noteDropped: '에디터의 복원 정보(dne_ 등 {0}건)는 포함하지 않았습니다',
      noteOrder: '채보 블록의 순서는 변경하지 마세요($로 나열한 헤더가 이 순서에 맞춰져 있습니다)',
      noteSongOrder: '곡의 순서는 채보 순서에 맞췄습니다(작품의 곡 순서와 다릅니다)',
      noteSingle: '단일 곡 모드에서만 사용하는 헤더(single_◯◯): {0}곡',
      warnSingleRange: '채보 번호가 맞지 않는 single_ 헤더는 그대로 적었습니다: {0}',
      colNo: '번호',
      colSong: '곡명',
      colArtist: '아티스트',
      colBpm: 'BPM',
      colCharts: '채보',
      colMakers: '제작자',
      fileHead1: '이 파일은 Danoni Studio의 플러그인 "선곡 패키지 dos"로 만들었습니다.',
      fileHead2: '작품을 변경한 뒤에는 플러그인으로 다시 만들어 주세요(직접 수정한 부분은 다시 만들면 원래대로 돌아갑니다).',
      fileOrder: '채보 블록의 순서는 변경하지 마세요($로 나열한 헤더가 이 순서에 맞춰져 있습니다).',
      fileFirst: '1번째 채보만 이름을 그대로 적습니다(번호를 다시 붙이지 않습니다).',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;
  const fmt = (s, ...a) => s.replace(/\{(\d+)\}/g, (_, i) => String(a[Number(i)] ?? ''));

  // ---- 読む ----

  /** dos を「名前 → 値」に分ける（本体と同じく | で切り、はじめの = で分ける。同じ名前は、あとのものが勝つ） */
  const parseEntries = text => {
    const out = new Map();
    for (const seg of text.split('|')) {
      const pos = seg.indexOf('=');
      if (pos > 0) out.set(seg.slice(0, pos), seg.slice(pos + 1));
    }
    return out;
  };

  /** $ か改行で並べた値を分ける（空の行は捨てる。空の欄は残す） */
  const splitList = s =>
    s
      .split('\n')
      .filter(v => v.trim() !== '')
      .join('$')
      .split('$')
      .map(v => v.trim());

  /** 選曲パッケージが決める見出し（作品に書いてあっても、こちらで書き直す） */
  const STRUCT = new Set([
    'musicTitle',
    'musicUrl',
    'musicNo',
    'difData',
    'adjustment',
    'endFrame',
    'fadeFrame',
    'tuningUrl',
    'BPM',
    'musicSelect',
    'difSelectorUse',
    'msLocalStorageSplit',
    'makerView',
  ]);
  /** 選曲パッケージの js が、譜面ごとに番号つきで読む READY の見出し */
  const READY_KEYS = new Set(['readyColor', 'readyDelayFrame', 'readyAnimationFrame']);
  /** 入れない見出し（エディタが復元に使う情報。本体は読まない。曲ごとの番号なので、譜面の番号と紛れる） */
  const isDropKey = key => /^(dne_|es_|de_)/.test(key) || key === 'edit_info' || key === 'edit2_info' || key === 'chartEdit_info';
  /** 番号が無くても、譜面のものではないデータ */
  const isGlobalData = key => /^(back|mask)title[A-Za-z]*_data$/.test(key);
  /** カスタムキーの定義の見出し（あとにキーの名前が付く。keyCtrl20 など） */
  const KEYDEF_HEADS = new Set([
    'append', 'assist', 'blank', 'chara', 'color', 'div', 'divMax', 'flatMode', 'initManual', 'keyCtrl', 'keyGroup', 'keyGroupOrder', 'keyHelp',
    'keyName', 'keyPause', 'keyRetry', 'keyTitleBack', 'layerGroup', 'layerTrans', 'minWidth', 'movLock', 'pos', 'scale', 'scroll', 'shuffle',
    'stepRtn', 'transKey',
  ]);

  const round2 = v => String(Math.round(v * 100) / 100);
  /** 選曲単品モードのときだけ効かせる見出しの頭 */
  const SINGLE = 'single_';

  /**
   * 作品全体の dos を、選曲パッケージの形（model）と、出来上がりに入るはずの見出し（expected）にする。
   * opt: { title, customjs, preview }
   */
  const analyze = (text, opt) => {
    // テンプレートリテラルの中の改行は、JS が \n にそろえる。はじめにそろえておく
    const M = parseEntries(text.replace(/\r\n?/g, '\n'));
    const warnings = [];
    const cellsOf = key => (M.has(key) ? splitList(M.get(key)) : []);

    const difCells = cellsOf('difData').filter((c, i, all) => all.length > 1 || c !== '');
    const n = difCells.length;
    if (n === 0) return { error: t.noCharts };

    // ---- 曲 ----
    const titleCells = cellsOf('musicTitle');
    const urlCells = cellsOf('musicUrl');
    const noCells = cellsOf('musicNo');
    const musicNoOf = i => {
      const v = Number.parseInt(noCells[i] ?? '', 10);
      return Number.isFinite(v) && v >= 0 ? v : 0;
    };
    const musicCount = Math.max(titleCells.length, 1);
    for (let i = 0; i < n; i++) if (musicNoOf(i) >= musicCount) return { error: fmt(t.badMusicNo, i + 1, musicCount) };
    const tempoOf = m => {
      // エディタの復元の情報（曲ごと。dne_bpm は「小節,BPM,…」）から、はじめのテンポ
      const v = Number((M.get(`dne_bpm${m === 0 ? '' : m + 1}`) ?? '').split(',')[1]);
      return Number.isFinite(v) && v > 0 ? round2(v) : '';
    };
    const bpmFromTempo = [];
    const musics = Array.from({ length: musicCount }, (_, m) => {
      const f = (titleCells[m] ?? '').split(',').map(v => v.trim());
      const first = f[0] ?? '';
      const alt = f[3] ?? '';
      let bpm = f[4] ?? '';
      if (bpm === '----') bpm = '';
      // 1 曲目は、曲名の欄にパッケージ名・4 番目に本当の曲名、という書き方をする（本体も、4 番目があればそれを曲名にする）
      const title = m === 0 && alt !== '' ? alt : first;
      if (bpm === '' && tempoOf(m) !== '') {
        bpm = tempoOf(m);
        bpmFromTempo.push(title);
      }
      return { title, alt: m === 0 ? '' : alt, artist: f[1] ?? '', url: f[2] ?? '', file: urlCells[m] || urlCells[0] || '', time: '', bpm, charts: [] };
    });
    const first = (titleCells[0] ?? '').split(',').map(v => v.trim());
    // 入力欄の文字は、musicTitle の 1 つの欄に入る形にする（区切りの字は、本体の書き換えの書き方に。改行は空白に）
    let packageTitle = opt.title
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\|/g, '*pipe*')
      .replace(/\$/g, '*dollar*')
      .replace(/,/g, '*comma*')
      .trim();
    if (packageTitle === '') {
      packageTitle = first[0] ?? '';
      if ((first[3] ?? '') === '') warnings.push(fmt(t.warnPkgTitle, packageTitle));
    }
    for (let m = 0; m < musics.length; m++) if (musics[m].title === '') return { error: fmt(t.noTitle, m + 1) };
    const dup = musics.map(m => m.title).filter((v, i, all) => all.indexOf(v) !== i);
    if (dup.length > 0) return { error: fmt(t.dupTitle, [...new Set(dup)].join(' / ')) };

    // ---- 譜面 ----
    const tuning = (M.get('tuning') ?? '').split(',').map(v => v.trim());
    const tuningName = tuning[0] ?? '';
    const adjCells = cellsOf('adjustment');
    const endCells = cellsOf('endFrame');
    const fadeCells = cellsOf('fadeFrame');
    const blankCells = cellsOf('blankFrame');
    const urlListCells = cellsOf('tuningUrl');
    const noMaker = [];
    const byTuning = [];
    const charts = difCells.map((cell, i) => {
      const f = cell.split(',');
      const keyId = (f[0] ?? '').trim();
      const name = f[1] ?? '';
      const cut = name.indexOf('::');
      const label = cut < 0 ? name : name.slice(0, cut);
      let maker = cut < 0 ? '' : name.slice(cut + 2).trim();
      if (maker === '' && tuningName !== '') {
        maker = tuningName;
        byTuning.push(label);
      }
      if (maker === '') noMaker.push(label);
      const fields = [keyId, label, ...f.slice(2)];
      const musicNo = musicNoOf(i);
      const chart = {
        index: i,
        musicNo,
        label,
        maker,
        difData: fields.join(','),
        // 本体は、空の欄を 1 譜面目の値で読む
        adjustment: adjCells[i] || adjCells[0] || '0',
        endFrame: endCells[i] ?? '',
        fadeFrame: fadeCells[i] ?? '',
        blankFrame: blankCells[i] || blankCells[0] || '200',
        makerUrl: urlListCells[i] ?? '',
        bpm: null,
        setting: [],
        data: [],
        verbatim: [],
        single: [],
      };
      musics[musicNo].charts.push(chart);
      return chart;
    });
    if (byTuning.length > 0) warnings.push(fmt(t.warnTuningMaker, byTuning.length, tuningName, byTuning.slice(0, 3).join(' / ')));
    if (noMaker.length > 0) warnings.push(fmt(t.warnNoMaker, noMaker.length, noMaker.slice(0, 3).join(' / ')));

    // 曲の終わり（time）: その曲の譜面が同じ endFrame なら、曲の側に 1 つだけ書く（譜面には書かない）
    for (const music of musics) {
      const ends = [...new Set(music.charts.map(c => c.endFrame))];
      music.time = ends.length === 1 && ends[0] !== '' ? ends[0] : '';
    }

    // ---- 出来上がりに入るはずの見出し ----
    const expected = new Map();
    const globals = [];
    const keyIds = new Set((M.get('keyExtraList') ?? '').split(',').map(s => s.trim()).filter(s => s !== ''));
    for (const name of M.keys()) {
      for (const head of ['keyCtrl', 'chara']) {
        const rest = name.slice(head.length);
        if (name.startsWith(head) && /^[0-9A-Za-z]+$/.test(rest)) keyIds.add(rest);
      }
    }
    const isKeyDef = name => [...keyIds].some(id => name.endsWith(id) && KEYDEF_HEADS.has(name.slice(0, -id.length)));

    let dropped = 0;
    let hasPreview = false;
    const singleOut = [];
    const numbered = new Set();
    const pending = [];
    const keep = (list, key, value) => {
      list.push([key, value]);
      expected.set(key, value);
    };
    /** 譜面の番号として読める数字（頭に 0 の付かないもの）なら、その数。そうでなければ 0（本体も `left02_data` を 2 譜面目のものとは読まない） */
    const chartNo = digits => (/^[1-9]\d*$/.test(digits) ? Number(digits) : 0);
    /** i 番目（0 から）の譜面の所へ、番号つきの名前（level2 など）で書く */
    const putNumbered = (i, name, value) => {
      const key = `${name}${i + 1}`;
      if (i === 0) keep(charts[0].setting, key, value);
      else if (value.includes('=')) keep(charts[i].verbatim, key, value);
      else {
        charts[i].setting.push([name, value]);
        expected.set(key, value);
      }
    };
    for (const [key, value] of M) {
      if (STRUCT.has(key)) continue;
      if (isDropKey(key)) {
        dropped++;
        continue;
      }
      // customjs は、下でまとめて決める（入力欄 → 作品の customjs → 既定）
      if (key === 'customjs') continue;
      // 選曲単品モードの見出し（single_titlesize14 など。番号なしは 1 譜面目）。出来上がりの dos には、単品モードのときだけ足す
      if (key.startsWith(SINGLE)) {
        const sm = /^(.*?)(\d*)$/.exec(key.slice(SINGLE.length));
        const c = sm[2] === '' ? charts[0] : charts[chartNo(sm[2]) - 1];
        if (c && sm[1] !== '') c.single.push([sm[1], value]);
        else {
          keep(globals, key, value);
          singleOut.push(key);
        }
        continue;
      }
      if (key === 'previewMusicUrl') hasPreview = true;
      if (isKeyDef(key)) {
        keep(globals, key, value);
        continue;
      }
      // 譜面ごとの値を、選曲パッケージの js が番号つきで読むもの
      let m = /^(BPM|blankFrame|tuningUrl)(\d+)$/.exec(key);
      if (m) {
        const c = charts[chartNo(m[2]) - 1];
        // 譜面の番号でないもの（譜面の数を超えた番号など）は、そのまま残す
        if (!c) keep(globals, key, value);
        else if (m[1] === 'BPM') c.bpm = value;
        else if (m[1] === 'tuningUrl' && c.makerUrl === '') c.makerUrl = value.trim();
        continue;
      }
      if (key === 'level') {
        // 選曲パッケージの js は、1 譜面目も level1 で読む（エディタは、1 譜面目の譜面ごとの値を、番号なしで書き出す）
        // $ で譜面の数だけ並べてあれば、譜面ごとに配る。番号つきで書いてある譜面は、そちらが先
        const cells = value.split('$');
        const list = n > 1 && cells.length === n ? cells : [value];
        list.forEach((v, i) => {
          if (!M.has(`level${i + 1}`)) putNumbered(i, 'level', v);
        });
        continue;
      }
      // READY の表示は、選曲パッケージの js が番号つき（1 譜面目は readyColor1）でだけ読み、無い譜面は既定に戻す。
      // 番号なしは本体では作品全体の値なので、残したうえで、番号つきの無い譜面すべてに同じ値を書く
      if (READY_KEYS.has(key)) {
        for (let i = 0; i < n; i++) if (!M.has(`${key}${i + 1}`)) putNumbered(i, key, value);
      }
      // 譜面のデータ（left2_data など）
      m = /^([a-zA-Z]+?)(\d+)_(data|change)$/.exec(key);
      if (m) {
        const num = chartNo(m[2]);
        if (num >= 2 && num <= n) {
          charts[num - 1].data.push([`${m[1]}_${m[3]}`, value]);
          expected.set(key, value);
        } else if (num === 1) keep(charts[0].data, key, value);
        else keep(globals, key, value);
        continue;
      }
      // 番号のあとに字が続くデータ（言語ごとの歌詞など）は、番号を付け直さずに、その譜面の所へそのまま書く
      m = /^[a-zA-Z_]+?(\d+)[A-Za-z_]+_(data|change)$/.exec(key);
      if (m && chartNo(m[1]) >= 2 && chartNo(m[1]) <= n) {
        keep(charts[chartNo(m[1]) - 1].verbatim, key, value);
        continue;
      }
      if (/_(data|change)$/.test(key)) {
        keep(isGlobalData(key) ? globals : charts[0].data, key, value);
        continue;
      }
      // 番号つきの見出し（setColor2 など）
      m = /^(.*?[^0-9])(\d+)$/.exec(key);
      if (m) {
        const num = chartNo(m[2]);
        if (num >= 2 && num <= n) {
          numbered.add(m[1]);
          // 値に = があると、番号を付けるときに壊れるので、そのまま書く
          if (value.includes('=')) keep(charts[num - 1].verbatim, key, value);
          else {
            charts[num - 1].setting.push([m[1], value]);
            expected.set(key, value);
          }
        } else if (num === 1) keep(charts[0].setting, key, value);
        else keep(globals, key, value);
        continue;
      }
      pending.push([key, value]);
    }
    // 番号の無い見出し: ほかの譜面に番号つきがあるものは 1 譜面目の所へ、無いものは全体の所へ（どちらも名前はそのまま）
    for (const [key, value] of pending) keep(numbered.has(key) ? charts[0].setting : globals, key, value);
    if (singleOut.length > 0) warnings.push(fmt(t.warnSingleRange, singleOut.join(', ')));

    // ---- 制作者 ----
    const makers = new Map();
    for (const c of charts) {
      if (c.maker === '') continue;
      const url = c.makerUrl || (c.maker === tuningName ? (tuning[1] ?? '') : '');
      if (!makers.has(c.maker)) makers.set(c.maker, url);
      else if (url !== '' && makers.get(c.maker) === '') makers.set(c.maker, url);
      else if (url !== '' && makers.get(c.maker) !== url && c.makerUrl !== '') warnings.push(fmt(t.warnMakerUrlDiff, c.maker));
    }
    const noUrl = [...makers].filter(([, url]) => url === '').map(([name]) => name);
    if (noUrl.length > 0) warnings.push(fmt(t.warnMakerUrl, noUrl.join(' / ')));

    const namesOf = list => list.map(m => m.title).join(' / ');
    const noArtist = musics.filter(m => m.artist === '');
    if (noArtist.length > 0) warnings.push(fmt(t.warnArtist, namesOf(noArtist)));
    // 音源が前の曲と同じ曲（musicUrl の欄が空の曲は、本体が 1 曲目の音源を鳴らす。エディタの書き出しも 1 曲目の名前を入れる）
    const sameMusic = musics.filter((m, i) => m.file !== '' && musics.findIndex(x => x.file === m.file) < i);
    if (sameMusic.length > 0) warnings.push(fmt(t.warnSameMusic, sameMusic.map(m => fmt(t.sameMusicItem, m.title, m.file)).join(' / ')));
    if (bpmFromTempo.length > 0) warnings.push(fmt(t.warnBpmTempo, bpmFromTempo.join(' / ')));
    const noBpm = musics.filter(m => m.bpm === '');
    if (noBpm.length > 0) warnings.push(fmt(t.warnBpm, namesOf(noBpm)));
    const unused = musics.filter(m => m.charts.length === 0);
    if (unused.length > 0) warnings.push(fmt(t.warnUnused, namesOf(unused)));
    for (const key of M.keys()) if (/^musicTitle[A-Z][a-z]$/.test(key)) warnings.push(fmt(t.warnLocaleTitle, key));

    // ---- 曲の順番 ----
    // 「譜面の並び順」: その曲のはじめの譜面が出てくる順に、曲を並べ直す（譜面のタブを並べ替えると、曲の順番も変わる）。
    // 譜面の無い曲は、後ろへ（元の順）。譜面の並びは変えない
    let songsMoved = false;
    if (opt.order === 'chart') {
      const seen = [];
      for (const c of charts) if (!seen.includes(c.musicNo)) seen.push(c.musicNo);
      for (let m = 0; m < musics.length; m++) if (!seen.includes(m)) seen.push(m);
      songsMoved = seen.some((m, i) => m !== i);
      if (songsMoved) {
        const moved = seen.map(m => musics[m]);
        // 1 曲目の「4 番目の曲名」は、1 曲目でなくなれば曲名そのもの（上で title に入れてある）
        musics.splice(0, musics.length, ...moved);
        for (const c of charts) c.musicNo = seen.indexOf(c.musicNo);
        // 作品に書いてある previewMusicUrl（曲の数だけ並べたもの）も、同じ順に
        const pv = globals.find(([key]) => key === 'previewMusicUrl');
        if (pv) {
          const cells = pv[1].split('$');
          if (cells.length === seen.length) {
            pv[1] = seen.map(m => cells[m]).join('$');
            expected.set('previewMusicUrl', pv[1]);
          }
        }
      }
    }

    // ---- 選曲パッケージが決める見出し ----
    const preview = opt.preview && !hasPreview;
    const customjs = opt.customjs !== '' ? opt.customjs : (M.get('customjs') ?? '').replace(/[\r\n]/g, '').trim() || 'danoni_custom_musicSelect.js';
    expected.set(
      'musicTitle',
      musics.map((m, i) => [i === 0 ? packageTitle : m.title, m.artist, m.url, i === 0 ? m.title : m.alt, m.bpm].join(',')).join('$'),
    );
    expected.set('musicUrl', musics.map(m => m.file).join('$'));
    if (preview) expected.set('previewMusicUrl', musics.map(m => `./preview/${m.file.split('.')[0]}.m3u8`).join('$'));
    expected.set('musicNo', charts.map(c => c.musicNo).join('$'));
    expected.set(
      'difData',
      charts
        .map(c => {
          const f = c.difData.split(',');
          if (c.maker !== '') f[1] += `::${c.maker}`;
          return f.join(',');
        })
        .join('$'),
    );
    expected.set('adjustment', charts.map(c => c.adjustment).join('$'));
    expected.set('endFrame', charts.map(c => c.endFrame).join('$'));
    expected.set('fadeFrame', charts.map(c => c.fadeFrame).join('$'));
    expected.set('tuningUrl', charts.map(c => makers.get(c.maker) ?? '').join('$'));
    charts.forEach((c, i) => {
      const bpm = c.bpm ?? musics[c.musicNo].bpm;
      expected.set(`BPM${i + 1}`, bpm);
      expected.set(`blankFrame${i + 1}`, c.blankFrame);
      // 2 譜面目からは、値に = があると、番号を付けるときに壊れるので、出来上がりの名前でそのまま書く
      if (i > 0 && bpm.includes('=')) {
        c.bpmVerbatim = true;
        c.verbatim.push([`BPM${i + 1}`, bpm]);
      }
      if (i > 0 && c.blankFrame.includes('=')) {
        c.blankVerbatim = true;
        c.verbatim.push([`blankFrame${i + 1}`, c.blankFrame]);
      }
    });
    // ---- 選曲単品モードのタイトル ----
    // 番号なしで書いてある見出し（作品全体・1 譜面目）の名前。大文字と小文字だけ違う名前があると、本体は titleSize を titlesize より先に読む
    const plainNames = [...globals, ...charts[0].setting].map(([key]) => key);
    const sameNames = name => [name, ...plainNames.filter(k => k !== name && k.toLowerCase() === name.toLowerCase())];
    const plainOf = name => [...charts[0].setting, ...globals].find(([key]) => key === name)?.[1] ?? '';
    charts.forEach((c, i) => {
      const rows = new Map();
      // 色は、その譜面の矢印色から（本体が、単品の作品でタイトルの色を決めるのと同じ。1 番目と 3 番目）
      const own = i === 0 ? '' : (c.setting.find(([key]) => key === 'setColor')?.[1] ?? '');
      const colors = (own || plainOf('setColor') || plainOf('setColor1'))
        .split(',')
        .map(v => v.trim().replaceAll('0x', '#').split(':')[0]);
      const ok = v => /^#?[0-9A-Za-z]+$/.test(v ?? '');
      if (ok(colors[0])) {
        for (const name of sameNames('titlegrd')) rows.set(name, `${colors[0]}:${ok(colors[2]) ? colors[2] : colors[0]}`);
        for (const name of sameNames('titlearrowgrd')) rows.set(name, colors[0]);
      }
      // その譜面に書いてある値。無い名前は、同じ曲のほかの譜面（前から）のもの
      const mates = [c, ...charts.filter(x => x !== c && x.musicNo === c.musicNo)];
      const seen = new Set();
      for (const mate of mates) {
        const here = new Set();
        for (const [name, value] of mate.single) {
          const low = name.toLowerCase();
          if (seen.has(low)) continue;
          here.add(low);
          // 大文字と小文字だけ違う名前（上の色の行・作品全体の titleSize など）にも、同じ値を書く
          for (const same of new Set([...sameNames(name), ...[...rows.keys()].filter(k => k.toLowerCase() === low)])) {
            rows.delete(same);
            rows.set(same, value);
          }
        }
        for (const low of here) seen.add(low);
      }
      c.singleRows = [...rows];
    });
    const singleSongs = new Set(charts.filter(c => c.single.length > 0).map(c => c.musicNo)).size;

    const tail = [
      ['musicSelect', 'true'],
      ['difSelectorUse', 'false'],
      ['msLocalStorageSplit', 'true'],
      ['customjs', customjs],
      ['makerView', 'true'],
    ];
    for (const [key, value] of tail) expected.set(key, value);

    return { model: { packageTitle, musics, makers, charts, tail, globals, preview, customjs, songsMoved, singleSongs }, expected, warnings, dropped };
  };

  // ---- 書く ----

  /** テンプレートリテラルの中身として書く（` と ${ と \ を逃がす） */
  const tpl = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  const lit = s => `\`${tpl(s)}\``;
  const SFX = "${ cnt ? cnt+1 : '' }";
  const BAR = `//${'='.repeat(140)}`;
  const RULE = `//${'-'.repeat(140)}`;
  const row = ([key, value]) => `\t|${key}=${value}|`;

  /** 譜面のブロックに書く行（1 譜面目は、出来上がりの名前をそのまま書く） */
  const settingRows = (c, first) => [
    ...(c.bpmVerbatim ? [] : [[first ? 'BPM1' : 'BPM', null]]),
    ...(c.blankVerbatim ? [] : [[first ? 'blankFrame1' : 'blankFrame', c.blankFrame]]),
    ...c.setting,
  ];

  /** dos.txt（externalDosInit の JS）を書く */
  const emit = model => {
    const L = [];
    L.push('function externalDosInit() {', '');
    L.push(BAR, `// ${t.fileHead1}`, `// ${t.fileHead2}`, `// ${t.fileOrder}`, RULE);
    L.push('let cnt        = 0;  // 譜面カウント(譜面番号)');
    L.push('let dos_data   = []; // 楽曲情報およびdifDataなどを取り纏める構造体');
    L.push('let new_data   = {}; // 各譜面の情報。纏めたらdos_dataに追加していく');
    L.push('let maker_data = {}; // 製作者情報');
    L.push('dos            = ``; // 譜面データ作成用の文字列', '');
    L.push(`dos_data.packageTitle = ${lit(model.packageTitle)};`);
    L.push('dos_data.musicTitle   = [');
    for (const m of model.musics) {
      L.push('\t{');
      L.push(`\t\ttitle  : ${lit(m.title)},`);
      if (m.alt !== '') L.push(`\t\talt    : ${lit(m.alt)},`);
      L.push(`\t\tartist : ${lit(m.artist)},`);
      L.push(`\t\turl    : ${lit(m.url)},`);
      L.push(`\t\tfile   : ${lit(m.file)},`);
      L.push(`\t\ttime   : ${lit(m.time)},`);
      L.push(`\t\tBPM    : ${lit(m.bpm)},`);
      L.push('\t},');
    }
    L.push('];', '');
    for (const [name, url] of model.makers) L.push(`maker_data[${lit(name)}] = { url : ${lit(url)} };`);

    model.charts.forEach((c, i) => {
      const first = i === 0;
      L.push('', BAR);
      if (first) L.push(`// ${t.fileFirst}`);
      L.push(`new_data.title      = ${lit(model.musics[c.musicNo].title)};`);
      L.push(`new_data.maker      = ${lit(c.maker)};`);
      L.push(`new_data.difData    = ${lit(c.difData)};`);
      L.push(`new_data.adjustment = ${lit(c.adjustment)};`);
      if (c.endFrame !== model.musics[c.musicNo].time) L.push(`new_data.endFrame   = ${lit(c.endFrame)};`);
      if (c.fadeFrame !== '') L.push(`new_data.fadeFrame  = ${lit(c.fadeFrame)};`);
      L.push('', 'new_data.setting = `');
      for (const [key, value] of settingRows(c, first)) {
        if (value === null && c.bpm === null) L.push(`\t|${key}=\${dos_data.musicTitle.find( obj => obj.title === new_data.title).BPM}|`);
        else L.push(tpl(row([key, value ?? c.bpm])));
      }
      L.push(`\`.replace(/\\=/g, \`${SFX}=\`);`);
      L.push('', 'new_data.dos = `');
      for (const e of c.data) L.push(tpl(row(e)));
      L.push(`\`.replace(/\\|([a-zA-Z]+)_(data|change)/g, \`|$1${SFX}_$2\`);`);
      if (c.verbatim.length > 0) {
        L.push('new_data.dos += `');
        for (const e of c.verbatim) L.push(tpl(row(e)));
        L.push('`;');
      }
      if (c.singleRows.length > 0) L.push('', `new_data.single = ${lit(`|${c.singleRows.map(([key, value]) => `${key}=${value}`).join('|')}|`)};`);
      L.push('', 'dosDataSetting();');
    });

    L.push('', BAR);
    L.push('// 楽曲一覧作成（1 曲目はパッケージ名を先頭に置き、本当の曲名を 4 番目に足す。5 番目は BPM）');
    L.push('dos += function() {');
    L.push('\tlet str = ``;');
    L.push('\tdos_data.musicTitle.forEach( (el, i) => {');
    L.push('\t\tstr += `${(i ? "$" : "")}`;');
    L.push('\t\tstr += `${(i ? el.title : dos_data.packageTitle)},`;');
    L.push('\t\tstr += `${el.artist},`;');
    L.push('\t\tstr += `${el.url},`;');
    L.push('\t\tstr += `${(i ? (el.alt ? el.alt : "") : el.title)},`;');
    L.push('\t\tstr += `${el.BPM}`;');
    L.push('\t});');
    L.push('\treturn `\t|musicTitle=${str}|\n`;');
    L.push('}();', '');
    L.push('// 楽曲ファイルアドレス一覧作成');
    L.push('dos += function() {');
    L.push('\tlet str = ``;');
    L.push('\tdos_data.musicTitle.forEach( (el, i) => { str += `${(i ? "$" : "")}${el.file}`; });');
    L.push('\treturn `\t|musicUrl=${str}|\n`;');
    L.push('}();');
    if (model.preview) {
      L.push('', '// 楽曲プレビューファイルアドレス一覧作成（./preview/◯.m3u8）');
      L.push('dos += function() {');
      L.push('\tlet str = ``;');
      L.push('\tdos_data.musicTitle.forEach( (el, i) => { str += `${(i ? "$" : "")}./preview/${el.file.split(`.`)[0]}.m3u8`; });');
      L.push('\treturn `\t|previewMusicUrl=${str}|\n`;');
      L.push('}();');
    }
    L.push('', '// 各譜面の情報(譜面難易度、楽曲番号など)を結合');
    L.push('[', '\t`musicNo`,', '\t`difData`,', '\t`adjustment`,', '\t`endFrame`,', '\t`fadeFrame`,', '\t`tuningUrl`,', '].forEach(key => {');
    L.push('\tlet str = ``;');
    L.push('\tdos_data.forEach( (el, i) => { str += `${(i ? "$" : "")}${el[key]}`; });');
    L.push('\tdos += `\t|${key}=${str}|\n`;');
    L.push('});', '');
    L.push('// 各譜面のノーツデータと設定');
    L.push('dos_data.forEach((el, i) => { dos += `\n\t//-----------------------${el.dos}${el.setting}`; });');
    L.push('', BAR, '// 作品全体のヘッダー', 'dos += `', '\t//-----------------------');
    for (const e of [...model.tail, ...model.globals]) L.push(tpl(row(e)));
    L.push('`;');
    L.push('', BAR);
    L.push('// 選曲単品モード（URL に scoreId があるとき）は、その譜面のタイトルの設定を足す（同じ名前は、あとに書いたものが使われる）');
    L.push('// new_data.single に書いた値（色は、その譜面の矢印色。ほかは、譜面ごとのヘッダーの single_◯◯）');
    L.push('if (typeof document !== `undefined`) {');
    L.push('\tconst query = new URL(document.location).searchParams.get(`scoreId`);');
    L.push('\tif (query !== null) {');
    L.push('\t\tconst picked = dos_data[parseInt(query, 10) || 0];');
    L.push('\t\tif (picked && picked.single) dos += `\t${picked.single}\n`;');
    L.push('\t}');
    L.push('}');

    L.push('', BAR);
    L.push('function dosDataSetting () {');
    L.push('\t// 楽曲番号');
    L.push('\tnew_data.musicNo    = dos_data.musicTitle.findIndex( el => el.title === new_data.title);', '');
    L.push('\t// key数、譜面名、製作者URL');
    L.push('\tnew_data.difData    = new_data.difData.split(`,`);');
    L.push('\tif (new_data.maker) new_data.difData[1]+= `::${new_data.maker}`;');
    L.push('\tnew_data.difData    = new_data.difData.join(`,`);');
    L.push('\tnew_data.tuningUrl  = (Object.prototype.hasOwnProperty.call(maker_data, new_data.maker) ? maker_data[new_data.maker].url : ``);', '');
    L.push('\t// 終了フレーム');
    L.push('\tnew_data.endFrame   = (new_data.endFrame   ? new_data.endFrame   : dos_data.musicTitle[new_data.musicNo].time);');
    L.push('\tnew_data.fadeFrame  = (new_data.fadeFrame  ? new_data.fadeFrame  : "");');
    L.push('\tnew_data.adjustment = (new_data.adjustment ? new_data.adjustment : 0);', '');
    L.push('\tdos_data.push(new_data); cnt++; new_data = {};');
    L.push('}', '', BAR, 'g_externalDos = dos;', '}', '');
    return L.join('\n');
  };

  /** emit の JS がすることを、ここでなぞる（出来上がりの dos の文字を返す） */
  const assemble = model => {
    const done = model.charts.map((c, i) => {
      const first = i === 0;
      const sfx = first ? '' : String(i + 1);
      const music = model.musics[c.musicNo];
      const setting = `\n${settingRows(c, first)
        .map(([key, value]) => row([key, value ?? c.bpm ?? music.bpm]))
        .join('\n')}\n`.replace(/\=/g, `${sfx}=`);
      let dos = `\n${c.data.map(row).join('\n')}\n`.replace(/\|([a-zA-Z]+)_(data|change)/g, `|$1${sfx}_$2`);
      if (c.verbatim.length > 0) dos += `\n${c.verbatim.map(row).join('\n')}\n`;
      const f = c.difData.split(',');
      if (c.maker) f[1] += `::${c.maker}`;
      return {
        musicNo: model.musics.findIndex(m => m.title === music.title),
        difData: f.join(','),
        adjustment: c.adjustment ? c.adjustment : 0,
        endFrame: c.endFrame !== music.time && c.endFrame ? c.endFrame : music.time,
        fadeFrame: c.fadeFrame ? c.fadeFrame : '',
        tuningUrl: model.makers.has(c.maker) ? model.makers.get(c.maker) : '',
        dos,
        setting,
      };
    });
    let out = '';
    out += `\t|musicTitle=${model.musics
      .map((m, i) => `${i ? m.title : model.packageTitle},${m.artist},${m.url},${i ? m.alt : m.title},${m.bpm}`)
      .join('$')}|\n`;
    out += `\t|musicUrl=${model.musics.map(m => m.file).join('$')}|\n`;
    if (model.preview) out += `\t|previewMusicUrl=${model.musics.map(m => `./preview/${m.file.split('.')[0]}.m3u8`).join('$')}|\n`;
    for (const key of ['musicNo', 'difData', 'adjustment', 'endFrame', 'fadeFrame', 'tuningUrl']) out += `\t|${key}=${done.map(el => el[key]).join('$')}|\n`;
    for (const el of done) out += `\n\t//-----------------------${el.dos}${el.setting}`;
    out += `\n\t//-----------------------\n${[...model.tail, ...model.globals].map(row).join('\n')}\n`;
    return out;
  };

  /** 選曲単品モード（scoreId = i）で足される文字 */
  const assembleSingle = (model, i) => {
    const rows = model.charts[i]?.singleRows ?? [];
    return rows.length > 0 ? `\t|${rows.map(([key, value]) => `${key}=${value}`).join('|')}|\n` : '';
  };

  /** 出来上がりの dos が、入るはずの見出しと同じか。違う名前を返す */
  const diffKeys = (flat, expected) => {
    const got = parseEntries(flat);
    const bad = [];
    for (const [key, value] of expected) if (got.get(key) !== value) bad.push(key);
    for (const key of got.keys()) if (!expected.has(key)) bad.push(key);
    return bad;
  };

  danoniEditor.registerPlugin({
    id: 'package-dos',
    name: t.name,
    version: '1.2.0',
    description: t.description,
    actions: [
      {
        id: 'build',
        label: t.run,
        params: [
          { id: 'title', label: t.title, type: 'text', default: '', description: t.titleHint },
          { id: 'customjs', label: t.customjs, type: 'text', default: '', description: t.customjsHint },
          {
            id: 'order',
            label: t.order,
            type: 'select',
            default: 'chart',
            options: [
              { value: 'chart', label: t.orderChart },
              { value: 'music', label: t.orderMusic },
            ],
            description: t.orderHint,
          },
          { id: 'preview', label: t.preview, type: 'checkbox', default: true, description: t.previewHint },
        ],
        run(ctx) {
          const dos = ctx.project && typeof ctx.project.dos === 'string' ? ctx.project.dos : null;
          if (dos === null) return { message: t.needNewer };
          const opt = {
            title: String(ctx.params.title ?? ''),
            // | と改行は、見出しの区切りになるので入れない
            customjs: String(ctx.params.customjs ?? '').replace(/[|\r\n]/g, '').trim(),
            preview: ctx.params.preview !== false,
            // 選べる前のエディタ・知らない値は、譜面の並び順
            order: ctx.params.order === 'music' ? 'music' : 'chart',
          };
          const a = analyze(dos, opt);
          if (a.error) return { message: a.error };
          const { model, expected, warnings } = a;
          const bad = diffKeys(assemble(model), expected);
          if (bad.length > 0) return { message: fmt(t.mismatch, bad.length, bad.slice(0, 5).join(', ')) };
          // 単品モードで足す値に | があると、見出しが切れる（エディタは | の入った値を書き出さないが、確かめておく）
          const cut = model.charts.findIndex((c, i) => parseEntries(assembleSingle(model, i)).size !== c.singleRows.length);
          if (cut >= 0) return { message: fmt(t.mismatch, 1, `single_ (${cut + 1})`) };
          const text = emit(model);
          const makersOf = m => [...new Set(m.charts.map(c => c.maker).filter(v => v !== ''))].join(' / ');
          return {
            files: [{ name: 'dos.txt', text }],
            message: fmt(t.done, model.musics.length, model.charts.length),
            report: {
              title: t.reportTitle,
              summary: [
                fmt(t.sumPackage, model.packageTitle),
                fmt(t.sumCount, model.musics.length, model.charts.length, text.length),
                fmt(t.sumCustomjs, model.customjs),
                ...(model.songsMoved ? [t.noteSongOrder] : []),
                ...(model.singleSongs > 0 ? [fmt(t.noteSingle, model.singleSongs)] : []),
                ...warnings,
                ...(a.dropped > 0 ? [fmt(t.noteDropped, a.dropped)] : []),
                t.noteOrder,
              ],
              table: {
                columns: [t.colNo, t.colSong, t.colArtist, t.colBpm, t.colCharts, t.colMakers],
                rows: model.musics.map((m, i) => [i + 1, m.title, m.artist, m.bpm, m.charts.length, makersOf(m)]),
              },
            },
          };
        },
      },
    ],
  });
})();
