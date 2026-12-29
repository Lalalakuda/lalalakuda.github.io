// 「真空技術の木」のデータ。
// 記事を書いたら、その木の実の article に記事のファイル名（.md なし）を入れると、クリックで記事に飛べるようになります。
// 例：{ name: 'ウェハ', article: '2026-12-10-wafer' }
// article が空 '' の木の実は「準備中」と表示されます。

export interface Fruit {
  name: string;
  article: string;
}

export interface Branch {
  name: string;
  fruits: Fruit[];
}

// 左から右の順に枝が並びます
export const branches: Branch[] = [
  { name: '建築・土木', fruits: [{ name: '真空断熱材', article: '2026-12-03-vacuum-insulation' }, { name: '真空ガラス', article: '2026-12-03-vacuum-glass' }] },
  { name: '宇宙', fruits: [{ name: '人工衛星', article: '2026-12-04-satellite' }] },
  { name: 'エネルギー', fruits: [{ name: '太陽電池', article: '2026-12-04-solar-cell' }, { name: '核融合', article: '2026-12-04-fusion' }] },
  { name: '原子力', fruits: [{ name: '粒子加速器', article: '2026-12-21-accelerator' }, { name: 'SPring-8', article: '2026-12-21-spring8' }, { name: '真空チャンバー', article: '2026-12-21-vacuum-chamber' }, { name: '真空ポンプ', article: '2026-12-03-vacuum-pump' }] },
  { name: '半導体', fruits: [{ name: 'ウェハ', article: '2026-12-22-wafer' }, { name: '単結晶引き上げ', article: '2026-12-22-cz-crystal' }, { name: 'エピタキシャル成長', article: '2026-12-22-epitaxy' }, { name: 'プラズマ', article: '2026-12-02-plasma' }, { name: 'スパッタ成膜', article: '2026-12-22-sputtering' }] },
  { name: '新素材', fruits: [{ name: 'DLC', article: '2026-12-02-dlc' }, { name: 'カーボンナノチューブ', article: '2026-12-08-cnt' }, { name: 'グラフェン', article: '2026-12-02-graphene' }] },
  { name: '電子材料', fruits: [{ name: 'パソコン', article: '2026-12-08-pc' }, { name: 'ディスプレイ', article: '2026-12-08-display' }] },
  { name: '金属', fruits: [{ name: '加工技術', article: '2026-12-29-metal-processing' }, { name: '真空熱処理', article: '2026-12-29-vacuum-heat-treatment' }] },
  { name: 'セラミックス', fruits: [{ name: '真空焼結', article: '2026-12-27-vacuum-sintering' }, { name: '石英るつぼ', article: '2026-12-27-quartz-crucible' }] },
  { name: '食品', fruits: [{ name: 'フリーズドライ', article: '' }, { name: '真空包装', article: '' }] },
  { name: 'バイオ', fruits: [{ name: '電子顕微鏡', article: '2026-12-15-electron-microscope' }] },
  { name: '医薬品', fruits: [{ name: 'ワクチン', article: '2026-12-10-vaccine' }, { name: '滅菌', article: '2026-12-10-sterilization' }, { name: '医療用DLC', article: '2026-12-10-dlc-medical' }] },
];
