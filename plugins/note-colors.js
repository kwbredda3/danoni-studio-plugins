// Danoni Studio のプラグイン: 音符の細かさで色分け
// ノートを、何分に乗っているかで色分けして見せます（DDR の「NOTE」のような見せ方）。
// 変わるのはエディタの譜面の見た目だけです。色変化は付けず、作品にも、書き出しにも入りません。
//
// 返すのは、ノートごとの色ではなく「何分を何色で見せるか」の決まりです。エディタが描くたびに当てはめるので、
// ノートを置いたり動かしたりしても、もう一度押さずに色が付いて変わります。上から順に見て、はじめに乗った段の色になります。
(() => {
  const T = {
    ja: {
      name: '音符の細かさで色分け',
      description: 'ノートを、4分・8分・16分など、乗っている位置の細かさで色分けして見せます（DDR の「NOTE」のような見せ方）。変わるのはエディタの譜面の見た目だけで、作品の色や書き出しは変わりません',
      run: '色分けする',
      palette: '配色',
      ddr: 'DDR 風（4分 赤・8分 青・16分 黄・その他 緑）',
      fine: '細かく分ける（12分・24分・32分・48分・64分も別の色）',
      old: 'このエディタは、まだ色分けの表示に対応していません。エディタのページを再読み込みしてから、もう一度押してください',
    },
    en: {
      name: 'Color notes by rhythm',
      description: 'Colors notes by the rhythm they fall on, such as 1/4, 1/8 or 1/16 (like the NOTE option in DDR). Only the look of the chart in the editor changes. The project\'s colors and the export are not affected',
      run: 'Color notes',
      palette: 'Colors',
      ddr: 'DDR style (1/4 red, 1/8 blue, 1/16 yellow, others green)',
      fine: 'Detailed (1/12, 1/24, 1/32, 1/48 and 1/64 get their own colors)',
      old: 'This editor can\'t show note colors yet. Reload the page and press the button again',
    },
    ko: {
      name: '음표 단위별 노트 색 구분',
      description: '노트가 놓인 위치의 음표 단위(1/4, 1/8, 1/16 등)에 따라 색을 나누어 보여 줍니다(DDR의 NOTE 옵션과 비슷합니다). 에디터에서 채보가 보이는 모습만 바뀌며, 작품의 색과 내보내기는 바뀌지 않습니다',
      run: '색 구분하기',
      palette: '배색',
      ddr: 'DDR 스타일(1/4 빨강, 1/8 파랑, 1/16 노랑, 기타 초록)',
      fine: '더 세밀하게 나누기(1/12, 1/24, 1/32, 1/48, 1/64도 다른 색)',
      old: '이 에디터는 아직 색 구분 표시를 지원하지 않습니다. 페이지를 새로고침한 뒤 다시 눌러 주세요',
    },
  };
  const t = T[danoniEditor.lang] || T.ja;

  // 色は、暗い下地の上で見分けられる明るさにしてあります
  const PALETTES = {
    ddr: {
      steps: [
        { grid: 4, color: '#ff4040' },
        { grid: 8, color: '#4080ff' },
        { grid: 16, color: '#ffe030' },
      ],
      other: '#30d050',
    },
    // DDR 系の譜面エディタ（ArrowVortex など）の色の割り当てに合わせたもの
    fine: {
      steps: [
        { grid: 4, color: '#ff4040' },
        { grid: 8, color: '#4080ff' },
        { grid: 12, color: '#a950ff' },
        { grid: 16, color: '#ffe030' },
        { grid: 24, color: '#ff60b0' },
        { grid: 32, color: '#ff9020' },
        { grid: 48, color: '#69e7f5' },
        { grid: 64, color: '#30d050' },
      ],
      other: '#a0a0a0',
    },
  };

  danoniEditor.registerPlugin({
    id: 'note-colors',
    name: t.name,
    version: '1.0.0',
    description: t.description,
    actions: [{
      id: 'show',
      label: t.run,
      params: [
        { id: 'palette', label: t.palette, type: 'select', default: 'ddr', options: [{ value: 'ddr', label: t.ddr }, { value: 'fine', label: t.fine }] },
      ],
      run(ctx) {
        // 対応していないエディタは、返した色分けを黙って捨てるので、一言返して終わる
        if (ctx.noteColors === undefined) return { message: t.old };
        return { noteColors: PALETTES[ctx.params.palette] || PALETTES.ddr };
      },
    }],
  });
})();
