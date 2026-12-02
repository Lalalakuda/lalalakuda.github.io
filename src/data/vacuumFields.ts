// 「真空技術の木」の枝（分野）ごとのページのデータ。
// branch には vacuumTree.ts の枝の名前と同じ文字を入れます。
// ここに書いた枝だけ、木の図で枝の名前をクリックすると分野ページに飛べるようになります。

export interface Product {
  name: string; // 製品のくくり
  examples: string; // 具体的な製品
  tech: string[]; // 使われている真空技術
  note: string; // ひとことメモ
}

export interface Field {
  branch: string;
  slug: string; // URL になる名前（/vacuum-tree/〇〇/）
  intro: string;
  products: Product[];
}

export const fields: Field[] = [
  {
    branch: '半導体',
    slug: 'semiconductor',
    intro:
      'スマホやパソコンの頭脳から、電気自動車のモーター制御まで。半導体は、真空の中で薄い膜を積んだり削ったりしてつくられています。',
    products: [
      {
        name: 'ロジック・メモリ',
        examples: 'CPU・GPU・DRAM・NANDフラッシュメモリ',
        tech: ['薄膜加工'],
        note: '成膜とエッチングを何百回もくり返して、ナノメートルの回路をつくります。',
      },
      {
        name: '光半導体',
        examples: 'LED・レーザダイオード',
        tech: ['結晶成長', '薄膜加工'],
        note: '原子を1層ずつ積み上げる結晶成長で、光を出す層をつくります。',
      },
      {
        name: '撮像素子',
        examples: 'CCD・CMOSイメージセンサ（CIS）',
        tech: ['薄膜加工'],
        note: '光を電気に変える画素を、ロジックと同じ薄膜加工でつくります。',
      },
      {
        name: 'パワーデバイス',
        examples: 'パワー半導体・パワー半導体モジュール（EV・電車・洗濯機）',
        tech: ['結晶成長', '薄膜加工'],
        note: '大きな電流のオン・オフを受け持つ半導体。SiCなどの結晶成長や電極づくりに真空技術が使われます。',
      },
    ],
  },
  {
    branch: '電子材料',
    slug: 'electronics',
    intro: '毎日見る画面や、データを記録するディスクにも、真空でつくった薄い膜が入っています。',
    products: [
      {
        name: '液晶ディスプレイ',
        examples: 'LCD',
        tech: ['スパッタ', '蒸着'],
        note: '画素を動かすトランジスタ（TFT）や透明電極の膜を、真空中でつけます。',
      },
      {
        name: '有機ELディスプレイ',
        examples: '有機EL素子',
        tech: ['真空蒸着'],
        note: '光る有機材料を真空中で蒸発させて、何層にも重ねます。',
      },
      {
        name: '光ディスク',
        examples: 'CD-R',
        tech: ['スパッタ'],
        note: 'レーザー光を跳ね返す金属の反射膜をつけます。',
      },
    ],
  },
  {
    branch: 'エネルギー',
    slug: 'energy',
    intro: '太陽の光を電気に変えるパネルも、真空の中で膜を重ねてつくられています。',
    products: [
      {
        name: '太陽電池',
        examples: '太陽光発電パネル',
        tech: ['プラズマCVD', 'スパッタ'],
        note: '発電する層や反射防止膜をプラズマCVDで、透明電極をスパッタでつくります。',
      },
    ],
  },
  {
    branch: '建築・土木',
    slug: 'architecture',
    intro: '家やビルの窓ガラスにも、目に見えないほど薄い膜が付いています。',
    products: [
      {
        name: '窓ガラス',
        examples: '複層ガラス・Low-Eガラス',
        tech: ['スパッタ'],
        note: '銀などの金属をナノメートルの薄さでコーティングして、熱を通しにくくします。',
      },
    ],
  },
  {
    branch: '金属',
    slug: 'metal',
    intro: '削る道具から車のライトまで、金属の膜で表面に新しい力を持たせます。',
    products: [
      {
        name: '工具',
        examples: '超硬工具コーティング',
        tech: ['PVD（イオンプレーティング・スパッタ）'],
        note: '窒化チタンなどの硬い膜をつけて、工具を長持ちさせます。',
      },
      {
        name: '自動車部品',
        examples: 'ヘッドライト・リフレクタ',
        tech: ['真空蒸着'],
        note: '樹脂の部品にアルミを蒸着して、鏡のように光を反射させます。',
      },
    ],
  },
  {
    branch: '食品',
    slug: 'food',
    intro: 'お菓子の袋の内側にも、真空でつくった膜が食べものを守っています。',
    products: [
      {
        name: '包装材',
        examples: 'ガスバリアフィルム',
        tech: ['真空蒸着'],
        note: 'アルミやシリカ・アルミナをフィルムに蒸着して、酸素や水分を通さないようにします。',
      },
    ],
  },
];

export const fieldByBranch = (name: string) => fields.find((f) => f.branch === name);
