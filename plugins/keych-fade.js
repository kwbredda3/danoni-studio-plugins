// Danoni Studio のプラグイン: キー変化のフェード
// キー変化（Trans key）の切り替えに、フェードをまとめて付けます（外すこともできます）。
// 本体のキー変化は、その場でパッと切り替わります。エディタは、キー変化の行ごとに「フェードイン・フェードアウトの長さ」を持っていて、
// 書き出すときに、透明度を段々に変えた行を足します（新しく出るレーンは切り替えの手前から少しずつ出て、消えるレーンは切り替えのあと少しずつ消える。
// 両方に出ているレーンは変わらない）。このプラグインは、その長さを入れるだけです（キー変化の文字・位置は変えません）。
(() => {
  const T = {
    ja: {
      name: 'キー変化のフェード',
      description: 'キー変化の切り替えに、フェードをまとめて付けます',
      add: 'フェードを付ける',
      remove: 'フェードを外す',
      fadeIn: 'フェードインの長さ（フレーム。切り替えの手前で、新しく出るレーンを少しずつ出す。0 なら、いまのまま）',
      fadeOut: 'フェードアウトの長さ（フレーム。切り替えのあと、消えるレーンを少しずつ消す。0 なら、いまのまま）',
      scope: '対象',
      all: '全部のキー変化',
      picked: '右側のレーンで選んでいるキー変化',
      selection: '選んでいるノートの範囲にあるキー変化',
      after: 'カーソルから後ろのキー変化',
      keep: 'もうフェードが付いているキー変化は変えない',
      old: 'このエディタでは使えません。エディタを読み込み直して、新しいバージョンにしてください',
      noSelection: 'ノートを選んでいません（対象を「選んでいるノートの範囲」にしたときは、範囲にしたいノートを選んでから押します）',
      noPicked: 'キー変化を選んでいません（右側の「キー変化」のレーンで、行を選んでから押します）',
      none: '対象のキー変化がありません',
      changed: n => 'フェードを入れたキー変化: ' + n,
      removed: n => 'フェードを外したキー変化: ' + n,
      blocked: n => 'フェードを付けられないので、飛ばしたキー変化: ' + n,
      kept: n => 'もうフェードが付いていて、変えなかったキー変化: ' + n,
      short: n => '前後のキー変化との間が短くて、書き出すときに縮まるキー変化: ' + n + '（割合のまま縮めます）',
      why: {
        atStart: '開始と同時の行には付けられません',
        frame: '書き出すフレームが 0 以下の行には付けられません',
        sameFrame: '同じフレームに後のキー変化があるので付けられません（本体では、同じフレームの最後の行だけが残ります）',
        alpha: '透明度が数でないので付けられません（0.3 のように書きます）',
        prevAlpha: '1 つ前のキー変化の透明度が数でないので付けられません',
      },
      itemShort: (i, o) => '書き出すときに縮まります（フェードイン ' + i + '・フェードアウト ' + o + '）',
    },
    en: {
      name: 'Key change fades',
      description: 'Adds fades to many key change switches at once',
      add: 'Add fades',
      remove: 'Remove fades',
      fadeIn: 'Fade-in length (frames; before the switch, the newly shown lanes come in gradually; 0 leaves it as it is)',
      fadeOut: 'Fade-out length (frames; after the switch, the lanes that disappear fade out gradually; 0 leaves it as it is)',
      scope: 'Target',
      all: 'All key changes',
      picked: 'Key changes selected in the lanes on the right',
      selection: 'Key changes within the range of the selected notes',
      after: 'Key changes from the cursor onward',
      keep: 'Leave key changes that already have a fade unchanged',
      old: 'This editor cannot use this plugin. Reload the editor page to get the new version',
      noSelection: 'No notes are selected (when Target is "Key changes within the range of the selected notes", select the notes that mark the range first)',
      noPicked: 'No key changes are selected (select lines in the "Key change" lane on the right first)',
      none: 'There are no key changes to change',
      changed: n => 'Key changes given a fade: ' + n,
      removed: n => 'Key changes whose fades were removed: ' + n,
      blocked: n => 'Key changes skipped because they cannot have a fade: ' + n,
      kept: n => 'Key changes left unchanged because they already have a fade: ' + n,
      short: n => 'Key changes whose fades are shortened on export because a neighboring key change is too close: ' + n + ' (the overlapping fades are shortened in proportion)',
      why: {
        atStart: 'A line set to "At start" cannot have a fade',
        frame: 'A line exported at frame 0 or earlier cannot have a fade',
        sameFrame: 'Another key change comes later at the same frame, so no fade can be added (in the game engine, only the last line at a frame stays)',
        alpha: 'The opacity is not a number, so no fade can be added (write it like 0.3)',
        prevAlpha: 'The opacity of the previous key change is not a number, so no fade can be added',
      },
      itemShort: (i, o) => 'Shortened on export (fade-in ' + i + ', fade-out ' + o + ')',
    },
    ko: {
      name: '키 변화 페이드',
      description: '키 변화의 전환에 페이드를 한꺼번에 넣습니다',
      add: '페이드 넣기',
      remove: '페이드 빼기',
      fadeIn: '페이드 인 길이(프레임. 전환 직전에 새로 나타나는 레인을 조금씩 표시. 0이면 지금 그대로)',
      fadeOut: '페이드 아웃 길이(프레임. 전환 후 사라지는 레인을 조금씩 지움. 0이면 지금 그대로)',
      scope: '대상',
      all: '모든 키 변화',
      picked: '오른쪽 레인에서 선택한 키 변화',
      selection: '선택한 노트의 범위에 있는 키 변화',
      after: '커서 위치 이후의 키 변화',
      keep: '이미 페이드가 있는 키 변화는 바꾸지 않기',
      old: '이 에디터에서는 쓸 수 없습니다. 에디터 페이지를 새로고침해서 새 버전으로 바꿔 주세요',
      noSelection: '노트를 선택하지 않았습니다(대상을 "선택한 노트의 범위"로 했을 때는, 범위로 삼을 노트를 선택한 뒤에 누릅니다)',
      noPicked: '키 변화를 선택하지 않았습니다(오른쪽의 "키 변화" 레인에서 행을 선택한 뒤에 누릅니다)',
      none: '대상 키 변화가 없습니다',
      changed: n => '페이드를 넣은 키 변화: ' + n,
      removed: n => '페이드를 뺀 키 변화: ' + n,
      blocked: n => '페이드를 넣을 수 없어서 건너뛴 키 변화: ' + n,
      kept: n => '이미 페이드가 있어서 바꾸지 않은 키 변화: ' + n,
      short: n => '앞뒤 키 변화와의 간격이 짧아서 내보낼 때 줄어드는 키 변화: ' + n + '(비율을 유지한 채 줄입니다)',
      why: {
        atStart: '시작과 동시인 행에는 넣을 수 없습니다',
        frame: '내보내는 프레임이 0 이하인 행에는 넣을 수 없습니다',
        sameFrame: '같은 프레임에 나중 키 변화가 있어서 넣을 수 없습니다(게임 본체에서는 같은 프레임의 마지막 행만 남습니다)',
        alpha: '투명도가 숫자가 아니어서 넣을 수 없습니다(0.3처럼 씁니다)',
        prevAlpha: '바로 앞 키 변화의 투명도가 숫자가 아니어서 넣을 수 없습니다',
      },
      itemShort: (i, o) => '내보낼 때 줄어듭니다(페이드 인 ' + i + ', 페이드 아웃 ' + o + ')',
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
      { value: 'picked', label: t.picked },
      { value: 'selection', label: t.selection },
      { value: 'after', label: t.after },
    ],
  };

  /** 書き出すフレーム（開始と同時の行は 0） */
  const outFrame = k => (k.atStart ? 0 : k.frame);

  /** 対象のキー変化。選んでいないのに「選んでいる」なら、知らせの文 */
  const targetsOf = ctx => {
    const rows = ctx.chart.keychs;
    const scope = ctx.params.scope;
    if (scope === 'picked') {
      const picked = rows.filter(k => k.selected);
      return picked.length > 0 ? picked : t.noPicked;
    }
    if (scope === 'selection') {
      if (!ctx.selection) return t.noSelection;
      const from = ctx.selection.from.beat;
      const to = ctx.selection.to.beat;
      return rows.filter(k => !k.atStart && k.beat >= from && k.beat <= to);
    }
    if (scope === 'after') return rows.filter(k => !k.atStart && k.beat >= ctx.cursor.beat);
    return rows;
  };

  /** 位置つきの 1 行（押すと、そのキー変化の位置へ飛ぶ） */
  const itemAt = (k, text) => ({ measure: k.measure, n: k.n, d: k.d, text });

  const frames = v => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

  /** 1 つ前の切り替え＝前のフレームの最後の行の番号（同じフレームの行は飛ばす）。無ければ -1（本体の最初の状態） */
  const prevIndex = (rows, i) => {
    let j = i - 1;
    while (j >= 0 && outFrame(rows[j]) === outFrame(rows[i])) j--;
    return j;
  };

  /**
   * 書き出すときに縮まるキー変化（エディタの決まりと同じ: 1 つ前の切り替えのフェードアウトと、このフェードインが、2 つの間に収まらなければ、
   * 割合のまま縮める）。after は、id → 入れたあとの { fadeIn, fadeOut }。縮まる行と、縮んだ長さを返す
   */
  const shortenedOf = (rows, after) => {
    const fadeOf = k => after.get(k.id) || { fadeIn: k.fadeIn, fadeOut: k.fadeOut };
    // 作らない行（同じフレームに後の行がある行も）は、0 として数える
    const usable = k => k.blocked === null;
    const eff = rows.map(k => (usable(k) ? { ...fadeOf(k) } : { fadeIn: 0, fadeOut: 0 }));
    const out = new Set();
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].blocked === 'sameFrame') continue;
      const p = prevIndex(rows, i);
      const gap = Math.max(0, outFrame(rows[i]) - (p < 0 ? 0 : outFrame(rows[p])));
      const prevOut = p < 0 ? 0 : eff[p].fadeOut;
      const inn = eff[i].fadeIn;
      if (prevOut + inn <= gap) continue;
      const total = prevOut + inn;
      if (p >= 0 && prevOut > 0) {
        eff[p].fadeOut = Math.floor((prevOut * gap) / total);
        out.add(p);
      }
      if (inn > 0) {
        eff[i].fadeIn = Math.floor((inn * gap) / total);
        out.add(i);
      }
    }
    return [...out].sort((a, b) => a - b).map(i => ({ row: rows[i], fadeIn: eff[i].fadeIn, fadeOut: eff[i].fadeOut }));
  };

  danoniEditor.registerPlugin({
    id: 'keych-fade',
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
        ],
        run(ctx) {
          // キー変化を渡さないエディタ（前のバージョン）では、返しても入らない。分かるように知らせる
          if (!ctx.chart.keychs) return { message: t.old };
          const targets = targetsOf(ctx);
          if (typeof targets === 'string') return { message: targets };
          if (targets.length === 0) return { message: t.none };
          const wantIn = frames(ctx.params.fadeIn);
          const wantOut = frames(ctx.params.fadeOut);
          const keychs = [];
          const items = [];
          const after = new Map();
          let blocked = 0;
          let kept = 0;
          for (const k of targets) {
            // 開始と同時の行は、切り替えではない（最初の状態を決める行）。黙って飛ばす
            if (k.blocked === 'atStart') continue;
            if (k.blocked !== null) {
              blocked++;
              items.push(itemAt(k, t.why[k.blocked] || k.blocked));
              continue;
            }
            if (ctx.params.keep && (k.fadeIn > 0 || k.fadeOut > 0)) {
              kept++;
              continue;
            }
            const fadeIn = wantIn > 0 ? wantIn : k.fadeIn;
            const fadeOut = wantOut > 0 ? wantOut : k.fadeOut;
            if (fadeIn === k.fadeIn && fadeOut === k.fadeOut) continue;
            keychs.push({ id: k.id, fadeIn, fadeOut });
            after.set(k.id, { fadeIn, fadeOut });
          }
          // 縮まるのは、入れた行とその前後。入れた行にかかわるもの（自分か、すぐ前・すぐ後ろの行に入れた）だけ知らせる
          const touched = new Set(keychs.map(k => k.id));
          const rows = ctx.chart.keychs;
          const near = i => i >= 0 && i < rows.length && touched.has(rows[i].id);
          const short = shortenedOf(rows, after).filter(s => {
            const i = rows.indexOf(s.row);
            return near(i) || near(i - 1) || near(i + 1);
          });
          for (const s of short) items.push(itemAt(s.row, t.itemShort(s.fadeIn, s.fadeOut)));
          const summary = [t.changed(keychs.length)];
          if (short.length > 0) summary.push(t.short(short.length));
          if (blocked > 0) summary.push(t.blocked(blocked));
          if (kept > 0) summary.push(t.kept(kept));
          return { keychs, report: { title: t.name, summary, items } };
        },
      },
      {
        id: 'remove',
        label: t.remove,
        params: [scopeParam],
        run(ctx) {
          if (!ctx.chart.keychs) return { message: t.old };
          const targets = targetsOf(ctx);
          if (typeof targets === 'string') return { message: targets };
          if (targets.length === 0) return { message: t.none };
          const keychs = targets.filter(k => k.fadeIn > 0 || k.fadeOut > 0).map(k => ({ id: k.id, fadeIn: 0, fadeOut: 0 }));
          return { keychs, report: { title: t.name, summary: [t.removed(keychs.length)], items: [] } };
        },
      },
    ],
  });
})();
