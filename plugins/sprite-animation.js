// Danoni Studio のプラグイン: 背景・マスクのアニメーション
// 背景・マスクの行に、同じアニメーション（名前と長さ）をまとめて付けます（外すこともできます）。
// 対象は「背景かマスクか」「パスに含む文字」で絞ります。右側のレーンで行を選んでから押すと、選んだ行だけが対象です。
// アニメーション名は、エディタが出す選択肢（作品の CSS・本体・作品の中で使っている名前）から選びます。
(() => {
  const T = {
    ja: {
      name: '背景・マスクのアニメーション',
      description: '背景・マスクの行に、同じアニメーションをまとめて付けます',
      add: 'アニメーションを付ける',
      remove: 'アニメーションを外す',
      kind: '対象',
      both: '背景とマスク',
      back: '背景だけ',
      mask: 'マスクだけ',
      match: 'パスに含む文字（空なら全部）',
      matchHelp: 'ファイル名などの一部。大文字・小文字は区別しません（例: fade_ と入れると、パスに fade_ を含む行だけ）',
      anim: 'アニメーション',
      animHelp: '作品の CSS・本体にあるアニメーションと、作品の中で使っている名前から選びます',
      len: '長さ（フレーム）',
      imagesOnly: '画像の行だけ（テキスト・色つきオブジェクトの行は変えない）',
      keep: 'もうアニメーションが付いている行は変えない',
      old: 'このエディタでは使えません。エディタを読み込み直して、新しいバージョンにしてください',
      choose: 'アニメーションを選んでください',
      none: '対象の行がありません（対象・パスに含む文字・選んでいる行を確かめてください）',
      selected: n => '右側のレーンで選んでいる行だけを対象にしました: ' + n,
      changed: n => 'アニメーションを付けた行: ' + n,
      removed: n => 'アニメーションを外した行: ' + n,
      same: n => 'もう同じアニメーションが付いていた行: ' + n,
      kept: n => 'もうアニメーションが付いていて、変えなかった行: ' + n,
      notImage: n => '画像でないので変えなかった行（テキスト・色つきオブジェクト）: ' + n,
    },
    en: {
      name: 'Background/mask animation',
      description: 'Applies the same animation to background/mask lines all at once',
      add: 'Add animation',
      remove: 'Remove animation',
      kind: 'Target',
      both: 'Background and mask',
      back: 'Background only',
      mask: 'Mask only',
      match: 'Text in the path (empty for all)',
      matchHelp: 'Part of a file name or path. Not case-sensitive (for example, fade_ picks only lines whose path contains fade_)',
      anim: 'Animation',
      animHelp: 'Choose from the animations in the project\'s CSS and in the game engine, and the names already used in the project',
      len: 'Length (frames)',
      imagesOnly: 'Image lines only (leave text and colored-object lines unchanged)',
      keep: 'Leave lines that already have an animation unchanged',
      old: 'This editor cannot use this plugin. Reload the editor page to get the new version',
      choose: 'Choose an animation',
      none: 'There are no lines to change (check Target, the text in the path, and the selected lines)',
      selected: n => 'Only the lines selected in the right-hand lanes were targeted: ' + n,
      changed: n => 'Lines given the animation: ' + n,
      removed: n => 'Lines whose animation was removed: ' + n,
      same: n => 'Lines that already had the same animation: ' + n,
      kept: n => 'Lines left unchanged because they already have an animation: ' + n,
      notImage: n => 'Lines left unchanged because they are not images (text and colored objects): ' + n,
    },
    ko: {
      name: '배경·마스크 애니메이션',
      description: '배경·마스크 행에 같은 애니메이션을 한꺼번에 넣습니다',
      add: '애니메이션 넣기',
      remove: '애니메이션 빼기',
      kind: '대상',
      both: '배경과 마스크',
      back: '배경만',
      mask: '마스크만',
      match: '경로에 들어 있는 문자(비우면 전부)',
      matchHelp: '파일 이름 등의 일부. 대문자와 소문자를 구별하지 않습니다(예: fade_를 넣으면 경로에 fade_가 들어 있는 행만)',
      anim: '애니메이션',
      animHelp: '작품의 CSS와 게임 본체에 있는 애니메이션, 작품 안에서 이미 쓰고 있는 이름 중에서 고릅니다',
      len: '길이(프레임)',
      imagesOnly: '이미지 행만(텍스트, 색이 있는 오브젝트 행은 바꾸지 않기)',
      keep: '이미 애니메이션이 있는 행은 바꾸지 않기',
      old: '이 에디터에서는 쓸 수 없습니다. 에디터 페이지를 새로고침해서 새 버전으로 바꿔 주세요',
      choose: '애니메이션을 선택해 주세요',
      none: '대상 행이 없습니다(대상, 경로에 들어 있는 문자, 선택한 행을 확인해 주세요)',
      selected: n => '오른쪽 레인에서 선택한 행만 대상으로 했습니다: ' + n,
      changed: n => '애니메이션을 넣은 행: ' + n,
      removed: n => '애니메이션을 뺀 행: ' + n,
      same: n => '이미 같은 애니메이션이 있던 행: ' + n,
      kept: n => '이미 애니메이션이 있어서 바꾸지 않은 행: ' + n,
      notImage: n => '이미지가 아니라서 바꾸지 않은 행(텍스트, 색이 있는 오브젝트): ' + n,
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  const kindParam = {
    id: 'kind',
    label: t.kind,
    type: 'select',
    default: 'both',
    options: [
      { value: 'both', label: t.both },
      { value: 'back', label: t.back },
      { value: 'mask', label: t.mask },
    ],
  };
  const matchParam = { id: 'match', label: t.match, description: t.matchHelp, type: 'text', default: '' };
  const imagesOnlyParam = { id: 'imagesOnly', label: t.imagesOnly, type: 'checkbox', default: true };

  /** 背景・マスクを渡さないエディタ（前のバージョン）では、返しても入らない */
  const isOld = ctx => !Array.isArray(ctx.chart.sprites) || !Array.isArray(ctx.animations);

  /**
   * 対象の行。付けられる行（画像・テキスト・色つきオブジェクト）のうち、種類とパスで絞る。
   * 右側のレーンで行を選んでいれば、選んだ行だけ（selectedOnly に数を入れる）
   */
  const targetsOf = ctx => {
    const p = ctx.params;
    const match = String(p.match || '').trim().toLowerCase();
    const anySelected = ctx.chart.sprites.some(e => e.selected);
    const rows = ctx.chart.sprites.filter(
      e =>
        e.animatable &&
        (p.kind === 'both' || e.kind === p.kind) &&
        (match === '' || e.path.toLowerCase().includes(match)) &&
        (!anySelected || e.selected),
    );
    const notImage = p.imagesOnly ? rows.filter(e => e.pathKind !== 'image').length : 0;
    return { rows: p.imagesOnly ? rows.filter(e => e.pathKind === 'image') : rows, notImage, anySelected };
  };

  /** 位置つきの 1 行（押すと、その行の位置へ飛ぶ）。パスは長ければ切る */
  const itemAt = (e, text) => {
    const path = e.path.length > 40 ? e.path.slice(0, 39) + '…' : e.path;
    return { measure: e.measure, n: e.n, d: e.d, text: (e.kind === 'back' ? 'back ' : 'mask ') + path + (text ? ' — ' + text : '') };
  };

  const frames = v => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

  danoniEditor.registerPlugin({
    id: 'sprite-animation',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [
      {
        id: 'add',
        label: t.add,
        params: [
          kindParam,
          matchParam,
          { id: 'anim', label: t.anim, description: t.animHelp, type: 'animation' },
          { id: 'len', label: t.len, type: 'number', default: 30, min: 1, max: 3600, step: 1 },
          imagesOnlyParam,
          { id: 'keep', label: t.keep, type: 'checkbox', default: false },
        ],
        run(ctx) {
          if (isOld(ctx)) return { message: t.old };
          const anim = ctx.params.anim;
          // 選んでいない（''）・選択肢に無い名前は、返しても断られる。先に知らせる
          if (typeof anim !== 'string' || anim === '' || !ctx.animations.includes(anim)) return { message: t.choose };
          const len = String(Math.max(1, frames(ctx.params.len)));
          const { rows, notImage, anySelected } = targetsOf(ctx);
          if (rows.length === 0) return { message: t.none };
          const sprites = [];
          const items = [];
          let same = 0;
          let kept = 0;
          for (const e of rows) {
            if (e.animationName === anim && e.animationDuration === len) {
              same++;
              continue;
            }
            if (ctx.params.keep && e.animationName !== '') {
              kept++;
              continue;
            }
            sprites.push({ id: e.id, animationName: anim, animationDuration: Number(len) });
            items.push(itemAt(e, ''));
          }
          const summary = [];
          if (anySelected) summary.push(t.selected(rows.length));
          summary.push(t.changed(sprites.length));
          if (same > 0) summary.push(t.same(same));
          if (kept > 0) summary.push(t.kept(kept));
          if (notImage > 0) summary.push(t.notImage(notImage));
          return { sprites, report: { title: t.name + ': ' + anim + ' (' + len + 'f)', summary, items } };
        },
      },
      {
        id: 'remove',
        label: t.remove,
        params: [kindParam, matchParam, imagesOnlyParam],
        run(ctx) {
          if (isOld(ctx)) return { message: t.old };
          const { rows, notImage, anySelected } = targetsOf(ctx);
          if (rows.length === 0) return { message: t.none };
          const had = rows.filter(e => e.animationName !== '' || e.animationDuration !== '');
          const sprites = had.map(e => ({ id: e.id, animationName: '', animationDuration: '' }));
          const summary = [];
          if (anySelected) summary.push(t.selected(rows.length));
          summary.push(t.removed(sprites.length));
          if (notImage > 0) summary.push(t.notImage(notImage));
          return { sprites, report: { title: t.name, summary, items: had.map(e => itemAt(e, '')) } };
        },
      },
    ],
  });
})();
