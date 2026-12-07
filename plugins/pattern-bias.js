// Danoni Studio のプラグイン: パターンの偏り
// 選んだレーンの並び（S D F など）を数えて、多い並びを表にし、同じ並びが続く場所を一覧に出します。
// 5key の配置の偏りや、7key の SDF・JKL の 3 レーンの型の偏りを見るのに使います。
(() => {
  const T = {
    ja: {
      name: 'パターンの偏り',
      description: '選んだレーンのパターンを数えて、多いパターンと、同じパターンが続く場所を出します',
      run: '数える',
      lanes: '見るレーン',
      length: 'パターンの長さ（ノートいくつぶん）',
      repeat: '同じパターンが何回続いたら知らせるか',
      windows: 'パターンの数',
      runs: '続く場所',
      colPattern: 'パターン',
      colCount: '回数',
      colRatio: '割合',
    },
    en: {
      name: 'Pattern bias',
      description: 'Counts the note patterns in the chosen lanes and shows the most common ones and the places where one pattern repeats',
      run: 'Count',
      lanes: 'Lanes to look at',
      length: 'Pattern length (in notes)',
      repeat: 'Report a pattern when it repeats this many times',
      windows: 'Patterns counted',
      runs: 'Repeats found',
      colPattern: 'Pattern',
      colCount: 'Count',
      colRatio: 'Share',
    },
    ko: {
      name: '패턴 쏠림',
      description: '고른 레인의 배치 패턴을 세어, 많이 나오는 패턴과 같은 패턴이 이어지는 곳을 보여 줍니다',
      run: '개수 세기',
      lanes: '볼 레인',
      length: '패턴 길이(노트 몇 개분)',
      repeat: '같은 패턴이 몇 번 이어지면 알릴지',
      windows: '패턴 수',
      runs: '이어지는 곳',
      colPattern: '패턴',
      colCount: '횟수',
      colRatio: '비율',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  danoniEditor.registerPlugin({
    id: 'pattern-bias',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [{
      id: 'count',
      label: t.run,
      params: [
        { id: 'lanes', label: t.lanes, type: 'lanes', default: 'selection' },
        { id: 'length', label: t.length, type: 'number', default: 4, min: 2, max: 12, step: 1 },
        { id: 'repeat', label: t.repeat, type: 'number', default: 3, min: 2, max: 50, step: 1 },
      ],
      run(ctx) {
        const lanes = ctx.params.lanes;
        const len = Math.round(ctx.params.length);
        const name = l => ctx.keyMode.keyLabels[l] || String(l + 1);
        // 同じフレームのノートを 1 歩にまとめる（同時押しは SD のように並べる）
        const steps = [];
        for (const n of ctx.chart.notes) {
          if ((ctx.selection && !n.selected) || !lanes.includes(n.lane)) continue;
          const last = steps[steps.length - 1];
          if (last && last.frame === n.frame) last.lanes.push(n.lane);
          else steps.push({ frame: n.frame, id: n.id, lanes: [n.lane] });
        }
        const keys = steps.map(s => s.lanes.sort((a, b) => a - b).map(name).join(''));
        // 長さ len の並びを、1 歩ずつずらしながら数える
        const windows = [];
        const counts = new Map();
        for (let i = 0; i + len <= keys.length; i++) {
          const key = keys.slice(i, i + len).join(' ');
          windows.push(key);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
        const rows = [...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 30)
          .map(e => [e[0], e[1], ((e[1] * 100) / windows.length).toFixed(1) + '%']);
        // 同じ並びが、間を空けずに続く場所を探す
        const items = [];
        for (let i = 0; i < windows.length; ) {
          let run = 1;
          while (i + run * len < windows.length && windows[i + run * len] === windows[i]) run++;
          if (run >= ctx.params.repeat) {
            items.push({ noteId: steps[i].id, text: windows[i] + ' x ' + run });
            i += run * len;
          } else {
            i++;
          }
        }
        return {
          report: {
            title: t.name,
            summary: [t.windows + ': ' + windows.length + ' / ' + t.runs + ': ' + items.length],
            table: { columns: [t.colPattern, t.colCount, t.colRatio], rows },
            items,
          },
        };
      },
    }],
  });
})();
