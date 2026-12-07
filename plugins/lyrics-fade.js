// Danoni Studio のプラグイン: 歌詞のフェード
// 歌詞に、フェードイン・フェードアウトをまとめて付けます（外すこともできます）。
// エディタは、歌詞ごとに「フェードイン・フェードアウトの長さ」を持っていて、書き出すときに [fadein]・[fadeout] の行にします。
// このプラグインは、その長さを入れるだけです（歌詞の文字・位置は変えません）。
(() => {
  const T = {
    ja: {
      name: '歌詞のフェード',
      description: '歌詞に、フェードイン・フェードアウトをまとめて付けます',
      add: 'フェードを付ける',
      remove: 'フェードを外す',
      fadeIn: 'フェードインの長さ（フレーム。0 なら、いまのまま）',
      fadeOut: 'フェードアウトの長さ（フレーム。0 なら、いまのまま）',
      scope: '対象',
      all: '全部の歌詞',
      selection: '選んでいるノートの範囲にある歌詞',
      after: 'カーソルから後ろの歌詞',
      keep: 'もうフェードが付いている歌詞は変えない',
      fit: '次の歌詞までが短いときは、収まる長さに縮める',
      old: 'このエディタでは使えません。エディタを読み込み直して、新しいバージョンにしてください',
      noSelection: 'ノートを選んでいません（対象を「選んでいるノートの範囲」にしたときは、範囲にしたいノートを選んでから押します）',
      none: '対象の歌詞がありません',
      changed: n => 'フェードを入れた歌詞: ' + n,
      removed: n => 'フェードを外した歌詞: ' + n,
      shortened: n => '次の歌詞までが短くて、縮めた歌詞: ' + n,
      noRoom: n => 'いまのフェードで次の歌詞までが埋まっていて、付けられなかった歌詞: ' + n,
      noNext: n => '次の歌詞が無いので、フェードアウトを付けなかった歌詞: ' + n + '（消えるタイミングが決まりません。あとに空の歌詞を置くと、そこで消えます）',
      empty: n => '空の歌詞（消すための行）は飛ばしました: ' + n,
      kept: n => 'もうフェードが付いていて、変えなかった歌詞: ' + n,
      itemShort: (i, o) => '縮めました（フェードイン ' + i + '・フェードアウト ' + o + '）',
      itemNoNext: 'フェードアウトなし（次の歌詞がありません）',
      itemNoRoom: '付けられませんでした（いまのフェードで、次の歌詞までが埋まっています）',
    },
    en: {
      name: 'Lyric fades',
      description: 'Adds fade-in and fade-out to many lyrics at once',
      add: 'Add fades',
      remove: 'Remove fades',
      fadeIn: 'Fade-in length (frames; 0 leaves it as it is)',
      fadeOut: 'Fade-out length (frames; 0 leaves it as it is)',
      scope: 'Target',
      all: 'All lyrics',
      selection: 'Lyrics within the range of the selected notes',
      after: 'Lyrics from the cursor onward',
      keep: 'Leave lyrics that already have a fade unchanged',
      fit: 'Shorten the fades when the next lyric comes too soon',
      old: 'This editor cannot use this plugin. Reload the editor page to get the new version',
      noSelection: 'No notes are selected (when Target is "Lyrics within the range of the selected notes", select the notes that mark the range first)',
      none: 'There are no lyrics to change',
      changed: n => 'Lyrics given a fade: ' + n,
      removed: n => 'Lyrics whose fades were removed: ' + n,
      shortened: n => 'Lyrics whose fades were shortened because the next lyric comes too soon: ' + n,
      noRoom: n => 'Lyrics left unchanged because the existing fade already fills the time until the next lyric: ' + n,
      noNext: n => 'Lyrics left without a fade-out because no lyric follows: ' + n + ' (there is no moment to fade out at; put an empty lyric after such a lyric and it fades out there)',
      empty: n => 'Empty lyrics (lines that clear the text) skipped: ' + n,
      kept: n => 'Lyrics left unchanged because they already have a fade: ' + n,
      itemShort: (i, o) => 'Shortened (fade-in ' + i + ', fade-out ' + o + ')',
      itemNoNext: 'No fade-out (no lyric follows)',
      itemNoRoom: 'Not added (the existing fade already fills the time until the next lyric)',
    },
    ko: {
      name: '가사 페이드',
      description: '가사에 페이드 인, 페이드 아웃을 한꺼번에 넣습니다',
      add: '페이드 넣기',
      remove: '페이드 빼기',
      fadeIn: '페이드 인 길이(프레임. 0이면 지금 그대로)',
      fadeOut: '페이드 아웃 길이(프레임. 0이면 지금 그대로)',
      scope: '대상',
      all: '모든 가사',
      selection: '선택한 노트의 범위에 있는 가사',
      after: '커서 위치 이후의 가사',
      keep: '이미 페이드가 있는 가사는 바꾸지 않기',
      fit: '다음 가사까지의 간격이 짧으면 그 안에 들어가는 길이로 줄이기',
      old: '이 에디터에서는 쓸 수 없습니다. 에디터 페이지를 새로고침해서 새 버전으로 바꿔 주세요',
      noSelection: '노트를 선택하지 않았습니다(대상을 "선택한 노트의 범위"로 했을 때는, 범위로 삼을 노트를 선택한 뒤에 누릅니다)',
      none: '대상 가사가 없습니다',
      changed: n => '페이드를 넣은 가사: ' + n,
      removed: n => '페이드를 뺀 가사: ' + n,
      shortened: n => '다음 가사까지의 간격이 짧아서 페이드를 줄인 가사: ' + n,
      noRoom: n => '지금 있는 페이드가 다음 가사까지의 간격을 이미 채우고 있어서 넣지 못한 가사: ' + n,
      noNext: n => '다음 가사가 없어서 페이드 아웃을 넣지 않은 가사: ' + n + '(사라지는 타이밍이 정해지지 않습니다. 뒤에 빈 가사를 두면 거기서 사라집니다)',
      empty: n => '빈 가사(앞의 가사를 지우는 행)는 건너뛰었습니다: ' + n,
      kept: n => '이미 페이드가 있어서 바꾸지 않은 가사: ' + n,
      itemShort: (i, o) => '줄였습니다(페이드 인 ' + i + ', 페이드 아웃 ' + o + ')',
      itemNoNext: '페이드 아웃 없음(다음 가사가 없습니다)',
      itemNoRoom: '넣지 못했습니다(지금 있는 페이드가 다음 가사까지의 간격을 이미 채우고 있습니다)',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  const scopeParam = {
    id: 'scope',
    label: t.scope,
    type: 'select',
    default: 'all',
    options: [
      { value: 'all', label: t.all },
      { value: 'selection', label: t.selection },
      { value: 'after', label: t.after },
    ],
  };

  /** 対象の歌詞（歌詞の行だけ。[fadein] などのコマンドの行は入れない）。選んでいるノートが無いのに「範囲」なら null */
  const targetsOf = ctx => {
    const words = ctx.chart.words.filter(w => w.kind === 'text');
    const scope = ctx.params.scope;
    if (scope === 'selection') {
      if (!ctx.selection) return null;
      const from = ctx.selection.from.beat;
      const to = ctx.selection.to.beat;
      return words.filter(w => w.beat >= from && w.beat <= to);
    }
    if (scope === 'after') return words.filter(w => w.beat >= ctx.cursor.beat);
    return words;
  };

  /** 位置つきの 1 行（押すと、その歌詞の位置へ飛ぶ） */
  const itemAt = (w, text) => ({ measure: w.measure, n: w.n, d: w.d, text });

  const frames = v => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

  danoniEditor.registerPlugin({
    id: 'lyrics-fade',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [
      {
        id: 'add',
        label: t.add,
        params: [
          { id: 'fadeIn', label: t.fadeIn, type: 'number', default: 10, min: 0, max: 600, step: 1 },
          { id: 'fadeOut', label: t.fadeOut, type: 'number', default: 10, min: 0, max: 600, step: 1 },
          scopeParam,
          { id: 'keep', label: t.keep, type: 'checkbox', default: false },
          { id: 'fit', label: t.fit, type: 'checkbox', default: true },
        ],
        run(ctx) {
          // 歌詞を渡さないエディタ（前のバージョン）では、返しても入らない。分かるように知らせる
          if (!ctx.chart.words) return { message: t.old };
          const targets = targetsOf(ctx);
          if (targets === null) return { message: t.noSelection };
          const wantIn = frames(ctx.params.fadeIn);
          const wantOut = frames(ctx.params.fadeOut);
          const words = [];
          const items = [];
          let empty = 0;
          let noNext = 0;
          let shortened = 0;
          let noRoom = 0;
          let kept = 0;
          for (const w of targets) {
            // 空の歌詞は、前の歌詞を消すための行。フェードを付けても見えない
            if (w.text.trim() === '') {
              empty++;
              continue;
            }
            if (ctx.params.keep && (w.fadeIn > 0 || w.fadeOut > 0)) {
              kept++;
              continue;
            }
            let fadeIn = wantIn > 0 ? wantIn : w.fadeIn;
            let fadeOut = wantOut > 0 ? wantOut : w.fadeOut;
            // フェードアウトは、同じ段の次の歌詞が出る手前で始まる。次が無ければ、始める時が無い
            if (w.nextFrame === null) {
              if (wantOut > 0) {
                noNext++;
                items.push(itemAt(w, t.itemNoNext));
              }
              fadeOut = w.fadeOut;
            } else if (ctx.params.fit) {
              // 出てから次の歌詞までに、フェードインとフェードアウトが収まるように。
              // 出るのは、書き出すフレーム（開始と同時の歌詞は 0）。nextFrame も、書き出すフレームで数えてある
              const gap = Math.max(0, w.nextFrame - (w.atStart ? 0 : w.frame));
              // 縮めるのは、入れる長さだけ。0 の欄（いまのまま）は、約束どおり動かさない
              let cutIn = fadeIn;
              let cutOut = fadeOut;
              if (wantIn > 0 && wantOut > 0) {
                // 両方入れるときは、2 つの長さの割合のまま縮める。どちらも 1 フレームは残す（0 にすると、いまのフェードが外れる）
                if (fadeIn + fadeOut > gap) {
                  cutIn = gap < 2 ? 0 : Math.min(fadeIn, Math.max(1, Math.floor((gap * fadeIn) / (fadeIn + fadeOut))));
                  cutOut = gap < 2 ? 0 : Math.min(fadeOut, gap - cutIn);
                }
              } else if (wantIn > 0) {
                cutIn = Math.min(fadeIn, Math.max(0, gap - fadeOut));
              } else if (wantOut > 0) {
                cutOut = Math.min(fadeOut, Math.max(0, gap - fadeIn));
              }
              // 入れる長さが 0 まで縮んだ＝次の歌詞までに入らない（片方だけのときは、いまのフェードで埋まっている）。この歌詞は変えない
              if ((wantIn > 0 && cutIn === 0) || (wantOut > 0 && cutOut === 0)) {
                noRoom++;
                items.push(itemAt(w, t.itemNoRoom));
                continue;
              }
              if (cutIn !== fadeIn || cutOut !== fadeOut) {
                fadeIn = cutIn;
                fadeOut = cutOut;
                // 縮めた結果が、いまの値と同じなら、変わらないので数えない（押すたびに出さない）
                if (fadeIn !== w.fadeIn || fadeOut !== w.fadeOut) {
                  shortened++;
                  items.push(itemAt(w, t.itemShort(fadeIn, fadeOut)));
                }
              }
            }
            if (fadeIn !== w.fadeIn || fadeOut !== w.fadeOut) words.push({ id: w.id, fadeIn, fadeOut });
          }
          const summary = [t.changed(words.length)];
          if (shortened > 0) summary.push(t.shortened(shortened));
          if (noRoom > 0) summary.push(t.noRoom(noRoom));
          if (noNext > 0) summary.push(t.noNext(noNext));
          if (empty > 0) summary.push(t.empty(empty));
          if (kept > 0) summary.push(t.kept(kept));
          if (targets.length === 0) return { message: t.none };
          return { words, report: { title: t.name, summary, items } };
        },
      },
      {
        id: 'remove',
        label: t.remove,
        params: [scopeParam],
        run(ctx) {
          if (!ctx.chart.words) return { message: t.old };
          const targets = targetsOf(ctx);
          if (targets === null) return { message: t.noSelection };
          const words = targets.filter(w => w.fadeIn > 0 || w.fadeOut > 0).map(w => ({ id: w.id, fadeIn: 0, fadeOut: 0 }));
          if (targets.length === 0) return { message: t.none };
          return { words, report: { title: t.name, summary: [t.removed(words.length)], items: [] } };
        },
      },
    ],
  });
})();
