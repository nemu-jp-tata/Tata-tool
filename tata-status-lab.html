<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>タタ ステータスラボ</title>
<link rel="stylesheet" href="tata-status-lab.css">
</head>

<body>

<main class="container">

<h1>タタ ステータスラボ</h1>

<!-- モード切り替え -->
<div class="mode-switch">
  <button type="button" class="mode-button active" id="singleMode">
    1体のみ調べる
  </button>
  <button type="button" class="mode-button" id="compareMode">
    2体を比較する
  </button>
</div>

<div class="api-status" id="apiStatus">
  <span class="api-dot"></span>
  <span id="apiStatusText">データを読み込んでいます...</span>
</div>

<div id="app" class="disabled">

<div class="compare-tools" id="compareTools" hidden>
  <button type="button" id="toggleDifferenceButton" aria-pressed="false">ステータス差を表示</button>
  <button type="button" id="copyLeftToRightButton">左の条件を右へコピー</button>
  <button type="button" id="copyRightToLeftButton">右の条件を左へコピー</button>
</div>


<div class="comparison-grid single-mode" id="comparisonGrid">

  <div class="side-panel" data-side="left" id="leftPanel">
    <div class="side-heading">
      <h2>タタ</h2>
      <span class="side-label" id="left-sideLabel">タタ</span>
    </div>
    <div id="left-content"></div>
  </div>

  <div class="side-panel" data-side="right" id="rightPanel">
    <div class="side-heading">
      <h2>右側</h2>
      <span class="side-label">比較するタタ</span>
    </div>
    <div id="right-content"></div>
  </div>

</div>
</div>
</main>

<!-- 星ランク選択モーダル -->
<div class="star-modal" id="starModal" hidden>
  <div class="star-modal-backdrop" id="starModalBackdrop"></div>

  <div
    class="star-modal-content"
    role="dialog"
    aria-modal="true"
    aria-labelledby="starModalTitle"
  >
    <div class="star-modal-header">
      <h2 id="starModalTitle">星ランクを選択</h2>
      <button type="button" id="starModalClose" aria-label="閉じる">×</button>
    </div>

    <p class="star-modal-description">
      使用する星ランクの画像を選択してください。
    </p>

    <div class="star-image-grid" id="starImageGrid"></div>
  </div>
</div>

<!-- タタ選択モーダル -->
<div class="character-modal" id="characterModal" hidden>
  <div class="character-modal-backdrop" id="characterModalBackdrop"></div>

  <div
    class="character-modal-content"
    role="dialog"
    aria-modal="true"
    aria-labelledby="characterModalTitle"
  >
    <div class="character-modal-header">
      <h2 id="characterModalTitle">タタを選択</h2>
      <button type="button" id="characterModalClose" aria-label="閉じる">×</button>
    </div>

    <p class="character-modal-description">
      使用するタタの画像を選択してください。
    </p>

    <div class="character-image-grid" id="characterImageGrid"></div>
  </div>
</div>

<script>
'use strict';

// =========================================
// API設定
// =========================================

const API_BASE = 'https://tata-calculator-api.nemu-lab.workers.dev';

const ELEMENT_NAMES = {
  2:'水',
  3:'炎',
  4:'草',
  5:'雷',
  6:'岩'
};

const $ = id => document.getElementById(id);

let config = null;
let maxLevelValue = 1;
let isReady = false;
let currentMode = 'single';
let activeStarSide = null;
let activeCharacterSide = null;
let differenceVisible = false;

const sides = {
  left:{character:null,result:null,sequence:0},
  right:{character:null,result:null,sequence:0}
};


// =========================================
// 各パネルのHTML生成
// =========================================

function createPanelHTML(side){

  return `

    <!-- 選択中のタタ画像：パネルの最上部 -->
    <div class="character-display" id="${side}-characterDisplay">

      <img id="${side}-characterImage" src="" alt="">

      <!-- 選択中の星ランク画像 -->
      <img
        id="${side}-characterStarImage"
        class="character-star-image"
        src=""
        alt="星ランク"
      >

      <div class="character-display-info">
        <div class="character-display-name" id="${side}-characterName">
          タタを選択してください
        </div>
        <div class="character-display-evolution" id="${side}-characterEvolution"></div>
      </div>
    </div>

    <section class="section-card">
      <h3 class="section-title">1. タタ選択</h3>

      <div class="group">
        <label>タタ・進化形態</label>

        <button
          type="button"
          class="character-picker-button"
          id="${side}-characterPicker"
        >
          <span>タタを選択する</span>
          <span>▼</span>
        </button>

        <select id="${side}-character" class="character-value-select"></select>
      </div>

      <div class="summary" id="${side}-characterSummary">
        タタを選択してください。
      </div>
    </section>

    <section class="section-card">
      <h3 class="section-title">2. レベル設定</h3>

      <div class="grid">

        <div class="group">
          <label for="${side}-level">
            レベル（1～<span id="${side}-maxLevelLabel">-</span>）
          </label>

          <input type="number" id="${side}-level" min="1" value="1">
          <input type="range" id="${side}-levelRange" min="1" value="1">

          <div class="quick">
            <button type="button" data-side="${side}" data-step="-100">-100</button>
            <button type="button" data-side="${side}" data-step="-10">-10</button>
            <button type="button" data-side="${side}" data-step="-1">-1</button>
            <button type="button" data-side="${side}" data-step="1">+1</button>
            <button type="button" data-side="${side}" data-step="10">+10</button>
            <button type="button" data-side="${side}" data-step="100">+100</button>
            <button type="button" data-side="${side}" data-max="true">最大</button>
          </div>
        </div>

        <div class="group">
          <label>星ランク</label>

          <button
            type="button"
            class="star-picker-button"
            id="${side}-starPicker"
          >
            <img
              id="${side}-starPreview"
              src="./images/star-ranks/01.png"
              alt="星ランク"
            >
            <span id="${side}-starLabel">星ランクを選択</span>
            <span class="star-picker-arrow">▼</span>
          </button>

          <select id="${side}-stars" class="star-value-select"></select>

          <div class="hint">画像を選択して星ランクを変更</div>
        </div>

        <div class="group">
          <label for="${side}-manualBonus">追加バフ補正（%）</label>
          <input type="number" id="${side}-manualBonus" value="0" step="0.1">
        </div>

      </div>
    </section>

    <section class="section-card">
      <h3 class="section-title">3. 餌設定</h3>

      <div class="group">
        <label for="${side}-foodStage">餌段階</label>
        <select id="${side}-foodStage"></select>
        <div class="hint" id="${side}-foodStageHint">
          選択したタタの餌段階データを使用
        </div>
      </div>

      <div class="summary food-summary" id="${side}-foodSummary">
        餌段階を選択すると補正が反映されます。
      </div>
    </section>

    <section class="section-card">
      <h3 class="section-title">4. バッジ設定</h3>

      <div class="grid">

        <div class="group">
          <label for="${side}-badgeCount">バッジ段階（0～7）</label>
          <select id="${side}-badgeCount"></select>
          <div class="hint">選択した個数までの効果を累積</div>
        </div>

        <div class="group">
          <label>対象属性</label>
          <div class="summary" id="${side}-badgeElement">
            タタの属性を自動適用します。
          </div>
        </div>

      </div>

      <div class="summary badge-note" id="${side}-badgeSummary">
        バッジ累積効果：-
      </div>
    </section>

    <section class="section-card result-card">
      <div class="result-heading">
        <h3>5. 計算結果</h3>
        <span>ステータス</span>
      </div>

      <div class="stats">

        <div class="stat" id="${side}-statAtk">
          <div class="stat-label">攻撃力（ATK）</div>
          <div class="stat-value atk" id="${side}-resultAtk">-</div>
        </div>

        <div class="stat" id="${side}-statHp">
          <div class="stat-label">HP</div>
          <div class="stat-value hp" id="${side}-resultHp">-</div>
        </div>

        <div class="stat" id="${side}-statDef">
          <div class="stat-label">防御力（DEF）</div>
          <div class="stat-value def" id="${side}-resultDef">-</div>
        </div>

      </div>

      <div class="meta" id="${side}-meta">-</div>
    </section>

  `;
}


// =========================================
// 共通処理
// =========================================

function num(value,fallback=0){
  const n=Number(value);
  return Number.isFinite(n)?n:fallback;
}


// 数値表示：10,000以上は「万」表記
function fmt(value){

  const n=Number(value);

  if(!Number.isFinite(n))return '-';

  if(Math.abs(n)>=10000){
    return `${(n/10000).toFixed(2)}万`;
  }

  return n.toLocaleString('ja-JP',{
    maximumFractionDigits:2
  });
}


function elementName(value){
  return ELEMENT_NAMES[value]||`属性${value}`;
}


function setApiStatus(message,state=''){

  $('apiStatusText').textContent=message;
  $('apiStatus').classList.remove('ready','error');

  if(state){
    $('apiStatus').classList.add(state);
  }
}


async function apiRequest(path,options={}){

  const response=await fetch(`${API_BASE}${path}`,{
    ...options,
    headers:{
      'Content-Type':'application/json',
      ...(options.headers||{})
    }
  });

  let data;

  try{
    data=await response.json();
  }catch{
    throw new Error('APIから正しい応答を受け取れませんでした。');
  }

  if(!response.ok||!data.success){
    throw new Error(data.error||`APIエラー：${response.status}`);
  }

  return data;
}


// =========================================
// セレクトボックス
// =========================================

function fillSelect(select,values,selected,formatter=value=>value){

  if(!select)return;

  select.innerHTML='';

  values.forEach(value=>{

    const option=document.createElement('option');
    option.value=String(value);
    option.textContent=formatter(value);

    select.appendChild(option);
  });

  if(selected!==undefined&&selected!==null){

    const exists=values.some(
      value=>String(value)===String(selected)
    );

    if(exists){
      select.value=String(selected);
    }
  }

  if(select.selectedIndex<0&&select.options.length){
    select.selectedIndex=0;
  }
}


function getConfigValues(data){

  if(Array.isArray(data)){

    return data.map(item=>{

      if(typeof item==='object'&&item!==null){
        return item.value??item.id??item.RankName??item.name;
      }

      return item;
    });
  }

  if(data&&typeof data==='object'){
    return Object.keys(data);
  }

  return [];
}


// =========================================
// タタ
// =========================================

function getCharacters(){
  return config?.characters||[];
}


function currentCharacter(side){
  return sides[side].character;
}


function renderCharacters(){

  const characters=getCharacters();

  ['left','right'].forEach((side,index)=>{

    const select=$(`${side}-character`);
    select.innerHTML='';

    characters.forEach(character=>{

      const option=document.createElement('option');

      option.value=character.id;
      option.textContent=
        `${character.name}（T${character.evolution}）`;

      select.appendChild(option);
    });

    select.selectedIndex=Math.min(index,select.options.length-1);

    applyCharacter(side);
  });

  setupCharacterModal();
}


function applyCharacter(side){

  const character=getCharacters().find(
    item=>String(item.id)===String($(`${side}-character`).value)
  );

  if(!character)return;

  sides[side].character=character;

  updateCharacterDisplay(side);

  const stages=(character.foodStages?.length
    ?character.foodStages
    :[0]
  )
    .map(Number)
    .filter(Number.isFinite)
    .sort((a,b)=>a-b);

  const selectedStage=stages.includes(0)?0:stages[0];

  $(`${side}-characterSummary`).textContent=
    `${character.name} / 属性：${elementName(character.element)} / `+
    `進化：${character.evolution}`;

  fillSelect(
    $(`${side}-foodStage`),
    stages,
    selectedStage,
    value=>`餌段階 ${value}`
  );

  $(`${side}-foodStageHint`).textContent=
    `このタタの設定可能範囲：${stages[0]}～${stages[stages.length-1]}`;

  updateFoodSummary(side);
  calculate(side);
}


// =========================================
// タタ画像選択モーダル
// =========================================

// タタ画像のパス
function getCharacterImagePath(character){
  return `./images/tatas/normal/${encodeURIComponent(character.name)}.webp`;
}


// 選択中のタタ画像と星ランク画像を表示
function updateCharacterDisplay(side){

  const character=currentCharacter(side);
  if(!character)return;

  const image=$(`${side}-characterImage`);

  image.src=getCharacterImagePath(character);
  image.alt=character.name;

  image.onerror=()=>{
    image.style.visibility='hidden';
  };

  image.onload=()=>{
    image.style.visibility='visible';
  };

  $(`${side}-characterName`).textContent=character.name;

  $(`${side}-characterEvolution`).textContent=
    `T${character.evolution}`;

  // 星ランク画像も更新
  updateStarPicker(side);
}


// モーダル内のタタ一覧を作成
function setupCharacterModal(){

  const grid=$('characterImageGrid');
  grid.innerHTML='';

  getCharacters().forEach(character=>{

    const button=document.createElement('button');
    button.type='button';
    button.className='character-image-item';
    button.dataset.characterId=String(character.id);

    const img=document.createElement('img');
    img.src=getCharacterImagePath(character);
    img.alt=character.name;

    img.onerror=()=>{
      img.style.visibility='hidden';
    };

    const name=document.createElement('span');
    name.className='character-image-name';
    name.textContent=character.name;

    const evolution=document.createElement('span');
    evolution.className='character-image-evolution';
    evolution.textContent=`T${character.evolution}`;

    button.appendChild(img);
    button.appendChild(name);
    button.appendChild(evolution);

    grid.appendChild(button);
  });

  updateCharacterModalSelection();
}


// 選択中のタタに枠を付ける
function updateCharacterModalSelection(){

  const selectedId=activeCharacterSide
    ?$(`${activeCharacterSide}-character`).value
    :null;

  document.querySelectorAll('.character-image-item').forEach(button=>{

    button.classList.toggle(
      'selected',
      button.dataset.characterId===String(selectedId)
    );
  });
}


// モーダルを開く
function openCharacterModal(side){

  activeCharacterSide=side;

  $('characterModal').hidden=false;

  updateCharacterModalSelection();

  const selectedId=$(`${side}-character`).value;

  const selectedButton=[
    ...document.querySelectorAll('.character-image-item')
  ].find(button=>button.dataset.characterId===String(selectedId));

  if(selectedButton){
    selectedButton.scrollIntoView({block:'nearest'});
  }
}


// モーダルを閉じる
function closeCharacterModal(){

  $('characterModal').hidden=true;
  activeCharacterSide=null;
}


// タタを選択
function selectCharacter(characterId){

  if(!activeCharacterSide)return;

  const side=activeCharacterSide;
  const select=$(`${side}-character`);

  select.value=String(characterId);

  if(select.selectedIndex<0)return;

  closeCharacterModal();

  applyCharacter(side);
}


// =========================================
// レベル
// =========================================

function clampLevel(value){

  return Math.max(
    1,
    Math.min(
      maxLevelValue,
      Math.floor(num(value,1))
    )
  );
}


function getAutomaticTier(level){

  const tiers=config?.tiersByLevel?.[String(level)]||[];

  if(!tiers.length){
    throw new Error(`レベル${level}の突破段階データがありません。`);
  }

  return String(tiers[tiers.length-1]);
}


function setupLevelControls(){

  maxLevelValue=num(config.maxLevel,1);

  ['left','right'].forEach(side=>{

    $(`${side}-level`).max=maxLevelValue;
    $(`${side}-levelRange`).max=maxLevelValue;

    $(`${side}-level`).value=1;
    $(`${side}-levelRange`).value=1;

    $(`${side}-maxLevelLabel`).textContent=maxLevelValue;
  });
}


// =========================================
// 星ランク・バッジ
// =========================================

function setupStars(){

  const stars=getConfigValues(config.stars);

  ['left','right'].forEach(side=>{

    fillSelect(
      $(`${side}-stars`),
      stars,
      '0',
      value=>`${value}星`
    );

    updateStarPicker(side);
  });

  // 星ランク画像一覧
  const grid=$('starImageGrid');
  grid.innerHTML='';

  stars.forEach(value=>{

    const starValue=Number(value);

    const button=document.createElement('button');
    button.type='button';
    button.className='star-image-item';
    button.dataset.starValue=String(value);

    // 0星は画像なし
    if(starValue===0){

      button.classList.add('no-star');

      const empty=document.createElement('div');
      empty.className='star-empty-image';
      empty.textContent='☆';

      button.appendChild(empty);

    }else{

      const imageNumber=String(starValue).padStart(2,'0');

      const img=document.createElement('img');
      img.src=`./images/star-ranks/${imageNumber}.png`;
      img.alt=`${value}星`;

      img.onerror=()=>{
        img.style.display='none';
      };

      button.appendChild(img);
    }

    const label=document.createElement('span');
    label.textContent=`${value}星`;

    button.appendChild(label);
    grid.appendChild(button);
  });

  updateStarModalSelection();
}


// 選択中の星ランクをボタンとタタ画像の下に表示
function updateStarPicker(side){

  const select=$(`${side}-stars`);

  if(!select||select.selectedIndex<0)return;

  const value=select.value;
  const preview=$(`${side}-starPreview`);
  const characterStarImage=$(`${side}-characterStarImage`);

  if(Number(value)===0){

    preview.style.display='none';

    if(characterStarImage){
      characterStarImage.style.display='none';
    }

  }else{

    const imagePath=
      `./images/star-ranks/${String(Number(value)).padStart(2,'0')}.png`;

    preview.style.display='block';
    preview.src=imagePath;

    if(characterStarImage){
      characterStarImage.src=imagePath;
      characterStarImage.style.display='block';
    }
  }

  $(`${side}-starLabel`).textContent=`${value}星`;
}


// モーダル内の選択状態を更新
function updateStarModalSelection(){

  const selectedValue=activeStarSide
    ?$(`${activeStarSide}-stars`).value
    :null;

  document.querySelectorAll('.star-image-item').forEach(button=>{

    button.classList.toggle(
      'selected',
      button.dataset.starValue===String(selectedValue)
    );
  });
}


// モーダルを開く
function openStarModal(side){

  activeStarSide=side;

  $('starModal').hidden=false;

  updateStarModalSelection();

  const selectedValue=$(`${side}-stars`).value;

  const selectedButton=document.querySelector(
    `.star-image-item[data-star-value="${selectedValue}"]`
  );

  if(selectedButton){
    selectedButton.scrollIntoView({block:'nearest'});
  }
}


// モーダルを閉じる
function closeStarModal(){

  $('starModal').hidden=true;
  activeStarSide=null;
}


// 星ランクを選択
function selectStar(value){

  if(!activeStarSide)return;

  const side=activeStarSide;
  const select=$(`${side}-stars`);

  select.value=String(value);

  if(select.selectedIndex<0)return;

  updateStarPicker(side);
  closeStarModal();
  calculate(side);
}


function setupBadges(){

  const values=[0,1,2,3,4,5,6,7];

  ['left','right'].forEach(side=>{

    fillSelect(
      $(`${side}-badgeCount`),
      values,
      0,
      value=>value===0?'なし（0）':`${value}個目まで`
    );
  });
}


// =========================================
// 餌表示
// =========================================

function updateFoodSummary(side){

  const character=currentCharacter(side);
  if(!character)return;

  $(`${side}-foodSummary`).textContent=
    `選択中：餌段階 ${$(`${side}-foodStage`).value}\n`+
    `タタ固有の餌段階補正を使用します。`;
}


// =========================================
// 計算リクエスト
// =========================================

function buildCalculationRequest(side){

  const character=currentCharacter(side);

  if(!character){
    throw new Error('タタを選択してください。');
  }

  const level=clampLevel($(`${side}-level`).value);

  return {
    level,
    tier:getAutomaticTier(level),

    // 属性は選択したタタの固定属性を使用
    element:Number(character.element),

    badgeCount:num($(`${side}-badgeCount`).value,0),
    manualBonus:num($(`${side}-manualBonus`).value,0),
    characterId:character.id,
    customCharacter:null,
    stars:String($(`${side}-stars`).value),
    foodStage:num($(`${side}-foodStage`).value,0)
  };
}


// =========================================
// 計算実行
// =========================================

async function calculate(side){

  if(!isReady||!currentCharacter(side))return;

  const state=sides[side];
  const sequence=++state.sequence;

  updateFoodSummary(side);

  try{

    const request=buildCalculationRequest(side);

    const result=await apiRequest('/calculate',{
      method:'POST',
      body:JSON.stringify(request)
    });

    if(sequence!==state.sequence)return;

    state.result=result;

    renderResult(side,result);
    updateComparison();

  }catch(error){

    if(sequence!==state.sequence)return;

    $(`${side}-foodSummary`).textContent=
      `計算エラー：${error.message}`;

    $(`${side}-meta`).textContent=
      'APIとの通信に問題が発生しました。';

    state.result=null;
    updateComparison();
  }
}


// =========================================
// 結果表示
// =========================================

function renderResult(side,data){

  const values=data.values||[];

  $(`${side}-resultAtk`).textContent=fmt(values[0]??0);
  $(`${side}-resultHp`).textContent=fmt(values[1]??0);
  $(`${side}-resultDef`).textContent=fmt(values[2]??0);

  const foodGrades=data.grade||{};
  const foodStageBonus=data.foodStageBonus||{};
  const badges=data.badges||{};

  const attribute=elementName(data.element);

  $(`${side}-badgeElement`).textContent=attribute;

  $(`${side}-badgeSummary`).textContent=
    `${attribute}属性バッジ `+
    `${$(`${side}-badgeCount`).value}個目まで累積：`+
    `ATK +${fmt(badges.ATK??0)}% / `+
    `HP +${fmt(badges.HP??0)}% / `+
    `DEF +${fmt(badges.DEF??0)}%`;

    $(`${side}-foodSummary`).innerHTML = `
    <div class="food-summary-stage">
      選択中：餌段階 <strong>${data.foodStage ?? $(`${side}-foodStage`).value}</strong>
    </div>

    <div class="food-summary-section">
      <div class="food-summary-heading">餌評価</div>
      <div class="food-summary-values">
        <div class="food-summary-item">
          <span class="food-stat atk">ATK</span>
          <strong class="food-grade">${foodGrades.ATK || '-'}</strong>
        </div>
        <div class="food-summary-item">
          <span class="food-stat hp">HP</span>
          <strong class="food-grade">${foodGrades.HP || '-'}</strong>
        </div>
        <div class="food-summary-item">
          <span class="food-stat def">DEF</span>
          <strong class="food-grade">${foodGrades.DEF || '-'}</strong>
        </div>
      </div>
    </div>

    <div class="food-summary-section food-bonus-section">
      <div class="food-summary-heading">餌補正</div>
      <div class="food-summary-values">
        <div class="food-summary-item">
          <span class="food-stat atk">ATK</span>
          <strong class="food-bonus">+${fmt(foodStageBonus.ATK ?? 0)}%</strong>
        </div>
        <div class="food-summary-item">
          <span class="food-stat hp">HP</span>
          <strong class="food-bonus">+${fmt(foodStageBonus.HP ?? 0)}%</strong>
        </div>
        <div class="food-summary-item">
          <span class="food-stat def">DEF</span>
          <strong class="food-bonus">+${fmt(foodStageBonus.DEF ?? 0)}%</strong>
        </div>
      </div>
    </div>
  `;

  $(`${side}-meta`).textContent=
    `タタ：${data.characterName||currentCharacter(side).name} / `+
    `属性：${attribute} / `+
    `レベル：${data.level} / `+
    `星ランク：${$(`${side}-stars`).value}`;
}


// =========================================
// 左右比較・差分表示・条件コピー
// =========================================

function clearComparison(){
  ['left','right'].forEach(side=>{
    ['Atk','Hp','Def'].forEach(stat=>{
      $(`${side}-stat${stat}`).classList.remove('is-higher');
      const old=$(`${side}-stat${stat}`).querySelector('.stat-difference');
      if(old)old.remove();
    });
  });
}

function signedFmt(value){
  const sign=value>0?'+':value<0?'−':'±';
  return sign+fmt(Math.abs(value));
}

function updateComparison(){
  clearComparison();

  if(currentMode!=='compare'){
    $('toggleDifferenceButton').textContent='ステータス差を表示';
    $('toggleDifferenceButton').setAttribute('aria-pressed','false');
    return;
  }

  const left=sides.left.result?.values;
  const right=sides.right.result?.values;
  if(!left||!right)return;

  const stats=[
    {index:0,id:'Atk',label:'ATK'},
    {index:1,id:'Hp',label:'HP'},
    {index:2,id:'Def',label:'DEF'}
  ];

  stats.forEach(stat=>{
    const lv=num(left[stat.index],0);
    const rv=num(right[stat.index],0);
    const delta=rv-lv;

    if(lv>rv)$(`left-stat${stat.id}`).classList.add('is-higher');
    else if(rv>lv)$(`right-stat${stat.id}`).classList.add('is-higher');

    if(differenceVisible){
      const detail=document.createElement('div');
      detail.className='stat-difference';
      detail.textContent=`差：${signedFmt(delta)}`;
      $(`right-stat${stat.id}`).appendChild(detail);
    }
  });

  $('toggleDifferenceButton').textContent=
    differenceVisible?'ステータス差を隠す':'ステータス差を表示';
  $('toggleDifferenceButton').setAttribute('aria-pressed',String(differenceVisible));
}

function copyConditions(sourceSide,targetSide){
  if(!isReady)return;
  const sourceCharacter=$(`${sourceSide}-character`).value;
  const targetCharacterSelect=$(`${targetSide}-character`);
  targetCharacterSelect.value=sourceCharacter;
  // キャラ変更に伴う餌段階候補を先に再構築
  applyCharacter(targetSide);

  const copyValue=(key)=>$(`${targetSide}-${key}`).value=$(`${sourceSide}-${key}`).value;
  copyValue('level');
  $(`${targetSide}-levelRange`).value=$(`${sourceSide}-levelRange`).value;
  copyValue('stars');
  copyValue('manualBonus');
  copyValue('badgeCount');

  const sourceFood=$(`${sourceSide}-foodStage`).value;
  const targetFood=$(`${targetSide}-foodStage`);
  if([...targetFood.options].some(o=>o.value===sourceFood)) targetFood.value=sourceFood;
  else if(targetFood.options.length) targetFood.selectedIndex=0;

  updateStarPicker(targetSide);
  updateFoodSummary(targetSide);
  calculate(targetSide);
}

// =========================================
// モード切り替え
// =========================================

function setMode(mode){

  currentMode=mode;

  const single=mode==='single';

  $('comparisonGrid').classList.toggle('single-mode',single);

  $('singleMode').classList.toggle('active',single);
  $('compareMode').classList.toggle('active',!single);

  $('left-sideLabel').textContent=
    single?'タタ':'タタ A';
  $('compareTools').hidden=single;
  if(single){ differenceVisible=false; }

  updateComparison();

  // 比較モードに戻した場合は右側の最新計算を確認
  if(!single&&isReady){
    calculate('right');
  }
}


// =========================================
// イベント設定
// =========================================

function bindEvents(){

  // モード切り替え
  $('singleMode').addEventListener('click',()=>{
    setMode('single');
  });

  $('compareMode').addEventListener('click',()=>{
    setMode('compare');
  });

  $('toggleDifferenceButton').addEventListener('click',()=>{
    differenceVisible=!differenceVisible;
    updateComparison();
  });
  $('copyLeftToRightButton').addEventListener('click',()=>copyConditions('left','right'));
  $('copyRightToLeftButton').addEventListener('click',()=>copyConditions('right','left'));

  ['left','right'].forEach(side=>{

    // タタ選択モーダル
    $(`${side}-characterPicker`).addEventListener('click',()=>{
      openCharacterModal(side);
    });

    // タタ
    $(`${side}-character`).addEventListener('change',()=>{
      applyCharacter(side);
    });

    // レベル入力
    $(`${side}-level`).addEventListener('input',()=>{

      const value=clampLevel($(`${side}-level`).value);

      $(`${side}-level`).value=value;
      $(`${side}-levelRange`).value=value;

      calculate(side);
    });

    // スライダー
    $(`${side}-levelRange`).addEventListener('input',()=>{

      const value=clampLevel($(`${side}-levelRange`).value);

      $(`${side}-level`).value=value;

      calculate(side);
    });

    // 星ランク選択ボタン
    $(`${side}-starPicker`).addEventListener('click',()=>{
      openStarModal(side);
    });

    // 星ランク変更
    $(`${side}-stars`).addEventListener('change',()=>{
      updateStarPicker(side);
      calculate(side);
    });

    // 追加バフ
    $(`${side}-manualBonus`).addEventListener('input',()=>{
      calculate(side);
    });

    // バッジ
    $(`${side}-badgeCount`).addEventListener('change',()=>{
      calculate(side);
    });

    // 餌段階
    $(`${side}-foodStage`).addEventListener('change',()=>{
      updateFoodSummary(side);
      calculate(side);
    });
  });

  // レベル調整ボタン
  document.querySelectorAll('[data-step]').forEach(button=>{

    button.addEventListener('click',()=>{

      const side=button.dataset.side;
      const step=Number(button.dataset.step);

      const value=clampLevel(
        Number($(`${side}-level`).value)+step
      );

      $(`${side}-level`).value=value;
      $(`${side}-levelRange`).value=value;

      calculate(side);
    });
  });

  // 最大レベルボタン
  document.querySelectorAll('[data-max]').forEach(button=>{

    button.addEventListener('click',()=>{

      const side=button.dataset.side;

      $(`${side}-level`).value=maxLevelValue;
      $(`${side}-levelRange`).value=maxLevelValue;

      calculate(side);
    });
  });

  // 星ランクモーダルの閉じるボタン
  $('starModalClose').addEventListener('click',closeStarModal);

  // 背景をクリックして閉じる
  $('starModalBackdrop').addEventListener('click',closeStarModal);

  // 星ランク画像をクリックして選択
  $('starImageGrid').addEventListener('click',event=>{

    const button=event.target.closest('.star-image-item');

    if(!button)return;

    selectStar(button.dataset.starValue);
  });

  // タタ選択モーダルを閉じる
  $('characterModalClose').addEventListener('click',closeCharacterModal);

  $('characterModalBackdrop').addEventListener('click',closeCharacterModal);

  // タタ画像をクリックして選択
  $('characterImageGrid').addEventListener('click',event=>{

    const button=event.target.closest('.character-image-item');

    if(!button)return;

    selectCharacter(button.dataset.characterId);
  });

  // Escapeキーで閉じる
  document.addEventListener('keydown',event=>{

    if(event.key==='Escape'){

      if(!$('starModal').hidden){
        closeStarModal();
      }

      if(!$('characterModal').hidden){
        closeCharacterModal();
      }
    }
  });
}


// =========================================
// 初期化
// =========================================

async function initApp(){

  try{

    setApiStatus('APIに接続しています...');

    await apiRequest('/health');

    config=await apiRequest('/config');

    if(
      !Array.isArray(config.characters)||
      !config.tiersByLevel||
      !config.elements
    ){
      throw new Error('APIから取得した設定データが不足しています。');
    }

    // パネルを生成
    $('left-content').innerHTML=createPanelHTML('left');
    $('right-content').innerHTML=createPanelHTML('right');

    setupLevelControls();
    setupStars();
    setupBadges();

    // イベント設定
    bindEvents();

    isReady=true;

    renderCharacters();

    $('app').classList.remove('disabled');

    setApiStatus('API接続済み・データ取得完了','ready');

    // 初期モードは1体のみ
    setMode('single');

  }catch(error){

    isReady=false;

    $('app').classList.add('disabled');

    setApiStatus('API接続エラー','error');

    $('apiStatusText').textContent=
      `API接続エラー：${error.message}`;

    console.error(error);
  }
}


// =========================================
// 起動
// =========================================
initApp();
</script>
</body>
</html>
