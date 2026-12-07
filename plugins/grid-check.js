// Danoni Studio のプラグイン: グリッドのチェック
// 指定したグリッド（16 分など）に乗っていないノートを探して、一覧に出し、選びます。
(() => {
  const T = {
    ja: {
      name: 'グリッドのチェック',
      description: '指定したグリッドに乗っていないノートを探して、選びます',
      run: 'チェックする',
      grid: 'グリッド（16 なら 16 分）',
      ends: 'フリーズの終点も見る',
      at: d => d + ' 分の位置',
      endAt: d => '終点が ' + d + ' 分の位置',
      none: '乗っていないノートはありません',
      found: '乗っていないノート',
    },
    en: {
      name: 'Grid check',
      description: 'Finds the notes that are off the given grid and selects them',
      run: 'Check',
      grid: 'Grid (16 means 16th notes)',
      ends: 'Also check where freezes end',
      at: d => 'on the 1/' + d + ' grid',
      endAt: d => 'ends on the 1/' + d + ' grid',
      none: 'No notes are off the grid',
      found: 'Notes off the grid',
    },
    ko: {
      name: '그리드 체크',
      description: '지정한 그리드에 맞지 않는 노트를 찾아서 선택합니다',
      run: '체크하기',
      grid: '그리드(16이면 16분)',
      ends: '프리즈의 끝점도 보기',
      at: d => d + '분 위치',
      endAt: d => '끝점이 ' + d + '분 위치',
      none: '그리드에 맞지 않는 노트가 없습니다',
      found: '그리드에 맞지 않는 노트',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  danoniEditor.registerPlugin({
    id: 'grid-check',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [{
      id: 'check',
      label: t.run,
      params: [
        { id: 'grid', label: t.grid, type: 'number', default: 16, min: 1, max: 192, step: 1 },
        { id: 'ends', label: t.ends, type: 'checkbox', default: true },
      ],
      run(ctx) {
        const grid = Math.round(ctx.params.grid);
        // 位置は、小節の頭からの距離 n/d（全音符を 1 とする分数）。グリッドに乗る ＝ n × grid が d で割り切れる
        const off = p => (p.n * grid) % p.d !== 0;
        const items = [];
        for (const n of ctx.chart.notes) {
          if (ctx.selection && !n.selected) continue;
          // 行には、そのノートがどの細かさのグリッドの位置にあるかを書く（位置そのものは、エディタが行の頭に出す）
          if (off(n)) items.push({ noteId: n.id, text: t.at(n.d) });
          else if (ctx.params.ends && n.end && off(n.end)) items.push({ noteId: n.id, text: t.endAt(n.end.d) });
        }
        return {
          // 見つかったノートを選ぶ（見つからなければ、選択は変えない）
          select: items.length > 0 ? items.map(i => i.noteId) : undefined,
          report: {
            title: t.name + ' (1/' + grid + ')',
            summary: [items.length === 0 ? t.none : t.found + ': ' + items.length],
            items,
          },
        };
      },
    }],
  });
})();
