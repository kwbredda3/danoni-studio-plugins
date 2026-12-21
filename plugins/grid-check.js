// Danoni Studio のプラグイン: グリッドのチェック
// 指定したグリッド（16 分など）に乗っていないノートを探して、一覧に出し、選びます。
// 「グリッドに合わせる」は、ずれが小さい（何フレーム以内か、を指定）ノートだけを、いちばん近いグリッドの位置へ動かします
// （ほかのエディタから取り込んだ譜面の、ごく小さなずれを直すため）。
(() => {
  const T = {
    ja: {
      name: 'グリッドのチェック',
      description: '指定したグリッドに乗っていないノートを探して、選びます。ずれの小さいノートは、グリッドに合わせられます',
      run: 'チェックする',
      fix: 'グリッドに合わせる',
      grid: 'グリッド（16 なら 16 分）',
      ends: 'フリーズの終点も見る',
      fixEnds: 'フリーズの終点も合わせる',
      within: '動かすのは、ずれがこのフレーム数より小さいノートだけ',
      withinHint: 'ほかのエディタから取り込んだ譜面の、ごく小さなずれを直すためのものです。48 分・64 分のグリッドに乗っている位置は、わざと置いたものとして動かしません。大きくすると、96 分などに、わざと置いたノートまで動きます',
      at: d => d + ' 分の位置',
      endAt: d => '終点が ' + d + ' 分の位置',
      none: '乗っていないノートはありません',
      found: '乗っていないノート',
      markedSkip: n => '「フリーズの長さをそろえる」で 1 フレームずらした終点（元の位置はグリッドに乗っている）は、数えていません: ' + n + ' 個',
      fixTitle: 'グリッドに合わせる',
      frames: f => (f < 0.01 ? '0.01 フレーム未満' : f.toFixed(2) + ' フレーム'),
      moved: f => 'グリッドに合わせました（ずれ ' + f + '）',
      movedHead: f => '始点をグリッドに合わせました（ずれ ' + f + '）',
      movedEnd: f => '終点をグリッドに合わせました（ずれ ' + f + '）',
      far: f => 'ずれが大きいので、動かしていません（' + f + '）',
      farHead: f => '始点は、ずれが大きいので動かしていません（' + f + '）',
      farEnd: f => '終点は、ずれが大きいので動かしていません（' + f + '）',
      overlap: 'ほかのノートと重なるので、動かしていません',
      short: 'フリーズの長さが 0 になるので、動かしていません',
      sep: '。',
      movedCount: n => 'グリッドに合わせたノート: ' + n + ' 個',
      nothing: '合わせるノートはありません',
      farCount: (w, n) => 'ずれが ' + w + ' フレーム以上なので、動かさなかったノート: ' + n + ' 個',
      blockedCount: n => 'ほかのノートと重なる・フリーズの長さが 0 になるので、動かさなかったノート: ' + n + ' 個',
      markedKeep: n => '「フリーズの長さをそろえる」で 1 フレームずらした終点（元の位置はグリッドに乗っている）は、そのままにしました: ' + n + ' 個',
      keptStd: n => '48 分・64 分のグリッドに乗っているノート（フリーズの終点も）は、わざと置いたものとして動かしませんでした: ' + n + ' 個',
      markedFixed: n => '「フリーズの長さをそろえる」で 1 フレームずらした終点のうち、元の位置がグリッドに乗っていないものも、グリッドに合わせました: ' + n + ' 個',
      reEven: n => '「フリーズの長さをそろえる」でそろえたフリーズの始点を合わせたので、長さが変わりました: ' + n + ' 個',
      reEvenHint: 'もう一度「フリーズの長さをそろえる」を押すと、長さをそろえ直せます',
      done: n => n + ' 個のノートをグリッドに合わせました',
    },
    en: {
      name: 'Grid check',
      description: 'Finds the notes that are off the given grid and selects them. Notes that are only slightly off can be snapped to the grid',
      run: 'Check',
      fix: 'Snap to grid',
      grid: 'Grid (16 means 16th notes)',
      ends: 'Also check where freezes end',
      fixEnds: 'Also snap where freezes end',
      within: 'Only move notes that are off by less than this many frames',
      withinHint: 'This is for fixing tiny offsets in charts imported from other editors. Positions on the 1/48 or 1/64 grid are treated as intentional and not moved. A larger value also moves notes you placed on purpose, such as on the 1/96 grid',
      at: d => 'on the 1/' + d + ' grid',
      endAt: d => 'ends on the 1/' + d + ' grid',
      none: 'No notes are off the grid',
      found: 'Notes off the grid',
      markedSkip: n => 'Freeze ends shifted by 1 frame with "Even out freeze lengths" (originally on the grid) are not counted: ' + n,
      fixTitle: 'Snap to grid',
      frames: f => (f < 0.01 ? 'less than 0.01 frames' : f.toFixed(2) + ' frames'),
      moved: f => 'Snapped to the grid (off by ' + f + ')',
      movedHead: f => 'Snapped the start to the grid (off by ' + f + ')',
      movedEnd: f => 'Snapped the end to the grid (off by ' + f + ')',
      far: f => 'Not moved: too far off (' + f + ')',
      farHead: f => 'Start not moved: too far off (' + f + ')',
      farEnd: f => 'End not moved: too far off (' + f + ')',
      overlap: 'Not moved: it would overlap another note',
      short: 'Not moved: the freeze would become 0 frames long',
      sep: '. ',
      movedCount: n => 'Notes snapped to the grid: ' + n,
      nothing: 'No notes to snap',
      farCount: (w, n) => 'Notes not moved (off by ' + w + (w === '1' ? ' frame' : ' frames') + ' or more): ' + n,
      blockedCount: n => 'Notes not moved because they would overlap another note or make a freeze 0 frames long: ' + n,
      markedKeep: n => 'Freeze ends shifted by 1 frame with "Even out freeze lengths" (originally on the grid) were left as they are: ' + n,
      keptStd: n => 'Notes on the 1/48 or 1/64 grid (including freeze ends) were treated as intentional and not moved: ' + n,
      markedFixed: n => 'Of the freeze ends shifted by 1 frame with "Even out freeze lengths", those whose original position was off the grid were also snapped to the grid: ' + n,
      reEven: n => 'Freezes whose length changed because their start was snapped (previously evened out with "Even out freeze lengths"): ' + n,
      reEvenHint: 'Run "Even out freeze lengths" again to even out the lengths',
      done: n => 'Snapped ' + n + (n === 1 ? ' note' : ' notes') + ' to the grid',
    },
    ko: {
      name: '그리드 체크',
      description: '지정한 그리드에 맞지 않는 노트를 찾아서 선택합니다. 조금만 어긋난 노트는 그리드에 맞출 수 있습니다',
      run: '체크하기',
      fix: '그리드에 맞추기',
      grid: '그리드(16이면 16분)',
      ends: '프리즈의 끝점도 보기',
      fixEnds: '프리즈의 끝점도 맞추기',
      within: '어긋남이 이 프레임 수보다 작은 노트만 옮기기',
      withinHint: '다른 에디터에서 가져온 채보의 아주 작은 어긋남을 고치기 위한 것입니다. 48분·64분 그리드에 맞는 위치는 일부러 둔 것으로 보고 옮기지 않습니다. 값을 크게 하면 96분 등에 일부러 둔 노트까지 옮겨집니다',
      at: d => d + '분 위치',
      endAt: d => '끝점이 ' + d + '분 위치',
      none: '그리드에 맞지 않는 노트가 없습니다',
      found: '그리드에 맞지 않는 노트',
      markedSkip: n => '"프리즈 길이 맞추기"로 1프레임 옮긴 끝점(원래 위치는 그리드에 맞음)은 세지 않았습니다: ' + n + '개',
      fixTitle: '그리드에 맞추기',
      frames: f => (f < 0.01 ? '0.01프레임 미만' : f.toFixed(2) + '프레임'),
      moved: f => '그리드에 맞췄습니다(어긋남 ' + f + ')',
      movedHead: f => '시작점을 그리드에 맞췄습니다(어긋남 ' + f + ')',
      movedEnd: f => '끝점을 그리드에 맞췄습니다(어긋남 ' + f + ')',
      far: f => '어긋남이 커서 옮기지 않았습니다(' + f + ')',
      farHead: f => '시작점은 어긋남이 커서 옮기지 않았습니다(' + f + ')',
      farEnd: f => '끝점은 어긋남이 커서 옮기지 않았습니다(' + f + ')',
      overlap: '다른 노트와 겹치게 되므로 옮기지 않았습니다',
      short: '프리즈의 길이가 0이 되므로 옮기지 않았습니다',
      sep: '. ',
      movedCount: n => '그리드에 맞춘 노트: ' + n + '개',
      nothing: '맞출 노트가 없습니다',
      farCount: (w, n) => '어긋남이 ' + w + '프레임 이상이라 옮기지 않은 노트: ' + n + '개',
      blockedCount: n => '다른 노트와 겹치거나 프리즈의 길이가 0이 되어 옮기지 않은 노트: ' + n + '개',
      markedKeep: n => '"프리즈 길이 맞추기"로 1프레임 옮긴 끝점(원래 위치는 그리드에 맞음)은 그대로 두었습니다: ' + n + '개',
      keptStd: n => '48분·64분 그리드에 맞는 노트(프리즈의 끝점 포함)는 일부러 둔 것으로 보고 옮기지 않았습니다: ' + n + '개',
      markedFixed: n => '"프리즈 길이 맞추기"로 1프레임 옮긴 끝점 중 원래 위치가 그리드에 맞지 않는 것도 그리드에 맞췄습니다: ' + n + '개',
      reEven: n => '"프리즈 길이 맞추기"로 길이를 맞춘 프리즈의 시작점을 그리드에 맞췄으므로 길이가 바뀌었습니다: ' + n + '개',
      reEvenHint: '"프리즈 길이 맞추기"를 다시 누르면 길이를 다시 맞출 수 있습니다',
      done: n => '노트 ' + n + '개를 그리드에 맞췄습니다',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  // ---- 「フリーズの長さをそろえる」（freeze-length）が 1 フレームずらして置いた終点の見分け方（あちらと同じ決まり） ----
  // 全音符を 192 × 65536 に分けた位置に置き、その番号を 256 で割った余りが奇数（グリッドの位置なら余りは 0）
  const MARK_GRID = 192;
  const MARK_DEN = MARK_GRID * 65536;
  const gcd = (a, b) => {
    while (b) [a, b] = [b, a % b];
    return a;
  };
  /** 拍子の表から、小節の拍子を引く */
  const makeSigOf = timeline => {
    const sigs = (timeline.sigs || []).slice().sort((a, b) => a.measure - b.measure);
    return measure => {
      let s = { beats: 4, unit: 4 };
      for (const x of sigs) {
        if (x.measure <= measure) s = x;
        else break;
      }
      return s;
    };
  };
  /**
   * 印の付いた終点なら、元の終点の位置（小節・小節の頭からの距離・拍）。印が無ければ undefined。
   * 印はあるが、元の位置を小節で言えない（192 分で数えられない拍子）ときは null
   */
  const markedOrigin = (p, sigOf) => {
    const v = (p.beat / 4 - p.n / p.d) * MARK_GRID;
    const head = Math.round(v);
    if (Math.abs(v - head) >= 1e-6) return undefined;
    const g = gcd(p.n, p.d) || 1;
    const d = p.d / g;
    if (MARK_DEN % d !== 0) return undefined;
    const fine = head * (MARK_DEN / MARK_GRID) + (p.n / g) * (MARK_DEN / d);
    const code = ((fine % 256) + 256) % 256;
    if (code % 2 === 0) return undefined;
    // 印 = 2 ×（元の終点から、192 分でいくつ後ろの区切りにいるか。前なら負。128 で割った余り）+ 1
    const steps = (code - 1) / 2;
    const origin = Math.floor(fine / (MARK_DEN / MARK_GRID)) - (steps >= 64 ? steps - 128 : steps);
    const len = m => {
      const s = sigOf(m);
      const x = (s.beats * MARK_GRID) / s.unit;
      return Number.isInteger(x) ? x : null;
    };
    // 元の終点は、印の付いた終点から 192 分 64 個までの所にある（小節がとても短いと、いくつか前・後ろの小節のこともある）
    let measure = p.measure;
    let rel = origin - head;
    let l = len(measure);
    for (let guard = 0; l !== null && guard < 200; guard++) {
      if (rel < 0) {
        if (measure === 0) return null;
        measure -= 1;
        l = len(measure);
        if (l !== null) rel += l;
      } else if (rel >= l) {
        rel -= l;
        measure += 1;
        l = len(measure);
      } else break;
    }
    if (l === null || rel < 0 || rel >= l) return null;
    const c = gcd(rel, MARK_GRID) || MARK_GRID;
    return { measure, n: rel === 0 ? 0 : rel / c, d: rel === 0 ? 1 : MARK_GRID / c, beat: (origin * 4) / MARK_GRID };
  };

  // 位置は、小節の頭からの距離 n/d（全音符を 1 とする分数）。グリッドに乗る ＝ n × grid が d で割り切れる
  const offGrid = (p, grid) => (p.n * grid) % p.d !== 0;

  const check = ctx => {
    const grid = Math.round(ctx.params.grid);
    const sigOf = makeSigOf(ctx.timeline);
    const items = [];
    let marked = 0;
    for (const n of ctx.chart.notes) {
      if (ctx.selection && !n.selected) continue;
      // 行には、そのノートがどの細かさのグリッドの位置にあるかを書く（位置そのものは、エディタが行の頭に出す）
      if (offGrid(n, grid)) items.push({ noteId: n.id, text: t.at(n.d) });
      else if (ctx.params.ends && n.end && offGrid(n.end, grid)) {
        // 「フリーズの長さをそろえる」が 1 フレームずらした終点は、元の位置で見る
        const origin = markedOrigin(n.end, sigOf);
        if (origin && !offGrid(origin, grid)) marked++;
        else items.push({ noteId: n.id, text: t.endAt((origin || n.end).d) });
      }
    }
    return {
      // 見つかったノートを選ぶ（見つからなければ、選択は変えない）
      select: items.length > 0 ? items.map(i => i.noteId) : undefined,
      report: {
        title: t.name + ' (1/' + grid + ')',
        summary: [items.length === 0 ? t.none : t.found + ': ' + items.length, ...(marked > 0 ? [t.markedSkip(marked)] : [])],
        items,
      },
    };
  };

  // ---- グリッドに合わせる ----

  /** エディタの丸め: フレーム = floor(x + 0.5 + 1e-6) */
  const EPS = 1e-6;

  /** 拍（4 分音符を 1）→ フレームの小数（丸める前・書き出しのずらしは入れない。エディタが重なりを確かめるのと同じ軸） */
  const makeTime = timeline => {
    const src = timeline.bpms.slice().sort((a, b) => a.beat - b.beat);
    const marks = [];
    let sec = 0;
    src.forEach((m, i) => {
      if (i > 0) sec += ((m.beat - src[i - 1].beat) * 60) / src[i - 1].bpm;
      marks.push({ beat: m.beat, bpm: m.bpm, sec });
    });
    return beat => {
      // beat 以前で最後の BPM の変わり目（変わり目の多い譜面でも速いように、二分探索）
      let lo = 0;
      let hi = marks.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (marks[mid].beat <= beat + 4e-12) lo = mid;
        else hi = mid - 1;
      }
      const m = marks[lo];
      return (m.sec + ((beat - m.beat) * 60) / m.bpm) * timeline.fps;
    };
  };

  const fix = ctx => {
    const grid = Math.min(192, Math.max(1, Math.round(Number(ctx.params.grid) || 16)));
    const within = Math.min(10, Math.max(0, Number(ctx.params.within) || 0));
    const useEnds = ctx.params.ends !== false;
    const xOf = makeTime(ctx.timeline);
    // エディタは、受け取るときに、ずらしを入れない整数のフレームで「長さがある・同じレーンで重ならない」を確かめる。
    // 計算の誤差でどちらへ転ぶか分からない所は、重なるほうに見る
    const rawMin = beat => Math.floor(xOf(beat) + 0.5 + EPS - 1e-7);
    const rawMax = beat => Math.floor(xOf(beat) + 0.5 + EPS + 1e-7);
    const sigOf = makeSigOf(ctx.timeline);

    /**
     * いちばん近いグリッドの位置（小節の頭から数える。小節の終わりに近ければ、次の小節の頭）。乗っていれば null。
     * 分母が大きい位置（グリッドに揃えずに取り込んだ譜面）でも、整数で比べる
     */
    const nearest = p => {
      const n = BigInt(p.n);
      const d = BigInt(p.d);
      const g = BigInt(grid);
      if ((n * g) % d === 0n) return null;
      const s = sigOf(p.measure);
      const u = BigInt(s.unit);
      // 全音符の 1 / (d × grid × unit) を 1 として数える
      const at = n * g * u;
      const k0 = (n * g) / d;
      const c0 = k0 * d * u;
      const c1 = (k0 + 1n) * d * u;
      const end = BigInt(s.beats) * d * g;
      const next = c1 < end ? c1 : end;
      const toEnd = next === end;
      const useNext = next - at < at - c0;
      const target = useNext ? next : c0;
      const whole = Number(target - at) / (Number(d) * grid * s.unit);
      let pos;
      if (useNext && toEnd) pos = { measure: p.measure + 1, n: 0, d: 1 };
      else {
        const k = Number(useNext ? k0 + 1n : k0);
        const c = gcd(k, grid) || grid;
        pos = k === 0 ? { measure: p.measure, n: 0, d: 1 } : { measure: p.measure, n: k / c, d: grid / c };
      }
      const beat = p.beat + whole * 4;
      return { ...pos, beat, shift: Math.abs(xOf(beat) - xOf(p.beat)) };
    };

    const picked = n => !ctx.selection || n.selected;
    /** 動かす先（id → { head, end }。動かさない側は null） */
    const plans = new Map();
    /** 動かさなかった理由と、動かした・動かさなかった中身（id → 行の文） */
    const notes = new Map();
    const parts = new Map();
    const addPart = (id, text) => parts.set(id, [...(parts.get(id) ?? []), text]);
    const farIds = new Set();
    let marked = 0;
    /** 動かすのは、ずれが指定より小さいもの（ちょうどの所は、わざと置いた位置のことがある: BPM 300 の 24 分は、16 分からちょうど 1 フレーム） */
    const near = x => x.shift < within - 1e-9;
    /**
     * 48 分・64 分のグリッドに乗っている位置は、わざと置いたものと見て動かさない（速い曲では、64 分のずらしも 1 フレームより小さい）。
     * 取り込みのずれ（192 分の 1〜2 つ・分母のとても大きい位置）は、これに乗らない
     */
    const STANDARD = [48, 64];
    const intended = p => STANDARD.some(g => !offGrid(p, g));
    const keptIds = new Set();
    for (const n of ctx.chart.notes) {
      notes.set(n.id, n);
      if (!picked(n)) continue;
      const freeze = n.type === 'freeze' && !!n.end;
      let head = null;
      let end = null;
      let h = nearest(n);
      if (h && intended(n)) {
        keptIds.add(n.id);
        h = null;
      }
      if (h && near(h)) head = h;
      else if (h) {
        farIds.add(n.id);
        addPart(n.id, (freeze ? t.farHead : t.far)(t.frames(h.shift)));
      }
      if (freeze && useEnds && offGrid(n.end, grid)) {
        // 「フリーズの長さをそろえる」が 1 フレームずらした終点は、元の位置で見る。元の位置が乗っていれば、そのまま（そろえた長さを壊さない）。
        // 乗っていなければ、元の位置から近いグリッドへ置く（印は外れる。長さは、あちらをもう一度押せば、そろえ直せる）
        const origin = markedOrigin(n.end, sigOf);
        if (origin && !offGrid(origin, grid)) marked++;
        else if (intended(origin || n.end)) keptIds.add(n.id);
        else {
          const e = nearest(origin || n.end);
          if (e && near(e)) end = { ...e, fromMark: !!origin };
          else if (e) {
            farIds.add(n.id);
            addPart(n.id, t.farEnd(t.frames(e.shift)));
          }
        }
      }
      if (head || end) plans.set(n.id, { head, end });
    }

    // 動かしたあとで、エディタが断る形（同じレーンで重なる・フリーズの長さが 0）になるノートは、動かさない。
    // 前からある重なり（取り込んだ譜面など）は、動かすノートが絡むときだけ見る（エディタと同じ）
    const blocked = new Map();
    const spans = new Map();
    const spanOf = n => {
      let s = spans.get(n.id);
      if (s) return s;
      const plan = plans.get(n.id);
      const headBeat = plan && plan.head ? plan.head.beat : n.beat;
      const endBeat = n.type === 'freeze' && n.end ? (plan && plan.end ? plan.end.beat : n.end.beat) : headBeat;
      s = { id: n.id, moved: !!plan, freeze: n.type === 'freeze' && !!n.end, headBeat, endBeat, headMin: rawMin(headBeat), headMax: rawMax(headBeat), lastMin: rawMin(endBeat), lastMax: rawMax(endBeat) };
      spans.set(n.id, s);
      return s;
    };
    const drop = (id, why) => {
      plans.delete(id);
      spans.delete(id);
      blocked.set(id, why);
    };
    const byLane = new Map();
    for (const n of ctx.chart.notes) {
      if (!byLane.has(n.lane)) byLane.set(n.lane, []);
      byLane.get(n.lane).push(n);
    }
    for (const laneNotes of byLane.values()) {
      if (!laneNotes.some(n => plans.has(n.id))) continue;
      // 外すたびに頭から数え直すと、重なる組の多い大きな譜面で遅い。そこで 1 周の中で、重なりの途切れた先は続けて見ていく。
      // 外したノートが、それまでに見た「動かすノート」の判断を変えうるとき（そのノートを外した・外したノートの元の位置が
      // 動かすノートにかかる）は、重なりが途切れるまでを次の周に回す。それ以外で外したノートの元の位置は、次の周で見る。
      // 外すものが無かった周は、エディタと同じ確かめを最後まで通ったということ
      for (;;) {
        const list = laneNotes.map(spanOf).sort((a, b) => a.headBeat - b.headBeat || a.endBeat - b.endBeat);
        let maxAll = -Infinity;
        let maxMoved = -Infinity;
        let mSpan = null;
        let dropped = 0;
        let skipTo = null;
        /** 重なりが途切れるまで見ない（いま見ているノートの、動かした先と元の位置も含める） */
        const skipFrom = (x, id) => {
          skipTo = Math.max(maxAll, x.lastMax, spanOf(notes.get(id)).lastMax);
          maxMoved = -Infinity;
          mSpan = null;
        };
        for (let k = 0; k < list.length; k++) {
          let x = list[k];
          if (skipTo !== null) {
            if (x.headMin <= skipTo) {
              skipTo = Math.max(skipTo, x.lastMax);
              continue;
            }
            // 重なりが途切れた。ここより前のノートは、ここから先とは重ならない
            maxAll = skipTo;
            skipTo = null;
          }
          const short = x.moved && x.freeze && x.lastMin <= x.headMax;
          if (short || (x.moved && x.headMin <= maxAll)) {
            drop(x.id, short ? t.short : t.overlap);
            dropped++;
            const o = spanOf(notes.get(x.id));
            if (o.headMin <= maxMoved) skipFrom(x, x.id);
            // 元の位置が、並びのこの辺り（次のノートより前）にあれば、この周のうちに数える（鎖のように続く重なりを、1 周で解く）
            else if (o.headBeat <= x.headBeat || (k + 1 < list.length && o.headMax <= list[k + 1].headMin)) maxAll = Math.max(maxAll, o.lastMax);
            continue;
          }
          if (x.headMin <= maxMoved) {
            const m = mSpan;
            drop(m.id, t.overlap);
            dropped++;
            maxAll = Math.max(maxAll, x.lastMax, m.lastMax);
            skipFrom(x, m.id);
            continue;
          }
          maxAll = Math.max(maxAll, x.lastMax);
          if (x.moved && x.lastMax > maxMoved) {
            maxMoved = x.lastMax;
            mSpan = x;
          }
        }
        if (dropped === 0) break;
      }
    }

    const out = [];
    const movedItems = [];
    for (const [id, plan] of plans) {
      const n = notes.get(id);
      const freeze = n.type === 'freeze' && !!n.end;
      const head = plan.head ? { measure: plan.head.measure, n: plan.head.n, d: plan.head.d } : { measure: n.measure, n: n.n, d: n.d };
      const edit = { id: n.id, lane: n.lane, type: n.type, ...head };
      if (freeze) edit.end = plan.end ? { measure: plan.end.measure, n: plan.end.n, d: plan.end.d } : { measure: n.end.measure, n: n.end.n, d: n.end.d };
      out.push(edit);
      const text = [];
      if (plan.head) text.push((freeze ? t.movedHead : t.moved)(t.frames(plan.head.shift)));
      if (plan.end) text.push(t.movedEnd(t.frames(plan.end.shift)));
      movedItems.push({ noteId: id, text: [...text, ...(parts.get(id) ?? [])].join(t.sep) });
    }
    // 動かさなかったノート（まだグリッドに乗っていない）を先に並べる。まだ乗っていないノート（片方だけ動かしたフリーズも）を選ぶ。
    // 次に動かすときは、その中だけを見る
    const left = [];
    for (const n of ctx.chart.notes) {
      if (plans.has(n.id)) continue;
      const why = blocked.get(n.id);
      if (!why && !farIds.has(n.id)) continue;
      left.push({ noteId: n.id, text: [...(why ? [why] : []), ...(parts.get(n.id) ?? [])].join(t.sep) });
    }
    const farCount = left.filter(i => farIds.has(i.noteId) && !blocked.has(i.noteId)).length;
    const summary = [out.length > 0 ? t.movedCount(out.length) : t.nothing];
    if (farCount > 0) summary.push(t.farCount(String(within), farCount));
    if (blocked.size > 0) summary.push(t.blockedCount(blocked.size));
    if (marked > 0) summary.push(t.markedKeep(marked));
    // 数えるのは、ほかに何もしなかったノートだけ（一部を動かした・動かさなかったわけのあるノートは、一覧の行で分かる）
    const keptOnly = [...keptIds].filter(id => !plans.has(id) && !blocked.has(id) && !farIds.has(id)).length;
    if (keptOnly > 0) summary.push(t.keptStd(keptOnly));
    // 書き出すフレームのずらし（blankFrame など）は、もらったフレームから逆に求める（「フリーズの長さをそろえる」と同じ）:
    // どのノートも frame = floor(x + C + 0.5 + 1e-6)。C は幅で分かる
    let lo = -Infinity;
    let hi = Infinity;
    for (const n of ctx.chart.notes) {
      if (typeof n.frame !== 'number') continue;
      const x = xOf(n.beat);
      lo = Math.max(lo, n.frame - 0.5 - EPS - x);
      hi = Math.min(hi, n.frame + 0.5 - EPS - x);
    }
    /** 書き出すフレーム（C の幅で決まらないときは null） */
    const outFrame = beat => {
      if (!(lo <= hi + 1e-7)) return null;
      const x = xOf(beat);
      const a = Math.floor(x + lo + 0.5 + EPS + 1e-9);
      const b = Math.floor(x + hi + 0.5 + EPS - 1e-9);
      return a === b ? a : null;
    };
    let markedFixed = 0;
    let reEven = 0;
    for (const [id, plan] of plans) {
      const n = notes.get(id);
      if (plan.end && plan.end.fromMark) markedFixed++;
      // そろえたフリーズ（終点に印）の始点だけを動かして、書き出す始点のフレームが変わった（＝長さが変わった）もの
      else if (plan.head && !plan.end && n.end && markedOrigin(n.end, sigOf) && outFrame(plan.head.beat) !== n.frame) reEven++;
    }
    if (markedFixed > 0) summary.push(t.markedFixed(markedFixed));
    if (reEven > 0) summary.push(t.reEven(reEven));
    if (markedFixed + reEven > 0) summary.push(t.reEvenHint);
    return {
      notes: out,
      select: farIds.size + blocked.size > 0 ? [...new Set([...left.map(i => i.noteId), ...out.map(n => n.id).filter(id => farIds.has(id))])] : out.length > 0 ? [] : undefined,
      message: out.length > 0 ? t.done(out.length) : t.nothing,
      report: { title: t.fixTitle + ' (1/' + grid + ')', summary, items: [...left, ...movedItems] },
    };
  };

  danoniEditor.registerPlugin({
    id: 'grid-check',
    name: t.name,
    version: '1.1.0',
    description: t.description,
    actions: [
      {
        id: 'check',
        label: t.run,
        params: [
          { id: 'grid', label: t.grid, type: 'number', default: 16, min: 1, max: 192, step: 1 },
          { id: 'ends', label: t.ends, type: 'checkbox', default: true },
        ],
        run: check,
      },
      {
        id: 'fix',
        label: t.fix,
        params: [
          { id: 'grid', label: t.grid, type: 'number', default: 16, min: 1, max: 192, step: 1 },
          { id: 'within', label: t.within, description: t.withinHint, type: 'number', default: 1, min: 0.01, max: 10, step: 0.1 },
          { id: 'ends', label: t.fixEnds, type: 'checkbox', default: true },
        ],
        run: fix,
      },
    ],
  });
})();
