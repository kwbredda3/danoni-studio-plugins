// Danoni Studio のプラグイン: 二次元同時押しカウント
// 上の段と下の段を同時に押す組み合わせを、組み合わせごとに数えます。
// 11L 用: WE3R のうち 1 つ以上と、SDF のうち 1 つ以上の同時押し（段のレーンは、欄で変えられる）。
// ほかのキーモードは、レーンの並びが違う（11key・11W は、はじめの 7 つが下の段）ので、対応を 11L に限っている。
(() => {
  const T = {
    ja: {
      name: '二次元同時押しカウント',
      description: '上の段と下の段を同時に押す組み合わせを、組み合わせごとに数えます（11L の WE3R と SDF など）',
      run: '数える',
      upper: '上の段のレーン',
      lower: '下の段のレーン',
      total: '合計',
      colCombo: '組み合わせ',
      colCount: '回数',
    },
    en: {
      name: '2D chord count',
      description: 'Counts chords that hit both the upper row and the lower row at the same time, by combination (for example, WE3R with SDF on 11L)',
      run: 'Count',
      upper: 'Upper row lanes',
      lower: 'Lower row lanes',
      total: 'Total',
      colCombo: 'Combination',
      colCount: 'Count',
    },
    ko: {
      name: '2차원 동시 누름 카운트',
      description: '윗줄과 아랫줄을 동시에 누르는 조합을 조합별로 셉니다(11L의 WE3R과 SDF 등)',
      run: '개수 세기',
      upper: '윗줄 레인',
      lower: '아랫줄 레인',
      total: '합계',
      colCombo: '조합',
      colCount: '횟수',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  danoniEditor.registerPlugin({
    id: 'chords-2d',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    keyModes: ['11L'],
    actions: [{
      id: 'count',
      label: t.run,
      params: [
        { id: 'upper', label: t.upper, type: 'lanes', default: [0, 1, 2, 3] },
        { id: 'lower', label: t.lower, type: 'lanes', default: [4, 5, 6] },
      ],
      run(ctx) {
        const name = l => ctx.keyMode.keyLabels[l] || String(l + 1);
        // 同じフレームで始まるノートをまとめる（フリーズは、押し始めだけを数える）
        const byFrame = new Map();
        for (const n of ctx.chart.notes) {
          if (ctx.selection && !n.selected) continue;
          if (!byFrame.has(n.frame)) byFrame.set(n.frame, []);
          byFrame.get(n.frame).push(n);
        }
        const counts = new Map();
        const items = [];
        for (const notes of byFrame.values()) {
          const up = notes.filter(n => ctx.params.upper.includes(n.lane));
          const low = notes.filter(n => ctx.params.lower.includes(n.lane));
          // 上の段が 1 つ以上、下の段も 1 つ以上あるときだけ数える
          if (up.length === 0 || low.length === 0) continue;
          const key = up.map(n => name(n.lane)).join('') + ' + ' + low.map(n => name(n.lane)).join('');
          counts.set(key, (counts.get(key) || 0) + 1);
          items.push({ noteId: up[0].id, text: key });
        }
        return {
          report: {
            title: t.name,
            summary: [t.total + ': ' + items.length],
            table: { columns: [t.colCombo, t.colCount], rows: [...counts.entries()].sort((a, b) => b[1] - a[1]) },
            items,
          },
        };
      },
    }],
  });
})();
