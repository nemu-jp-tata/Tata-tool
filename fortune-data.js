// fortune-data.js

export const FORTUNE_VARIATIONS = {
  1: {
    titles: ['超大吉', '神吉', '覇王吉', '極大吉'],
    rarities: ['SSR 初夢覚醒運！', 'UR 伝説の開運王！', 'SSR 黄金オーラ全開！', 'LR 奇跡の連勝運！'],
    items: [
      { icon: '🎍', asset: 'emoji_kadomatsu.webp', name: '黄金の開運門松' },
      { icon: '👑', asset: 'emoji_crown.webp', name: '覇者の黄金王冠' },
      { icon: '🧧', asset: 'emoji_red_envelope.webp', name: '極上お年玉パック' }
    ],
    poems: [
      '「初日の出とT4覚醒の光で、最高の一年が開幕！」',
      '「一番乗りで開運神社を突破！勢いそのまま突き進め！」',
      '「黄金の追い風が吹く伝説のスタート！」'
    ],
    zombieRush: [
      'ゾンビラッシュ無双！大群も一気になぎ倒す！',
      'ラッシュ突入率MAX！爽快コンボが止まらない！',
      '強敵ラッシュも余裕クリアの超強運モード！'
    ],
    money: [
      'ゴールド大漁！お年玉や臨時収入の予感！',
      '思わぬラッキー資金が舞い込む大金運！',
      '買い物もタイミングばっちりで財布ホクホク！'
    ],
    work: [
      '範囲スキル級に努力の成果が一気に広がる！',
      '難題もサクッと突破できる絶好調モード！',
      '周囲からの信頼と評価がぐんぐん上昇！'
    ],
    love: [
      'プラビの応援ダンス並みにご縁と人気が集まる！',
      '笑顔が周囲を明るくし、自然と人が集まる！',
      '嬉しい再会やドキドキの展開あり！'
    ]
  },
  2: {
    titles: ['大吉', '福吉', '昇龍吉', '満開吉'],
    rarities: ['SR 新春絶好調！', 'SR 破竹の快進撃！', 'SR 黄金ラッシュ運！', 'SR+ 幸運の追い風！'],
    items: [
      { icon: '🧧', asset: 'emoji_red_envelope.webp', name: 'お年玉カードパック' },
      { icon: '🍊', asset: 'emoji_tangerine.webp', name: 'ピカピカの実' },
      { icon: '⛩️', asset: 'emoji_torii.webp', name: '開運招福お守り' }
    ],
    poems: [
      '「追い風が背中を押す絶好調の年！」',
      '「仲間と息が合い、大きな成果を掴める！」',
      '「テンポよく進めて次々チャンスをゲット！」'
    ],
    zombieRush: [
      'ゾンビラッシュ好調！テンポよく蹴散らせる！',
      '大群が来ても冷静に捌いて高スコア狙い！',
      'ラッシュ中のドロップ＆爽快感が抜群！'
    ],
    money: [
      '堅実プラス＆プチ幸運でお財布ホクホク！',
      'お得情報やキャンペーンを賢く活かせる！',
      '嬉しい受け取りごとが続きそうな運勢！'
    ],
    work: [
      'チームの中心として大活躍できる一年！',
      '段取りスムーズで高い質を出せる！',
      '得意を伸ばして次のステップへ進める！'
    ],
    love: [
      '元気な新年の挨拶が幸運を呼ぶ！',
      '会話が弾み、距離がぐっと縮まる年！',
      '思いやりが温かい絆になって返ってくる！'
    ]
  },
  3: {
    titles: ['吉', '快吉', '晴吉', '爽吉'],
    rarities: ['R+ 快進撃運', 'R+ 順風満帆運', 'R+ キラリと光る運', 'R+ ステップアップ運'],
    items: [
      { icon: '🍊', asset: 'emoji_tangerine.webp', name: 'ピカピカの実' },
      { icon: '✨', asset: 'emoji_sparkles.webp', name: '星屑のブースト鈴' },
      { icon: '🪁', asset: 'emoji_kite.webp', name: '必勝開運たこ揚げ' }
    ],
    poems: [
      '「属性相性を味方につけて楽々突破！」',
      '「ピカピカの実のようにアイデアが閃く！」',
      '「マイペースでも気づけば上位に食い込む！」'
    ],
    zombieRush: [
      'ラッシュも落ち着いて対処すれば安定突破！',
      'スキル発動のタイミングが噛み合って快適！',
      '焦らず立ち回ればしっかり押し切れる！'
    ],
    money: [
      '必要な時にしっかり入ってくる安定運！',
      '無駄遣いを抑えれば自由に使える余裕増！',
      '小さなラッキーが積み重なってプラスに！'
    ],
    work: [
      '得意分野を伸ばして頼られる存在に！',
      '地道な積み重ねが後半に大きく効く！',
      '連携を大切にすると作業がはかどる！'
    ],
    love: [
      '共通の趣味やゲームから仲が深まる予感！',
      '自然体のスタイルが一番の魅力になる！',
      'ちょっとした気遣いが相手の心を動かす！'
    ]
  },
  4: {
    titles: ['中吉', '和吉', '健吉', '実吉'],
    rarities: ['R 安定成長運', 'R 堅実キープ運', 'R じわじわ上昇運', 'R マイペース好調運'],
    items: [
      { icon: '🪁', asset: 'emoji_kite.webp', name: '必勝開運たこ揚げ' },
      { icon: '🍡', asset: 'emoji_dango.webp', name: '開運紅白お餅' },
      { icon: '🐾', asset: 'emoji_paw.webp', name: 'タタの肉球チャーム' }
    ],
    poems: [
      '「焦らず陣形を整えれば終盤も余裕突破！」',
      '「一歩ずつ確実に進めば大きな実りになる！」',
      '「周りの仲間と協力するほど運気が上がる！」'
    ],
    zombieRush: [
      '範囲スキルを軸に立ち回れば安定クリア！',
      '無理せず距離を取れば大群も怖くない！',
      '後半にかけてじわじわ調子が上がるラッシュ運！'
    ],
    money: [
      '計画的な予算管理で大きな買い物も成功！',
      '堅実なやりくりで年末に余裕が残る一年！',
      '必要なものを見極めると出費がスッキリ！'
    ],
    work: [
      '丁寧な準備と確認が評価アップの秘訣！',
      '基礎を大事にすると応用もスムーズに決まる！',
      'コツコツ続ける姿勢が信頼につながる！'
    ],
    love: [
      '自然体で接することで心地よい友情が育つ！',
      '聞き上手になると相手との距離が縮まる！',
      '穏やかな時間を共有できる素敵な運気！'
    ]
  },
  5: {
    titles: ['小吉', '芽吉', '微吉', 'ほのぼの吉'],
    rarities: ['N+ ほのぼの運', 'N+ コツコツ蓄積運', 'N+ 小さな幸せ運', 'N+ じわ伸び成長運'],
    items: [
      { icon: '🍡', asset: 'emoji_dango.webp', name: '開運紅白お餅' },
      { icon: '🧊', asset: 'emoji_ice_cube.webp', name: 'ひんやりクール氷' },
      { icon: '🌿', asset: 'emoji_grass.webp', name: '四つ葉のタタ草' }
    ],
    poems: [
      '「小さな経験値も集めれば大いなる進化へ！」',
      '「日々のちょっとしたラッキーを大切にしよう！」',
      '「のんびり進んでもゴールはしっかり待っている！」'
    ],
    zombieRush: [
      '序盤を凌げば後半のラッシュで巻き返せる！',
      '移動速度を意識するとピンチを華麗に回避！',
      '地道な経験値回収が終盤の逆転につながる！'
    ],
    money: [
      'ちょっとした節約が後で大きな余裕を生む！',
      '小銭やポイントが意外と貯まって嬉しい年に！',
      '衝動買いを控えるとラッキーアイテムに出会える！'
    ],
    work: [
      '周りのサポートに回ると巡り巡って自分に返る！',
      '一つずつ片付けることで着実に前へ進める！',
      'メモや整理整頓が効率アップの近道！'
    ],
    love: [
      '感謝の「ありがとう」を伝えると絆が深まる！',
      'さりげない優しさが好印象につながる一年！',
      '身近な人との何気ない会話にヒントあり！'
    ]
  },
  6: {
    titles: ['末吉', '伸びしろ吉', '逆転吉', '大器吉'],
    rarities: ['大器晩成運', '後半爆発チャージ運', '逆転ダッシュ待機運', '進化素材蓄積運'],
    items: [
      { icon: '🛡️', asset: 'emoji_shield.webp', name: 'コロカメの紅白甲羅' },
      { icon: '🪨', asset: 'emoji_rock.webp', name: 'どっしり開運岩' },
      { icon: '🥁', asset: 'emoji_taiko.webp', name: '逆転の開運和太鼓' }
    ],
    poems: [
      '「今は力を蓄える時！後半に一気に逆転ダッシュ！」',
      '「伸びしろは無限大！ここから右肩上がりの一年！」',
      '「じっくり構えた分だけ、最後に特大の花が咲く！」'
    ],
    zombieRush: [
      '守りを固めて耐え抜けば終盤に一発逆転！',
      'ピンチの時ほどスキルが輝いて突破口が開く！',
      '後半のラッシュで一気にスコアを伸ばせる運勢！'
    ],
    money: [
      '今は貯め時！後半に大きなチャンス到来！',
      '我慢した分だけ後から嬉しいご褒美がやってくる！',
      '堅実キープで年末にはしっかりプラス着地！'
    ],
    work: [
      '基礎固めに最適！じっくり学んだことが武器になる！',
      '焦らず土台を作れば後半に大きく飛躍できる！',
      '粘り強さが評価されて逆転ホームラン！'
    ],
    love: [
      '焦らずゆっくり距離を縮めることで信頼が生まれる！',
      '誠実な態度が時間をかけてしっかり伝わる！',
      '後半にかけて素敵な出会いの波がやってくる！'
    ]
  }
};

export function pickRandomLine(arr, fallback = '') {
  if (!Array.isArray(arr) || arr.length === 0) return fallback;
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateFortuneForRank(rank) {
  const idx = Math.min(6, Math.max(1, rank || 1));
  const pool = FORTUNE_VARIATIONS[idx] || FORTUNE_VARIATIONS[3];
  const chosenItem = pickRandomLine(pool.items, { icon: '🎍', asset: 'emoji_kadomatsu.webp', name: '黄金の開運門松' });

  return {
    rank: idx,
    title: pickRandomLine(pool.titles, '吉'),
    rarity: pickRandomLine(pool.rarities, '新春開運！'),
    itemIcon: chosenItem.icon,
    itemAsset: chosenItem.asset,
    itemName: chosenItem.name,
    poem: pickRandomLine(pool.poems),
    zombieRush: pickRandomLine(pool.zombieRush),
    money: pickRandomLine(pool.money),
    work: pickRandomLine(pool.work),
    love: pickRandomLine(pool.love)
  };
}
