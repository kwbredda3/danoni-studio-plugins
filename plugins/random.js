// Danoni Studio のプラグイン: ランダム
// 選んだノート（選んでいなければ全部）を、選んだレーンの中でランダムに置き直します。
// Random（レーンごと入れ替える）・S-Random（1 つずつ置き直す）・Scatter（近いノートを同じレーンに置かない）。
(() => {
  const T = {
    ja: {
      name: 'ランダム',
      description: '選んだノート（選んでいなければ全部）を、選んだレーンの中でランダムに置き直します。押すたびに結果が変わります',
      run: '置き直す',
      mode: '種類',
      random: 'Random（レーンごと入れ替える）',
      srandom: 'S-Random（ノートを 1 つずつ置き直す）',
      scatter: 'Scatter（S-Random で、近いノートを同じレーンに置かない）',
      lanes: '対象のレーン',
      noSpace: '置き直せる場所が見つかりませんでした。選ぶ範囲かレーンを変えてみてください',
    },
    en: {
      name: 'Random',
      description: 'Shuffles the selected notes (all notes if none are selected) within the chosen lanes. The result is different every time you press the button',
      run: 'Shuffle',
      mode: 'Type',
      random: 'Random (swap whole lanes)',
      srandom: 'S-Random (move notes one by one)',
      scatter: 'Scatter (S-Random that keeps nearby notes off the same lane)',
      lanes: 'Lanes to use',
      noSpace: 'No place was found to put the notes. Try a different range or different lanes',
    },
    ko: {
      name: '랜덤',
      description: '선택한 노트(선택하지 않았으면 전체)를 고른 레인 안에서 무작위로 다시 배치합니다. 누를 때마다 결과가 달라집니다',
      run: '다시 배치',
      mode: '종류',
      random: 'Random(레인 단위로 바꾸기)',
      srandom: 'S-Random(노트를 하나씩 다시 배치)',
      scatter: 'Scatter(S-Random + 가까운 노트는 같은 레인에 두지 않기)',
      lanes: '대상 레인',
      noSpace: '다시 배치할 자리를 찾지 못했습니다. 선택 범위나 레인을 바꿔 보세요',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  danoniEditor.registerPlugin({
    id: 'random',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [{
      id: 'shuffle',
      label: t.run,
      params: [
        { id: 'mode', label: t.mode, type: 'select', default: 'random', options: [
          { value: 'random', label: t.random },
          { value: 'srandom', label: t.srandom },
          { value: 'scatter', label: t.scatter },
        ] },
        { id: 'lanes', label: t.lanes, type: 'lanes', default: 'selection' },
      ],
      run(ctx) {
        const lanes = ctx.params.lanes;
        const isTarget = n => (ctx.selection ? n.selected : true) && lanes.includes(n.lane);
        const targets = ctx.chart.notes.filter(isTarget);
        if (targets.length === 0) return { notes: [] };
        const span = n => [n.frame, n.end ? n.end.frame : n.frame];
        // 動かさないノート（対象のレーンにある、選んでいないノート）は、先に置いてあるものとして避ける
        const fixed = ctx.chart.notes.filter(n => lanes.includes(n.lane) && !isTarget(n));

        if (ctx.params.mode === 'random') {
          // レーンの対応表を作る（並びをかき混ぜる）。動かさないノートと重なる並び・どのノートも動かない並びは捨てて、作り直す
          const fixedIn = {};
          lanes.forEach(l => { fixedIn[l] = fixed.filter(n => n.lane === l).map(span); });
          const hits = (lane, n) => {
            const s = span(n);
            return fixedIn[lane].some(p => s[0] <= p[1] && p[0] <= s[1]);
          };
          for (let attempt = 0; attempt < 200; attempt++) {
            const to = lanes.slice();
            for (let i = to.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              const tmp = to[i];
              to[i] = to[j];
              to[j] = tmp;
            }
            const laneOf = n => to[lanes.indexOf(n.lane)];
            if (targets.every(n => laneOf(n) === n.lane)) continue;
            if (targets.some(n => hits(laneOf(n), n))) continue;
            return { notes: targets.map(n => ({ ...n, lane: laneOf(n) })) };
          }
          throw new Error(t.noSpace);
        }

        // S-Random・Scatter: フリーズを先に、そのあと単押しを、空いているレーンへ 1 つずつ置く
        const near = ctx.params.mode === 'scatter' ? 10 : 0; // このフレーム数より近いノートは、同じレーンに置かない
        const order = targets.filter(n => n.type === 'freeze').concat(targets.filter(n => n.type !== 'freeze'));
        // 置けなくなったら、はじめからやり直す（置く順とレーンの選び方で、行き止まりになることがある）
        for (let attempt = 0; attempt < 200; attempt++) {
          const placed = {};
          lanes.forEach(l => { placed[l] = fixed.filter(n => n.lane === l).map(span); });
          const free = (lane, s, margin) => placed[lane].every(p => s[1] + margin < p[0] || s[0] - margin > p[1]);
          const result = [];
          let ok = true;
          for (const n of order) {
            const s = span(n);
            let spaces = near > 0 ? lanes.filter(l => free(l, s, near)) : [];
            if (spaces.length === 0) spaces = lanes.filter(l => free(l, s, 0));
            if (spaces.length === 0) {
              ok = false;
              break;
            }
            const lane = spaces[Math.floor(Math.random() * spaces.length)];
            placed[lane].push(s);
            result.push({ ...n, lane });
          }
          if (ok) return { notes: result };
        }
        throw new Error(t.noSpace);
      },
    }],
  });
})();
