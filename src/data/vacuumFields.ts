// 「真空技術の木」の枝（分野）ごとのページのデータ。
// branch には vacuumTree.ts の枝の名前と同じ文字を入れます。
// ここに書いた枝だけ、木の図で枝の名前をクリックすると分野ページに飛べるようになります。
// 製品と真空技術の分類は、日本真空工業会『真空ポケットブック』「真空産業の構造 第2階層（部品・材料製造）」による。

export interface Product {
  name: string; // 製品のくくり
  examples: string; // 具体的な製品
  tech: string[]; // 使われている真空技術
  note: string; // ひとことメモ
  figures?: string[]; // 構造の図（public/写真/vacuum-tree-prod-〇〇.svg の 〇〇）
  source?: string; // 図の参考にした出典
}

export interface Field {
  branch: string;
  slug: string; // URL になる名前（/vacuum-tree/〇〇/）
  intro: string;
  products: Product[];
  ref?: string; // ページ下の出典の説明（省略時は真空ポケットブックの説明）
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
        figures: ['nand'],
        source: 'Semi-Journal',
      },
      {
        name: '光半導体',
        examples: 'LED・レーザダイオード',
        tech: ['結晶成長', '薄膜加工'],
        note: '原子を1層ずつ積み上げる結晶成長で、光を出す層をつくります。',
        figures: ['led', 'ld'],
        source: 'ファイバーラボ(株) HP',
      },
      {
        name: '撮像素子',
        examples: 'CCD・CMOSイメージセンサ（CIS）',
        tech: ['薄膜加工'],
        note: '光を電気に変える画素を、ロジックと同じ薄膜加工でつくります。',
        figures: ['cis'],
        source: 'Semi-Journal',
      },
      {
        name: 'パワーデバイス',
        examples: 'パワー半導体・パワー半導体モジュール（EV・電車・洗濯機）',
        tech: ['薄膜加工'],
        note: '大きな電流のオン・オフを受け持つ半導体。チップの中の電極や膜を、真空中の薄膜加工でつくります。',
        figures: ['power'],
        source: '三菱電機「xEV用パワー半導体モジュール J1シリーズ」、(株)島津製作所',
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
        figures: ['lcd'],
        source: '双葉電子工業(株) HP',
      },
      {
        name: '有機ELディスプレイ',
        examples: '有機EL素子',
        tech: ['薄膜加工'],
        note: '光る有機材料を真空中で蒸発させて、何層にも重ねます。',
        figures: ['oled'],
        source: 'キヤノン サイエンスラボ・キッズ',
      },
      {
        name: '光ディスク',
        examples: 'CD-R',
        tech: ['薄膜加工'],
        note: 'レーザー光を跳ね返す金属の反射膜をつけます。',
        figures: ['cdr'],
        source: '武蔵野美術大学 通信教育課程',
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
        tech: ['薄膜加工'],
        note: '発電する層や反射防止膜をプラズマCVDで、透明電極をスパッタでつくります。',
        figures: ['solar'],
        source: '中部電力(株) HP',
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
        tech: ['薄膜加工'],
        note: '銀などの金属をナノメートルの薄さでコーティングして、熱を通しにくくします。',
        figures: ['lowe'],
        source: '(一社)板硝子協会 HP',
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
        tech: ['薄膜加工'],
        note: '窒化チタンなどの硬い膜をつけて、工具を長持ちさせます。',
        figures: ['tool'],
        source: '(株)ベテル HP',
      },
      {
        name: '自動車部品',
        examples: 'ヘッドライト・リフレクタ',
        tech: ['薄膜加工'],
        note: '樹脂の部品にアルミを蒸着して、鏡のように光を反射させます。',
        figures: ['headlight'],
        source: '本田技研工業(株) HP',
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
        tech: ['薄膜加工'],
        note: 'アルミやシリカ・アルミナをフィルムに蒸着して、酸素や水分を通さないようにします。',
        figures: ['barrier'],
        source: 'DIC(株) HP',
      },
    ],
  },
  {
    branch: '宇宙',
    slug: 'space',
    intro:
      '宇宙は、地上ではポンプでやっと届くほどの天然の真空。そこではたらく人工衛星も、真空技術でつくられ、真空の中で試されています。',
    products: [
      {
        name: '人工衛星',
        examples: '超小型衛星・CubeSat',
        tech: ['薄膜加工'],
        note: 'CPUやカメラ、太陽電池など、衛星の中身の部品の多くが、真空中の薄膜加工でつくられます。',
        figures: ['cubesat'],
        source: '中須賀真一「超小型衛星による新しい宇宙開発利用の展開」『計測と制御』63巻8号（2024）',
      },
      {
        name: '宇宙環境試験',
        examples: '熱真空試験（スペースチャンバー）',
        tech: ['真空試験'],
        note: '打ち上げ前に、宇宙に近い真空と温度を真空チャンバーの中につくり、衛星や部品が宇宙できちんと動くかを確かめます。',
        figures: ['space-env'],
      },
    ],
    ref: '人工衛星の内容は、中須賀真一「超小型衛星による新しい宇宙開発利用の展開」（『計測と制御』63巻8号、2024）をもとにしています。図はオリジナルで描きました。',
  },
  {
    branch: '原子力',
    slug: 'nuclear',
    intro:
      '原子の世界を調べる加速器も、ウランを濃くする遠心分離機も、核融合炉も、真空の中ではたらきます。日本原子力研究開発機構（JAEA）の研究を中心に紹介します。',
    products: [
      {
        name: '粒子加速器',
        examples: 'J-PARC、SPring-8',
        tech: ['超高真空'],
        note: '粒子が通る何kmもの管の中を、ガスがほとんどない超高真空に保ちます。ガスにぶつかった粒子は失われ、放射線や熱のもとになるからです。',
        figures: ['accel'],
      },
      {
        name: 'ウラン濃縮',
        examples: '遠心分離機',
        tech: ['真空'],
        note: '高速で回る回転体のまわりを真空にして、空気の抵抗と摩擦熱をなくします。原子力機構の前身が、岡山県の人形峠で開発を進めてきました。',
        figures: ['centrifuge'],
      },
      {
        name: '核融合炉',
        examples: 'ITER、JT-60SA',
        tech: ['高真空', '真空断熱'],
        note: 'プラズマを入れる真空容器と、超伝導コイルを冷やすために全体を包むクライオスタットという、2つの巨大な真空容器が必要です。',
        figures: ['fusion'],
      },
    ],
    ref: '日本原子力研究開発機構（JAEA）の公開資料（研究開発成果、施設利用パンフレットなど）と、J-PARC・SPring-8の公開情報をもとにまとめました。図はオリジナルで描きました。',
  },
];

export const fieldByBranch = (name: string) => fields.find((f) => f.branch === name);
