// Danoni Studio のプラグイン: 反転
// 選んだノート（選んでいなければ全部）を、選んだレーンの中で左右に反転します。
// レーンを選ぶと、その中だけで反転します（11key の 7key 部だけ、など）。
(() => {
  const T = {
    ja: {
      name: '反転',
      description: '選んだノート（選んでいなければ全部）を、選んだレーンの中で左右に反転します',
      run: '反転する',
      lanes: '反転するレーン',
      xmirror: 'X-Mirror（真ん中の 2 つだけ、さらに入れ替える）',
      xNone: '選んだレーンの数では X-Mirror の入れ替えがありません（4・5・6・7 のどれかの倍数のときだけ）。結果はふつうの反転と同じです',
    },
    en: {
      name: 'Mirror',
      description: 'Flips the selected notes (all notes if none are selected) left to right within the chosen lanes',
      run: 'Mirror',
      lanes: 'Lanes to mirror',
      xmirror: 'X-Mirror (also swap the two middle lanes)',
      xNone: 'X-Mirror has nothing to swap for the number of lanes chosen (it needs a multiple of 4, 5, 6 or 7). The result is the same as a plain mirror',
    },
    ko: {
      name: '반전',
      description: '선택한 노트(선택하지 않았으면 전체)를 고른 레인 안에서 좌우로 반전합니다',
      run: '반전하기',
      lanes: '반전할 레인',
      xmirror: 'X-Mirror(가운데 두 레인만 한 번 더 바꾸기)',
      xNone: '고른 레인 수에서는 X-Mirror에서 서로 바꿀 레인이 없습니다(4, 5, 6, 7 중 하나의 배수일 때만 바뀝니다). 결과는 일반 반전과 같습니다',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  danoniEditor.registerPlugin({
    id: 'mirror',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [{
      id: 'mirror',
      label: t.run,
      params: [
        { id: 'lanes', label: t.lanes, type: 'lanes', default: 'all' },
        { id: 'xmirror', label: t.xmirror, type: 'checkbox', default: false },
      ],
      run(ctx) {
        // 対象のレーンを、画面に並んでいる順（左から）に並べる
        const lanes = ctx.keyMode.order.filter(l => ctx.params.lanes.includes(l));
        const flipped = lanes.slice().reverse();
        let swapped = false;
        if (ctx.params.xmirror) {
          // 本体の X-Mirror と同じ: レーンの数が 4・5・6・7 の倍数のとき、まとまりごとに真ん中の 2 つを入れ替える
          for (const size of [4, 5, 6, 7]) {
            if (flipped.length % size !== 0) continue;
            for (let k = 0; k < flipped.length / size; k++) {
              const a = Math.floor(size * (k + 0.5) - 1);
              const b = Math.ceil(size * (k + 0.5));
              const tmp = flipped[a];
              flipped[a] = flipped[b];
              flipped[b] = tmp;
              swapped = true;
            }
          }
        }
        const targets = ctx.chart.notes.filter(n => (ctx.selection ? n.selected : true) && lanes.includes(n.lane));
        // もらったノートを写して、レーンだけ変えて返す（id が同じなので、そのノートが書き換わる）
        const result = { notes: targets.map(n => ({ ...n, lane: flipped[lanes.indexOf(n.lane)] })) };
        // X-Mirror を選んだのに入れ替えが無かったときは、黙ってふつうの反転にせず、知らせる
        if (ctx.params.xmirror && !swapped) result.message = t.xNone;
        return result;
      },
    }],
  });
})();
