// Danoni Studio のプラグイン: フリーズの長さをそろえる
// 同じ BPM・同じ音価（グリッドで見て同じ長さ）のフリーズは、書き出すフレームに丸めるときに、長さが 1 フレームずれることがあります
// （BPM 120・60fps の 16 分は 7.5 フレームなので、7 と 8 が混ざる）。これを、どちらかにそろえます。
//
// しくみ: 始点は動かしません。終点を、1 フレームぶんだけグリッドから外して置きます（エディタが位置からフレームを決めるので、
// 長さを変えるには終点の位置を動かすしかありません）。外して置いた終点の位置には、「元の終点から 192 分でいくつ離れたか」を
// 覚えさせてあるので、もう一度動かしても、コピーして貼り付けても、あとで BPM を変えても、元の音価を読み取れます。
(() => {
  const T = {
    ja: {
      name: 'フリーズの長さをそろえる',
      description:
        '同じ BPM・同じ音価のフリーズで、書き出すフレームの長さが 1 フレームずれているものをそろえます。伸ばしてそろえ、次のノートに重なるときは縮めてそろえます',
      run: 'そろえる',
      max: 'そろえる最大の音価（4 なら 4 分音符まで）',
      maxHint: 'これより長いフリーズは、そのままにします',
      mode: 'そろえ方',
      modeHint: '始点は動かしません。終点を 1 フレームぶんだけグリッドから外して置きます',
      auto: '長いほうにそろえる（重なるときは短いほうに）',
      long: '長いほうにそろえる',
      short: '短いほうにそろえる',
      targets: n => '見たフリーズ: ' + n + ' 個',
      changed: (n, a, b) => 'そろえたフリーズ: ' + n + ' 個（伸ばした ' + a + '・縮めた ' + b + '）',
      warned: n => 'そろえられなかったフリーズ: ' + n + ' 個（下の一覧）',
      skipped: n => '見なかったフリーズ: ' + n + ' 個（下の一覧）',
      colBpm: 'BPM',
      colValue: '音価',
      colFrames: '長さ（フレーム）',
      colCount: 'そろえた数',
      zero: '縮めると長さが 0 フレームになるので、そろえていません',
      blocked: '伸ばすと次のノートに重なるので、そのままにしました',
      cannot: '終点の位置を決められなかったので、そのままにしました',
      offGrid: '始点か終点が 192 分のグリッドに無いので、見ていません',
      bpmChange: 'フリーズの途中で BPM が変わるので、見ていません',
      mismatch: 'フレームの計算がエディタと合わないので、何もしていません',
      done: n => n + ' 個のフリーズの長さをそろえました',
      nothing: 'そろえるフリーズはありません',
      nothingWarn: 'そろえたフリーズはありません（一覧を見てください）',
    },
    en: {
      name: 'Even out freeze lengths',
      description:
        'Evens out the exported lengths of freezes that have the same BPM and the same note value but differ by 1 frame. Freezes are lengthened to match; if that would overlap the next note, they are shortened instead',
      run: 'Even out',
      max: 'Longest note value to even out (4 means up to quarter notes)',
      maxHint: 'Freezes longer than this are left as they are',
      mode: 'How to even out',
      modeHint: 'The start is not moved. The end is placed off the grid by 1 frame',
      auto: 'Match the longer length (the shorter if it would overlap)',
      long: 'Match the longer length',
      short: 'Match the shorter length',
      targets: n => 'Freezes checked: ' + n,
      changed: (n, a, b) => 'Freezes evened out: ' + n + ' (lengthened ' + a + ', shortened ' + b + ')',
      warned: n => 'Freezes that could not be evened out: ' + n + ' (see the list below)',
      skipped: n => 'Freezes not checked: ' + n + ' (see the list below)',
      colBpm: 'BPM',
      colValue: 'Note value',
      colFrames: 'Length (frames)',
      colCount: 'Evened out',
      zero: 'Not evened out, because shortening would make the length 0 frames',
      blocked: 'Left as it is, because lengthening it would overlap the next note',
      cannot: 'Left as it is, because a position for the end could not be found',
      offGrid: 'Not checked, because the start or the end is off the 1/192 grid',
      bpmChange: 'Not checked, because the BPM changes in the middle of the freeze',
      mismatch: 'Nothing was done, because the frame calculation does not match the editor\'s',
      done: n => 'Evened out the lengths of ' + n + ' freeze(s)',
      nothing: 'There are no freezes to even out',
      nothingWarn: 'No freezes were evened out (see the list)',
    },
    ko: {
      name: '프리즈 길이 맞추기',
      description:
        'BPM과 음가가 같은 프리즈 중에서, 내보낼 때 프레임 길이가 1프레임 어긋나는 것을 맞춥니다. 늘려서 맞추고, 다음 노트와 겹칠 때는 줄여서 맞춥니다',
      run: '맞추기',
      max: '맞출 가장 긴 음가(4면 4분음표까지)',
      maxHint: '이보다 긴 프리즈는 그대로 둡니다',
      mode: '맞추는 방법',
      modeHint: '시작점은 옮기지 않습니다. 끝점을 1프레임만큼 그리드에서 벗어나게 놓습니다',
      auto: '긴 쪽에 맞추기(겹칠 때는 짧은 쪽에)',
      long: '긴 쪽에 맞추기',
      short: '짧은 쪽에 맞추기',
      targets: n => '확인한 프리즈: ' + n + '개',
      changed: (n, a, b) => '맞춘 프리즈: ' + n + '개(늘림 ' + a + ', 줄임 ' + b + ')',
      warned: n => '맞추지 못한 프리즈: ' + n + '개(아래 목록)',
      skipped: n => '확인하지 않은 프리즈: ' + n + '개(아래 목록)',
      colBpm: 'BPM',
      colValue: '음가',
      colFrames: '길이(프레임)',
      colCount: '맞춘 수',
      zero: '줄이면 길이가 0프레임이 되므로 맞추지 않았습니다',
      blocked: '늘리면 다음 노트와 겹치므로 그대로 두었습니다',
      cannot: '끝점의 위치를 정하지 못해 그대로 두었습니다',
      offGrid: '시작점이나 끝점이 192분 그리드에 맞지 않아 확인하지 않았습니다',
      bpmChange: '프리즈 도중에 BPM이 바뀌므로 확인하지 않았습니다',
      mismatch: '프레임 계산이 에디터와 맞지 않아 아무것도 하지 않았습니다',
      done: n => n + '개의 프리즈 길이를 맞췄습니다',
      nothing: '맞출 프리즈가 없습니다',
      nothingWarn: '맞춘 프리즈가 없습니다(목록을 확인해 주세요)',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  /** 音価を読むグリッド（全音符を 192 に分ける） */
  const GRID = 192;
  /** 192 分 1 つを、さらに分ける数。外して置く終点は、この細かさの位置に置く */
  const FINE = 65536;
  /** 外して置く終点の分母（全音符を、この数に分ける。エディタの上限は 10 億） */
  const DEN = GRID * FINE;
  /**
   * 外して置いた終点の位置の番号（全音符を DEN に分けて数える）を、これで割った余りが印。
   * 印 = 2 ×（元の終点から、192 分でいくつ後ろの区切りにいるか。前なら負。MARK / 2 で割った余り）+ 1。
   * 奇数なので、グリッドの位置（余り 0）と取り違えない。離れた数を覚えるので、フリーズごと動かしても読める
   */
  const MARK = 256;
  /** エディタの丸め: フレーム = floor(x + 0.5 + 1e-6) */
  const EPS = 1e-6;
  /** フレームの境から、これだけ内側に置く（計算の誤差で、隣のフレームへ落ちないように） */
  const MARGIN = 0.02;

  const gcd = (a, b) => {
    while (b) [a, b] = [b, a % b];
    return a;
  };
  const mod = (a, m) => ((a % m) + m) % m;

  /** 拍 ⇔ フレームの小数（丸める前。書き出しのずらしは入っていない） */
  const makeTime = timeline => {
    const src = timeline.bpms.slice().sort((a, b) => a.beat - b.beat);
    const marks = [];
    let sec = 0;
    src.forEach((m, i) => {
      if (i > 0) sec += ((m.beat - src[i - 1].beat) * 60) / src[i - 1].bpm;
      marks.push({ beat: m.beat, bpm: m.bpm, sec });
    });
    const markAt = beat => {
      let m = marks[0];
      for (const k of marks) {
        if (k.beat <= beat + 4e-12) m = k;
        else break;
      }
      return m;
    };
    const xOf = beat => {
      const m = markAt(beat);
      return (m.sec + ((beat - m.beat) * 60) / m.bpm) * timeline.fps;
    };
    const beatOfX = x => {
      const s = x / timeline.fps;
      let m = marks[0];
      for (const k of marks) {
        if (k.sec <= s) m = k;
        else break;
      }
      return m.beat + ((s - m.sec) * m.bpm) / 60;
    };
    return { marks, markAt, xOf, beatOfX };
  };

  /** 小節の頭の番号（曲の頭から、192 分で数える）。192 分に乗らない拍子なら null */
  const headIndex = p => {
    const v = (p.beat / 4 - p.n / p.d) * GRID;
    const r = Math.round(v);
    return Math.abs(v - r) < 1e-6 ? r : null;
  };
  /** 位置の番号（曲の頭から、全音符を den に分けて数える）。その細かさに乗っていなければ null */
  const indexOf = (p, den) => {
    const head = headIndex(p);
    if (head === null) return null;
    const g = gcd(p.n, p.d) || 1;
    const d = p.d / g;
    if (den % d !== 0) return null;
    return head * (den / GRID) + (p.n / g) * (den / d);
  };

  const run = ctx => {
    const time = makeTime(ctx.timeline);
    const notes = ctx.chart.notes;
    const endFrameOf = n => (n.end && typeof n.end.frame === 'number' ? n.end.frame : n.endFrame);

    // 書き出しのずらし（blankFrame など）は、もらったフレームから逆に求める: どのノートも、frame = floor(x + C + 0.5 + 1e-6)。
    // C は幅で分かる（lo 以上・hi 未満）。置く位置は、この幅のどの C でも同じフレームになる所を選ぶ
    let lo = -Infinity;
    let hi = Infinity;
    const see = (beat, frame) => {
      const x = time.xOf(beat);
      lo = Math.max(lo, frame - 0.5 - EPS - x);
      hi = Math.min(hi, frame + 0.5 - EPS - x);
    };
    for (const n of notes) {
      see(n.beat, n.frame);
      if (n.type === 'freeze' && n.end) see(n.end.beat, endFrameOf(n));
    }
    if (lo > hi + 1e-7) return { message: t.mismatch };
    if (lo > hi) lo = hi = (lo + hi) / 2;
    /** その拍の、書き出すフレーム。C の幅で決まらないときは null */
    const outFrame = beat => {
      const x = time.xOf(beat);
      const a = Math.floor(x + lo + 0.5 + EPS + 1e-9);
      const b = Math.floor(x + hi + 0.5 + EPS - 1e-9);
      return a === b ? a : null;
    };
    // エディタは、結果を受け取るときに、ずらしを入れないフレームで「長さがある・次のノートに重ならない」を確かめる
    const rawMin = beat => Math.floor(time.xOf(beat) + 0.5 + EPS - 1e-7);
    const rawMax = beat => Math.floor(time.xOf(beat) + 0.5 + EPS + 1e-7);

    // レーンごとの前後のノート
    const byLane = new Map();
    for (const n of notes) {
      if (!byLane.has(n.lane)) byLane.set(n.lane, []);
      byLane.get(n.lane).push(n);
    }
    // 次のノートと、前にあるノートの終わりのうち、いちばん後ろのもの（取り込んだ譜面などでは、長いフリーズの中に別のノートが入っていることがある）
    const around = new Map();
    for (const list of byLane.values()) {
      list.sort((a, b) => a.frame - b.frame || a.beat - b.beat);
      let lastBeat = null;
      list.forEach((n, i) => {
        around.set(n.id, { next: i < list.length - 1 ? list[i + 1] : null, prevLastBeat: lastBeat });
        const end = n.type === 'freeze' && n.end ? n.end.beat : n.beat;
        if (lastBeat === null || end > lastBeat) lastBeat = end;
      });
    }
    const neighbors = n => around.get(n.id);

    /** 外して置いた終点から、元の終点（192 分の番号）を読む。このプラグインの置いた位置でなければ null */
    const unmark = end => {
      const fine = indexOf(end, DEN);
      if (fine === null) return null;
      const code = mod(fine, MARK);
      // 印は奇数
      if (code % 2 === 0) return null;
      const half = MARK / 2;
      const steps = (code - 1) / 2;
      // 離れた数は、−half/2 以上・half/2 未満（1 フレームが 192 分でいくつぶんでも、2 フレームはこの中に収まる）
      return Math.floor(fine / FINE) - (steps >= half / 2 ? steps - half : steps);
    };

    const maxValue = Math.max(1, Number(ctx.params.max) || 4);
    const maxLen = GRID / maxValue;
    const mode = ['auto', 'long', 'short'].includes(ctx.params.mode) ? ctx.params.mode : 'auto';
    const picked = n => !ctx.selection || n.selected;

    const items = [];
    let skipped = 0;
    const skip = (n, text) => {
      skipped++;
      items.push({ noteId: n.id, text });
    };

    // フリーズを、BPM と音価（192 分で数えた長さ）で分ける
    const groups = new Map();
    let targets = 0;
    for (const n of notes) {
      if (n.type !== 'freeze' || !n.end || !picked(n)) continue;
      const a0 = indexOf(n, GRID);
      const a1 = a0 === null ? null : (indexOf(n.end, GRID) ?? unmark(n.end));
      if (a0 === null || a1 === null || a1 <= a0) {
        // 192 分に乗っていないフリーズは、音価が読めない
        if (((n.end.beat - n.beat) / 4) * GRID <= maxLen + 1e-6) skip(n, t.offGrid);
        continue;
      }
      const len = a1 - a0;
      if (len > maxLen + 1e-9) continue;
      const bpm = time.markAt(n.beat).bpm;
      const endBeat = (a1 / GRID) * 4;
      if (time.marks.some(m => m.beat > n.beat + 1e-9 && m.beat < endBeat - 1e-9 && m.bpm !== bpm)) {
        skip(n, t.bpmChange);
        continue;
      }
      targets++;
      const key = bpm + '|' + len;
      if (!groups.has(key)) groups.set(key, { bpm, len, members: [] });
      groups.get(key).members.push({ note: n, a0, a1, cur: endFrameOf(n) - n.frame });
    }

    /** 伸ばした先（終点のフレーム g）が、同じレーンの次のノートに重なるか */
    const hitsNext = (n, g) => {
      const { next } = neighbors(n);
      return !!next && next.frame <= g;
    };

    /** 終点のフレームが g になる終点の位置（小節は始点の小節。n/d は、その頭からの距離）。決められなければ null */
    const placeEnd = (m, g) => {
      const n = m.note;
      const head = headIndex(n);
      const { next, prevLastBeat } = neighbors(n);
      // エディタは、書き換えたノートが前のノートに重なっていると、結果を丸ごと断る（ずらしを入れないフレームで見る）。そういうフリーズは触らない
      if (prevLastBeat !== null && rawMax(prevLastBeat) >= rawMin(n.beat)) return null;
      // グリッドの位置のままで、そのフレームになるなら、グリッドに置く
      const nominalBeat = (m.a1 / GRID) * 4;
      if (outFrame(nominalBeat) === g && rawMin(nominalBeat) > rawMax(n.beat) && !(next && rawMin(next.beat) <= rawMax(nominalBeat))) {
        return { measure: n.measure, n: m.a1 - head, d: GRID };
      }
      // 終点の x（丸める前のフレーム）の幅:
      // 書き出すフレームが g（x + C が g − 0.5 以上・g + 0.5 未満。C のどの値でも）
      let from = g - 0.5 - EPS - lo + MARGIN;
      let to = g + 0.5 - EPS - hi - MARGIN;
      // ずらしを入れないフレームでも、長さがあり、次のノートに重ならない（エディタの確かめ）
      from = Math.max(from, rawMax(n.beat) + 0.5 + MARGIN);
      if (next) to = Math.min(to, rawMin(next.beat) - 0.5 - MARGIN);
      if (!(from < to)) return null;
      // 幅のまん中にいちばん近い、印つきの位置に置く。印は、元の終点から 192 分でいくつ後ろの区切りにいるか
      const want = (time.beatOfX((from + to) / 2) / 4) * DEN;
      let fine = null;
      for (const steps of [Math.floor(want / FINE) - m.a1, Math.floor(want / FINE) - m.a1 - 1, Math.floor(want / FINE) - m.a1 + 1]) {
        if (steps < -MARK / 4 || steps >= MARK / 4) continue;
        const code = 2 * mod(steps, MARK / 2) + 1;
        // その区切り（192 分 1 つぶん）の中で、まん中にいちばん近い位置
        const base = (m.a1 + steps) * FINE;
        const k = Math.min(FINE / MARK - 1, Math.max(0, Math.round((want - base - code) / MARK)));
        const at = base + k * MARK + code;
        if (fine === null || Math.abs(at - want) < Math.abs(fine - want)) fine = at;
      }
      if (fine === null) return null;
      const x = time.xOf((fine / DEN) * 4);
      if (x < from || x > to) return null;
      const out = { measure: n.measure, n: fine - head * FINE, d: DEN };
      return out.n > 0 && out.n / out.d <= 1000 ? out : null;
    };

    const edits = [];
    const rows = [];
    let longer = 0;
    let shorter = 0;
    let warned = 0;
    const warn = (n, text) => {
      warned++;
      items.push({ noteId: n.id, text });
    };
    const valueText = len => {
      const g = gcd(len, GRID);
      return len / g + '/' + GRID / g;
    };
    const list = [...groups.values()].sort((a, b) => a.bpm - b.bpm || a.len - b.len);
    for (const group of list) {
      const { members } = group;
      if (members.every(m => m.cur === members[0].cur)) continue;
      // 丸める前の長さ L。フレームの長さは、L を切り捨てた数か、切り上げた数
      const exact = (((group.len / GRID) * 240) / group.bpm) * ctx.timeline.fps;
      const short = Math.floor(exact + 1e-9);
      const long = Math.ceil(exact - 1e-9);
      let target = mode === 'short' ? short : long;
      // 伸ばすと次のノートに重なるフリーズ
      const stuck = mode === 'auto' ? members.filter(m => m.cur < long && hitsNext(m.note, m.note.frame + long)) : [];
      if (stuck.length > 0) target = short;
      if (target <= 0) {
        for (const m of members) {
          if (m.cur !== target) warn(m.note, t.zero);
          else if (stuck.includes(m)) warn(m.note, t.blocked);
        }
        continue;
      }
      let count = 0;
      for (const m of members) {
        if (m.cur === target) continue;
        const g = m.note.frame + target;
        if (target > m.cur && hitsNext(m.note, g)) {
          warn(m.note, t.blocked);
          continue;
        }
        const end = placeEnd(m, g);
        if (!end) {
          warn(m.note, t.cannot);
          continue;
        }
        edits.push({ id: m.note.id, lane: m.note.lane, type: 'freeze', measure: m.note.measure, n: m.note.n, d: m.note.d, end });
        if (target > m.cur) longer++;
        else shorter++;
        count++;
      }
      if (count > 0) rows.push([String(group.bpm), valueText(group.len), String(target), count]);
    }

    const summary = [t.targets(targets), t.changed(edits.length, longer, shorter)];
    if (warned > 0) summary.push(t.warned(warned));
    if (skipped > 0) summary.push(t.skipped(skipped));
    return {
      notes: edits.length > 0 ? edits : undefined,
      message: edits.length > 0 ? t.done(edits.length) : items.length > 0 ? t.nothingWarn : t.nothing,
      report: {
        title: t.name,
        summary,
        table: rows.length > 0 ? { columns: [t.colBpm, t.colValue, t.colFrames, t.colCount], rows } : undefined,
        items,
      },
    };
  };

  danoniEditor.registerPlugin({
    id: 'freeze-length',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [{
      id: 'align',
      label: t.run,
      params: [
        { id: 'max', label: t.max, type: 'number', default: 4, min: 1, max: 192, step: 1, description: t.maxHint },
        {
          id: 'mode',
          label: t.mode,
          type: 'select',
          default: 'auto',
          description: t.modeHint,
          options: [
            { value: 'auto', label: t.auto },
            { value: 'long', label: t.long },
            { value: 'short', label: t.short },
          ],
        },
      ],
      run,
    }],
  });
})();
