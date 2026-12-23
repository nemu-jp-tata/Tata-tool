// ========================================
// タタ配置ツール app.js
// ========================================

// ----------------------------------------
// チップ・プロトコル保持状態
// チップ：1P 3枠 / 2P 3枠
// プロトコル：1P 1枠 / 2P 1枠
// ----------------------------------------
let selectedChipsMap = {
  '1P': [null, null, null],
  '2P': [null, null, null]
};

let selectedProtocolMap = {
  '1P': null,
  '2P': null
};

let activePickerTarget = null;

// ----------------------------------------
// 定数
// ----------------------------------------
const MAX_LEVEL = 8;
const FREE_SLOT_SPECIES = '__FREE_SLOT__';
const LANE_PADDING = 4;

// 参考スクショ一時保管
const MAX_TEMP_SHOTS = 8;
const REF_SHOT_DB_NAME = 'tataBoardRefShotsDB';
const REF_SHOT_DB_VERSION = 1;
const REF_SHOT_STORE_NAME = 'shots';
const REF_ZOOM_LEVELS = [1, 1.75, 2.5, 3.25];

// ----------------------------------------
// ユーティリティ
// ----------------------------------------
function getTataImageUrl(name, ext = 'webp') {
  const folder = /^p_/i.test(name)
    ? './images/tatas/p'
    : './images/tatas/normal';
  return `${folder}/${name}.${ext}`;
}

function getTypeImageUrl(typeName) {
  return `./images/types/${typeName}.webp`;
}

function getStageCellsKey(gridType) {
  return `monsterBoard_cells_${gridType}`;
}

function getDragThreshold(pointerType) {
  return pointerType === 'touch' ? 6 : 4;
}

function getDragOffsetY() {
  // 指のすぐ近くで追従・ドロップ（少し上にずらしたい場合は -16 などに変更）
  return 0;
}

function isScrollLaneVisible() {
  if (!scrollLane) {
    return false;
  }
  return window.getComputedStyle(scrollLane).display !== 'none';
}

// トースト通知（alert代替）
const toastMessageEl = document.getElementById('toastMessage');
let toastTimer = null;

function showToast(message, type = 'info') {
  if (!toastMessageEl) {
    return;
  }
  toastMessageEl.textContent = message;
  toastMessageEl.className = `toast-message show ${type === 'warn' ? 'warn' : ''}`;
  if (type === 'warn' && navigator.vibrate) {
    try {
      navigator.vibrate(25);
    } catch (err) {}
  }
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastMessageEl.classList.remove('show');
  }, 2200);
}

// モーダル・ドロワー表示中の背景スクロール固定
function updateBodyScrollLock() {
  const hasOpenModal =
    pickerOverlay?.classList.contains('open') ||
    cellEditPopover?.classList.contains('open') ||
    helpOverlay?.classList.contains('open') ||
    drawerOverlay?.classList.contains('open') ||
    refShotViewer?.classList.contains('open');
  document.body.classList.toggle('modal-open', Boolean(hasOpenModal));
}

// ========================================
// ロードアウトバーとゴミ箱の表示・非表示
// ========================================
function updateChipsetAreaVisibility(isZombieStage) {
  const loadoutBar = document.getElementById('loadoutBar');
  const stageTrashBar = document.getElementById('stageTrashBar');

  if (loadoutBar) {
    loadoutBar.style.display = isZombieStage ? 'flex' : 'none';
  }
  if (stageTrashBar) {
    stageTrashBar.style.display = isZombieStage ? 'none' : 'flex';
  }
  if (!isZombieStage) {
    closePickerModal();
  }
}

// ========================================
// チップ・プロトコル スロット描画
// ========================================
function applyChipsToSlots() {
  ['1P', '2P'].forEach(player => {
    const chips = selectedChipsMap[player] || [null, null, null];
    const slots = document.querySelectorAll(`.chipset-slot[data-player="${player}"]`);

    slots.forEach((slot, index) => {
      slot.innerHTML = '';
      const chip = chips[index];

      if (chip) {
        slot.innerHTML = `
          <img
            src="${chip.img}"
            alt="${chip.name}"
            title="[${player}] ${chip.name}"
            style="max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; border-radius: 3px; display: block; margin: auto;"
            onerror="this.outerHTML='<span style=\\'font-size:8px; color:#fff; line-height:1.1; text-align:center;\\'>${chip.name}</span>';">
        `;
      }
    });
  });
}

function applyProtocolToSlot() {
  ['1P', '2P'].forEach(player => {
    const slot = document.querySelector(`.protocol-slot[data-player="${player}"]`);
    if (!slot) {
      return;
    }

    slot.innerHTML = '';
    const protocol = selectedProtocolMap[player];

    if (protocol) {
      slot.innerHTML = `
        <img
          src="${protocol.img}"
          alt="${protocol.name}"
          title="[${player}] ${protocol.name}"
          style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;"
          onerror="this.outerHTML='<span style=\\'font-size:7px; color:#fff; line-height:1.1; text-align:center;\\'>${protocol.name}</span>';">
      `;
    }
  });
}

// ========================================
// モーダル制御（チップ / プロトコル選択）
// ========================================
const pickerOverlay = document.getElementById('pickerOverlay');
const pickerEyebrow = document.getElementById('pickerEyebrow');
const pickerTitle = document.getElementById('pickerTitle');
const pickerHint = document.getElementById('pickerHint');
const pickerGrid = document.getElementById('pickerGrid');
const pickerCloseBtn = document.getElementById('pickerCloseBtn');
const pickerClearSlotBtn = document.getElementById('pickerClearSlotBtn');

function openPickerModal(target) {
  if (!pickerOverlay || currentGridType !== '6') {
    return;
  }

  closeCellEditModal();
  activePickerTarget = target;

  if (pickerEyebrow) {
    pickerEyebrow.textContent = `${target.player} 視点枠`;
    pickerEyebrow.className = `picker-eyebrow ${target.player === '1P' ? 'p1' : 'p2'}`;
  }

  if (target.kind === 'chip') {
    if (pickerTitle) {
      pickerTitle.textContent = `チップ選択（${target.slotIndex + 1}枠目）`;
    }
    if (pickerHint) {
      pickerHint.textContent = 'タップで即反映（同じチップは重複不可）';
    }
    renderChipPickerOptions(target);
  } else {
    if (pickerTitle) {
      pickerTitle.textContent = 'プロトコル選択';
    }
    if (pickerHint) {
      pickerHint.textContent = 'タップすると即反映されます';
    }
    renderProtocolPickerOptions(target);
  }

  pickerOverlay.classList.add('open');
  pickerOverlay.setAttribute('aria-hidden', 'false');
  updateBodyScrollLock();
}

function closePickerModal() {
  if (!pickerOverlay) {
    return;
  }
  pickerOverlay.classList.remove('open');
  pickerOverlay.setAttribute('aria-hidden', 'true');
  activePickerTarget = null;
  updateBodyScrollLock();
}

function renderChipPickerOptions(target) {
  if (!pickerGrid) {
    return;
  }
  pickerGrid.innerHTML = '';

  const list = typeof chipsetList !== 'undefined' ? chipsetList : [];
  const playerChips = selectedChipsMap[target.player] || [null, null, null];
  const currentSlotChip = playerChips[target.slotIndex] || null;

  list.forEach(chip => {
    const isCurrentSlot = currentSlotChip && currentSlotChip.id === chip.id;
    const isUsedInOtherSlot = playerChips.some(
      (c, idx) => c && c.id === chip.id && idx !== target.slotIndex
    );

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `picker-option ${isCurrentSlot ? 'current-item' : ''} ${isUsedInOtherSlot ? 'disabled-dup' : ''}`;
    btn.setAttribute('aria-label', chip.name);

    btn.innerHTML = `
      <img
        src="${chip.img}"
        alt="${chip.name}"
        draggable="false"
        loading="lazy"
        decoding="async"
        style="max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; pointer-events: none; display: block; margin: auto;"
        onerror="this.outerHTML='<div class=\\'no-image-badge\\'>🌸 no image 🌸</div>';">
      ${isUsedInOtherSlot ? '<span class="picker-dup-badge">使用中</span>' : ''}
    `;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();

      if (isUsedInOtherSlot) {
        showToast(`[${target.player}] 「${chip.name}」は既に別の枠に設定済みです`, 'warn');
        return;
      }

      if (!selectedChipsMap[target.player]) {
        selectedChipsMap[target.player] = [null, null, null];
      }

      selectedChipsMap[target.player][target.slotIndex] = chip;
      applyChipsToSlots();
      saveBoardState();
      closePickerModal();
    });

    pickerGrid.appendChild(btn);
  });
}

function renderProtocolPickerOptions(target) {
  if (!pickerGrid) {
    return;
  }
  pickerGrid.innerHTML = '';

  const list = typeof protocolsetList !== 'undefined' ? protocolsetList : [];
  const currentProtocol = selectedProtocolMap[target.player] || null;

  if (list.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.style.cssText = 'grid-column: 1 / -1; text-align: center; padding: 16px; font-size: 12px; color: #94a3b8;';
    emptyMsg.textContent = 'プロトコルデータ（protocolset.js）が見つかりません。';
    pickerGrid.appendChild(emptyMsg);
    return;
  }

  list.forEach(protocol => {
    const isCurrent = currentProtocol && currentProtocol.id === protocol.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `picker-option ${isCurrent ? 'current-item' : ''}`;
    btn.setAttribute('aria-label', protocol.name);

    btn.innerHTML = `
      <img
        src="${protocol.img}"
        alt="${protocol.name}"
        draggable="false"
        loading="lazy"
        decoding="async"
        style="max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; pointer-events: none; display: block; margin: auto;"
        onerror="this.outerHTML='<div class=\\'no-image-badge\\'>🌸 no image 🌸</div>';">
    `;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedProtocolMap[target.player] = protocol;
      applyProtocolToSlot();
      saveBoardState();
      closePickerModal();
    });

    pickerGrid.appendChild(btn);
  });
}

pickerClearSlotBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!activePickerTarget) {
    return;
  }

  if (activePickerTarget.kind === 'chip') {
    if (!selectedChipsMap[activePickerTarget.player]) {
      selectedChipsMap[activePickerTarget.player] = [null, null, null];
    }
    selectedChipsMap[activePickerTarget.player][activePickerTarget.slotIndex] = null;
    applyChipsToSlots();
  } else {
    selectedProtocolMap[activePickerTarget.player] = null;
    applyProtocolToSlot();
  }

  saveBoardState();
  closePickerModal();
});

pickerCloseBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  closePickerModal();
});

pickerOverlay?.addEventListener('click', (e) => {
  if (e.target === pickerOverlay) {
    closePickerModal();
  }
});

document.querySelectorAll('.chipset-slot').forEach(slot => {
  slot.addEventListener('click', (e) => {
    e.stopPropagation();
    const player = slot.dataset.player;
    const slotIndex = Number(slot.dataset.slotIndex);
    if (player && !Number.isNaN(slotIndex)) {
      openPickerModal({ kind: 'chip', player, slotIndex });
    }
  });
});

document.querySelectorAll('.protocol-slot').forEach(slot => {
  slot.addEventListener('click', (e) => {
    e.stopPropagation();
    const player = slot.dataset.player;
    if (player) {
      openPickerModal({ kind: 'protocol', player, slotIndex: 0 });
    }
  });
});

// ========================================
// モンスターデータ
// ========================================
const allMonsters = rawMonstersData.map(m => ({
  name: m.name,
  species: m.species,
  attr: m.type,
  tier: 'T' + m.T,
  tierNum: m.T,
  type: m.role
}));

const speciesTiersMap = {};

allMonsters.forEach(m => {
  if (!speciesTiersMap[m.species]) {
    speciesTiersMap[m.species] = [];
  }
  if (!speciesTiersMap[m.species].includes(m.tierNum)) {
    speciesTiersMap[m.species].push(m.tierNum);
  }
});

Object.keys(speciesTiersMap).forEach(species => {
  speciesTiersMap[species].sort((a, b) => a - b);
});

const speciesList = Array.from(new Set(allMonsters.map(m => m.species)));

// ========================================
// 現在の状態・DOM要素
// ========================================
let currentSelected = null;
let currentBulkTier = 1;
let currentGridType = localStorage.getItem('monsterBoard_gridType') || '5';
let currentPlayer = '1P';
let draggingItem = null;
let editingCell = null;
let editingCellIndex = -1;
let suppressNextClickUntil = 0;
let suppressModalBackdropCloseUntil = 0;

const dragGhost = document.getElementById('dragGhost');
const mainGrid = document.getElementById('mainGrid');
const playerSwitchContainer = document.getElementById('playerSwitchContainer');
const btn1P = document.getElementById('btn1P');
const btn2P = document.getElementById('btn2P');
const normalStageBtn = document.getElementById('normalStageBtn');
const zombieStageBtn = document.getElementById('zombieStageBtn');
const dojoStageBtn = document.getElementById('dojoStageBtn');
const selectedNameEl = document.getElementById('selectedName');
const boardNotice = document.getElementById('boardNotice');
const boardFrame = document.getElementById('boardFrame');
const monsterFrame = document.getElementById('monsterFrame');
const monsterGrid = document.getElementById('monsterGrid');
const scrollLane = document.getElementById('scrollLane');
const scrollLaneThumb = document.getElementById('scrollLaneThumb');

// 設置済みタタ編集用小型モーダル要素
const cellEditPopover = document.getElementById('cellEditPopover');
const cellEditName = document.getElementById('cellEditName');
const cellTierBlock = document.getElementById('cellTierBlock');
const cellTierTabs = document.getElementById('cellTierTabs');
const cellLevelBlock = document.getElementById('cellLevelBlock');
const cellLevelGrid = document.getElementById('cellLevelGrid');

// 参考スクショ一時保管UI要素
const tabTataBtn = document.getElementById('tabTataBtn');
const tabRefBtn = document.getElementById('tabRefBtn');
const refShotCountBadge = document.getElementById('refShotCountBadge');
const refShotPanel = document.getElementById('refShotPanel');
const refShotInput = document.getElementById('refShotInput');
const refShotCountText = document.getElementById('refShotCountText');
const refShotAddBtn = document.getElementById('refShotAddBtn');
const refShotClearAllBtn = document.getElementById('refShotClearAllBtn');
const refShotEmpty = document.getElementById('refShotEmpty');
const refShotEmptyAddBtn = document.getElementById('refShotEmptyAddBtn');
const refShotMain = document.getElementById('refShotMain');
const refShotPreviewImg = document.getElementById('refShotPreviewImg');
const refShotPrevBtn = document.getElementById('refShotPrevBtn');
const refShotNextBtn = document.getElementById('refShotNextBtn');
const refShotIndexBadge = document.getElementById('refShotIndexBadge');
const refShotExpandBtn = document.getElementById('refShotExpandBtn');
const refShotThumbs = document.getElementById('refShotThumbs');

// 参考スクショ全画面ビューア要素
const refShotViewer = document.getElementById('refShotViewer');
const refShotViewerTitle = document.getElementById('refShotViewerTitle');
const refShotViewerCloseBtn = document.getElementById('refShotViewerCloseBtn');
const refShotZoomOutBtn = document.getElementById('refShotZoomOutBtn');
const refShotZoomResetBtn = document.getElementById('refShotZoomResetBtn');
const refShotZoomInBtn = document.getElementById('refShotZoomInBtn');
const refShotViewerBody = document.getElementById('refShotViewerBody');
const refShotViewerImg = document.getElementById('refShotViewerImg');
const refShotViewerPrevBtn = document.getElementById('refShotViewerPrevBtn');
const refShotViewerDeleteBtn = document.getElementById('refShotViewerDeleteBtn');
const refShotViewerNextBtn = document.getElementById('refShotViewerNextBtn');

// ========================================
// 選択中表示＆パレットのハイライト軽量更新
// ========================================
function updateSelectedLabel() {
  if (!selectedNameEl) {
    return;
  }
  if (!currentSelected) {
    selectedNameEl.textContent = 'なし';
    return;
  }
  selectedNameEl.textContent =
    currentSelected.species === FREE_SLOT_SPECIES
      ? '自由枠'
      : `${currentSelected.name} (T${currentSelected.tierNum})`;
}

function updateMonsterSelectionUI() {
  updateSelectedLabel();
  if (!monsterGrid) {
    return;
  }
  monsterGrid.querySelectorAll('.monster-item').forEach(el => {
    const sp = el.dataset.species || '';
    const tier = el.dataset.tier || '';
    const isMatch =
      currentSelected &&
      currentSelected.species === sp &&
      (sp === FREE_SLOT_SPECIES || String(currentSelected.tierNum) === tier);
    el.classList.toggle('active', Boolean(isMatch));
  });
}

// ========================================
// スマホ右側スクロールバー制御
// （スマホの通常スクロールと同じ使用感：下に動かすと一覧は上へ、上に動かすと一覧は下へ）
// ========================================
monsterGrid?.addEventListener('touchmove', (e) => {
  if (isScrollLaneVisible() && e.cancelable) {
    e.preventDefault();
  }
}, { passive: false });

function updateScrollLaneThumb() {
  if (!monsterGrid || !scrollLane || !scrollLaneThumb) {
    return;
  }
  const trackHeight = Math.max(0, scrollLane.clientHeight - LANE_PADDING * 2);
  const clientH = monsterGrid.clientHeight;
  const scrollH = monsterGrid.scrollHeight;
  const maxScroll = Math.max(0, scrollH - clientH);

  if (maxScroll <= 0 || trackHeight <= 0) {
    scrollLane.classList.add('is-disabled');
    scrollLaneThumb.style.height = `${trackHeight}px`;
    scrollLaneThumb.style.transform = 'translate3d(-50%, 0, 0)';
    return;
  }

  scrollLane.classList.remove('is-disabled');
  const thumbHeight = Math.max(
    36,
    Math.min(trackHeight, Math.round(trackHeight * (clientH / scrollH)))
  );
  const travel = Math.max(0, trackHeight - thumbHeight);
  const ratio = Math.max(0, Math.min(1, monsterGrid.scrollTop / maxScroll));

  scrollLaneThumb.style.height = `${thumbHeight}px`;
  scrollLaneThumb.style.transform = `translate3d(-50%, ${Math.round(ratio * travel)}px, 0)`;
}

monsterGrid?.addEventListener('scroll', updateScrollLaneThumb, { passive: true });
window.addEventListener('resize', updateScrollLaneThumb);
window.addEventListener('orientationchange', () => {
  setTimeout(updateScrollLaneThumb, 120);
});

if (scrollLane && monsterGrid && scrollLaneThumb) {
  let activeLanePointerId = null;
  let laneStartY = 0;
  let laneStartScrollTop = 0;

  scrollLane.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (activeLanePointerId !== null) {
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    const maxScroll = Math.max(0, monsterGrid.scrollHeight - monsterGrid.clientHeight);
    if (maxScroll <= 0) {
      return;
    }

    activeLanePointerId = e.pointerId;
    laneStartY = e.clientY;
    laneStartScrollTop = monsterGrid.scrollTop;
    scrollLane.classList.add('active');
    try {
      scrollLane.setPointerCapture(e.pointerId);
    } catch (err) {}
  });

  scrollLane.addEventListener('pointermove', (e) => {
    if (activeLanePointerId !== e.pointerId) {
      return;
    }
    if (e.cancelable) {
      e.preventDefault();
    }
    const maxScroll = Math.max(0, monsterGrid.scrollHeight - monsterGrid.clientHeight);
    if (maxScroll <= 0) {
      return;
    }
    const rect = scrollLane.getBoundingClientRect();
    const trackHeight = Math.max(1, rect.height - LANE_PADDING * 2);
    const thumbHeight = scrollLaneThumb.offsetHeight || 36;
    const travel = Math.max(1, trackHeight - thumbHeight);
    // スマホの通常スクロールと同じ使用感：指を下に動かすと一覧は上へ、上に動かすと下へ
    const dy = e.clientY - laneStartY;
    monsterGrid.scrollTop = Math.min(
      maxScroll,
      Math.max(0, laneStartScrollTop - (dy / travel) * maxScroll)
    );
    updateScrollLaneThumb();
  });

  function endLaneDrag(e) {
    if (activeLanePointerId !== e.pointerId) {
      return;
    }
    activeLanePointerId = null;
    scrollLane.classList.remove('active');
    try {
      scrollLane.releasePointerCapture(e.pointerId);
    } catch (err) {}
  }

  scrollLane.addEventListener('pointerup', endLaneDrag);
  scrollLane.addEventListener('pointercancel', endLaneDrag);
}

// ========================================
// 参考スクショ一時保管（タブ切替・IndexedDB保存・全画面拡大）
// ========================================
let refShotDbPromise = null;
let tempRefShots = [];
let activeRefShotIndex = 0;
let refZoomIndex = 0;
let clearAllArmed = false;
let clearAllArmedTimer = null;

function switchPaletteTab(tab) {
  const isRef = tab === 'ref';
  monsterFrame?.classList.toggle('mode-ref', isRef);

  tabTataBtn?.classList.toggle('active', !isRef);
  tabTataBtn?.setAttribute('aria-selected', String(!isRef));
  tabRefBtn?.classList.toggle('active', isRef);
  tabRefBtn?.setAttribute('aria-selected', String(isRef));

  if (refShotPanel) {
    refShotPanel.hidden = !isRef;
  }

  if (!isRef) {
    resetClearAllConfirm();
    requestAnimationFrame(updateScrollLaneThumb);
  }
}

function resetClearAllConfirm() {
  clearAllArmed = false;
  if (clearAllArmedTimer) {
    clearTimeout(clearAllArmedTimer);
    clearAllArmedTimer = null;
  }
  if (refShotClearAllBtn) {
    refShotClearAllBtn.textContent = '全削除';
    refShotClearAllBtn.classList.remove('is-armed');
  }
}

function openRefShotDB() {
  if (!('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (refShotDbPromise) {
    return refShotDbPromise;
  }
  refShotDbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(REF_SHOT_DB_NAME, REF_SHOT_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(REF_SHOT_STORE_NAME)) {
          db.createObjectStore(REF_SHOT_STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch (err) {
      resolve(null);
    }
  });
  return refShotDbPromise;
}

async function dbGetAllRefShots() {
  const db = await openRefShotDB();
  if (!db) {
    return [];
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REF_SHOT_STORE_NAME, 'readonly');
      const store = tx.objectStore(REF_SHOT_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch (err) {
      resolve([]);
    }
  });
}

async function dbPutRefShot(record) {
  const db = await openRefShotDB();
  if (!db) {
    return false;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REF_SHOT_STORE_NAME, 'readwrite');
      tx.objectStore(REF_SHOT_STORE_NAME).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (err) {
      resolve(false);
    }
  });
}

async function dbDeleteRefShot(id) {
  const db = await openRefShotDB();
  if (!db) {
    return false;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REF_SHOT_STORE_NAME, 'readwrite');
      tx.objectStore(REF_SHOT_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (err) {
      resolve(false);
    }
  });
}

async function dbClearRefShots() {
  const db = await openRefShotDB();
  if (!db) {
    return false;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REF_SHOT_STORE_NAME, 'readwrite');
      tx.objectStore(REF_SHOT_STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (err) {
      resolve(false);
    }
  });
}

function revokeShotUrl(shot) {
  if (shot?.url) {
    try {
      URL.revokeObjectURL(shot.url);
    } catch (err) {}
  }
}

function isImageFile(file) {
  if (!file) {
    return false;
  }
  if (file.type && file.type.startsWith('image/')) {
    return true;
  }
  return /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif)$/i.test(file.name || '');
}

function applyRefZoom() {
  const zoom = REF_ZOOM_LEVELS[refZoomIndex] || 1;
  const isZoomed = zoom > 1;

  refShotViewerBody?.classList.toggle('is-zoomed', isZoomed);
  if (refShotViewerImg) {
    refShotViewerImg.style.width = isZoomed ? `${Math.round(zoom * 100)}%` : '';
  }
  if (refShotZoomResetBtn) {
    refShotZoomResetBtn.textContent = isZoomed ? `${Math.round(zoom * 100)}%` : 'フィット';
  }
  if (refShotZoomOutBtn) {
    refShotZoomOutBtn.disabled = refZoomIndex <= 0;
  }
  if (refShotZoomInBtn) {
    refShotZoomInBtn.disabled = refZoomIndex >= REF_ZOOM_LEVELS.length - 1;
  }
  if (!isZoomed && refShotViewerBody) {
    refShotViewerBody.scrollTop = 0;
    refShotViewerBody.scrollLeft = 0;
  }
}

function syncRefShotViewer() {
  if (!refShotViewer?.classList.contains('open')) {
    return;
  }
  const count = tempRefShots.length;
  if (count === 0) {
    closeRefShotViewer();
    return;
  }
  const shot = tempRefShots[activeRefShotIndex];
  if (refShotViewerTitle) {
    refShotViewerTitle.textContent = `参考スクショ（${activeRefShotIndex + 1} / ${count}）`;
  }
  if (refShotViewerImg && shot) {
    refShotViewerImg.src = shot.url;
  }
  const disableNav = count <= 1;
  if (refShotViewerPrevBtn) {
    refShotViewerPrevBtn.disabled = disableNav;
  }
  if (refShotViewerNextBtn) {
    refShotViewerNextBtn.disabled = disableNav;
  }
}

function openRefShotViewer() {
  if (!refShotViewer || tempRefShots.length === 0) {
    return;
  }
  refZoomIndex = 0;
  refShotViewer.classList.add('open');
  refShotViewer.setAttribute('aria-hidden', 'false');
  applyRefZoom();
  syncRefShotViewer();
  updateBodyScrollLock();
}

function closeRefShotViewer() {
  if (!refShotViewer) {
    return;
  }
  refShotViewer.classList.remove('open');
  refShotViewer.setAttribute('aria-hidden', 'true');
  refZoomIndex = 0;
  applyRefZoom();
  updateBodyScrollLock();
}

function renderRefShots() {
  const count = tempRefShots.length;

  if (count === 0) {
    activeRefShotIndex = 0;
  } else {
    activeRefShotIndex = Math.max(0, Math.min(count - 1, activeRefShotIndex));
  }

  if (refShotCountBadge) {
    refShotCountBadge.textContent = String(count);
    refShotCountBadge.classList.toggle('has-items', count > 0);
  }
  if (refShotCountText) {
    refShotCountText.textContent = `保管中: ${count} / ${MAX_TEMP_SHOTS}枚`;
  }
  if (refShotAddBtn) {
    refShotAddBtn.disabled = count >= MAX_TEMP_SHOTS;
  }
  if (refShotClearAllBtn) {
    refShotClearAllBtn.disabled = count === 0;
  }

  const hasItems = count > 0;
  if (refShotEmpty) {
    refShotEmpty.hidden = hasItems;
  }
  if (refShotMain) {
    refShotMain.hidden = !hasItems;
  }

  if (!hasItems) {
    if (refShotThumbs) {
      refShotThumbs.innerHTML = '';
    }
    if (refShotPreviewImg) {
      refShotPreviewImg.removeAttribute('src');
    }
    resetClearAllConfirm();
    syncRefShotViewer();
    return;
  }

  const currentShot = tempRefShots[activeRefShotIndex];
  if (refShotPreviewImg && currentShot) {
    refShotPreviewImg.src = currentShot.url;
  }
  if (refShotIndexBadge) {
    refShotIndexBadge.textContent = `${activeRefShotIndex + 1} / ${count}`;
  }
  if (refShotPrevBtn) {
    refShotPrevBtn.hidden = count <= 1;
  }
  if (refShotNextBtn) {
    refShotNextBtn.hidden = count <= 1;
  }

  if (refShotThumbs) {
    refShotThumbs.innerHTML = '';
    tempRefShots.forEach((shot, index) => {
      const thumbBtn = document.createElement('button');
      thumbBtn.type = 'button';
      thumbBtn.className = `ref-shot-thumb ${index === activeRefShotIndex ? 'active' : ''}`;
      thumbBtn.setAttribute('aria-label', `${index + 1}枚目の参考スクショを表示`);

      const img = document.createElement('img');
      img.src = shot.url;
      img.alt = `参考スクショ ${index + 1}`;
      img.draggable = false;

      const numBadge = document.createElement('span');
      numBadge.className = 'ref-thumb-num';
      numBadge.textContent = String(index + 1);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ref-thumb-delete';
      delBtn.setAttribute('aria-label', `${index + 1}枚目を削除`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeRefShotById(shot.id);
      });

      thumbBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        activeRefShotIndex = index;
        renderRefShots();
      });

      thumbBtn.appendChild(img);
      thumbBtn.appendChild(numBadge);
      thumbBtn.appendChild(delBtn);
      refShotThumbs.appendChild(thumbBtn);
    });
  }

  syncRefShotViewer();
}

function stepRefShot(delta) {
  const count = tempRefShots.length;
  if (count <= 1) {
    return;
  }
  activeRefShotIndex = (activeRefShotIndex + delta + count) % count;
  refZoomIndex = 0;
  applyRefZoom();
  renderRefShots();
}

async function addRefShotFiles(fileList) {
  resetClearAllConfirm();
  const files = Array.from(fileList || []);
  const imageFiles = files.filter(isImageFile);

  if (imageFiles.length === 0) {
    if (files.length > 0) {
      showToast('画像ファイルを選択してください', 'warn');
    }
    return;
  }

  const remaining = MAX_TEMP_SHOTS - tempRefShots.length;
  if (remaining <= 0) {
    showToast(`参考スクショは最大${MAX_TEMP_SHOTS}枚まで保管できます`, 'warn');
    return;
  }

  const targets = imageFiles.slice(0, remaining);
  const firstAddedIndex = tempRefShots.length;
  let addedCount = 0;
  let savedAllToDb = true;

  for (let i = 0; i < targets.length; i++) {
    const file = targets[i];
    let blob = file;
    try {
      if (typeof file.arrayBuffer === 'function') {
        const buf = await file.arrayBuffer();
        blob = new Blob([buf], { type: file.type || 'image/png' });
      }
    } catch (err) {
      blob = file;
    }

    const record = {
      id: `shot_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 8)}`,
      blob,
      name: file.name || '',
      createdAt: Date.now() + i
    };

    const persisted = await dbPutRefShot(record);
    if (!persisted) {
      savedAllToDb = false;
    }

    tempRefShots.push({
      ...record,
      url: URL.createObjectURL(blob)
    });
    addedCount++;
  }

  if (addedCount > 0) {
    activeRefShotIndex = firstAddedIndex;
    renderRefShots();
    if (imageFiles.length > remaining) {
      showToast(`最大${MAX_TEMP_SHOTS}枚までのため、先頭${addedCount}枚を追加しました`, 'warn');
    } else if (!savedAllToDb) {
      showToast(`${addedCount}枚追加しました（このページ表示中のみ保持）`);
    } else {
      showToast(`参考スクショを${addedCount}枚追加しました`);
    }
  }
}

async function removeRefShotById(id) {
  resetClearAllConfirm();
  const idx = tempRefShots.findIndex(s => s.id === id);
  if (idx === -1) {
    return;
  }
  const [removed] = tempRefShots.splice(idx, 1);
  revokeShotUrl(removed);
  await dbDeleteRefShot(id);

  if (tempRefShots.length === 0) {
    activeRefShotIndex = 0;
  } else if (activeRefShotIndex >= tempRefShots.length) {
    activeRefShotIndex = tempRefShots.length - 1;
  }

  renderRefShots();
  showToast('参考スクショを削除しました');
}

async function clearAllRefShots() {
  if (tempRefShots.length === 0) {
    return;
  }
  tempRefShots.forEach(revokeShotUrl);
  tempRefShots = [];
  activeRefShotIndex = 0;
  resetClearAllConfirm();
  await dbClearRefShots();
  renderRefShots();
  showToast('参考スクショをすべて削除しました');
}

function triggerRefShotFilePicker() {
  resetClearAllConfirm();
  if (tempRefShots.length >= MAX_TEMP_SHOTS) {
    showToast(`参考スクショは最大${MAX_TEMP_SHOTS}枚まで保管できます`, 'warn');
    return;
  }
  refShotInput?.click();
}

function initRefShots() {
  tabTataBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchPaletteTab('tata');
  });

  tabRefBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchPaletteTab('ref');
  });

  refShotAddBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerRefShotFilePicker();
  });

  refShotEmptyAddBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerRefShotFilePicker();
  });

  refShotInput?.addEventListener('change', async (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await addRefShotFiles(files);
    }
    if (refShotInput) {
      refShotInput.value = '';
    }
  });

  refShotClearAllBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (tempRefShots.length === 0) {
      return;
    }
    if (!clearAllArmed) {
      clearAllArmed = true;
      refShotClearAllBtn.textContent = 'もう一度で削除';
      refShotClearAllBtn.classList.add('is-armed');
      if (clearAllArmedTimer) {
        clearTimeout(clearAllArmedTimer);
      }
      clearAllArmedTimer = setTimeout(resetClearAllConfirm, 3000);
      return;
    }
    clearAllRefShots();
  });

  refShotPrevBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    stepRefShot(-1);
  });

  refShotNextBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    stepRefShot(1);
  });

  refShotPreviewImg?.addEventListener('click', (e) => {
    e.stopPropagation();
    openRefShotViewer();
  });

  refShotExpandBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    openRefShotViewer();
  });

  // 全画面ビューア操作
  refShotViewerCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeRefShotViewer();
  });

  refShotZoomOutBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (refZoomIndex > 0) {
      refZoomIndex--;
      applyRefZoom();
    }
  });

  refShotZoomResetBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    refZoomIndex = 0;
    applyRefZoom();
  });

  refShotZoomInBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (refZoomIndex < REF_ZOOM_LEVELS.length - 1) {
      refZoomIndex++;
      applyRefZoom();
    }
  });

  refShotViewerPrevBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    stepRefShot(-1);
  });

  refShotViewerNextBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    stepRefShot(1);
  });

  refShotViewerDeleteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const shot = tempRefShots[activeRefShotIndex];
    if (shot) {
      removeRefShotById(shot.id);
    }
  });

  let lastViewerImgTapAt = 0;
  refShotViewerImg?.addEventListener('click', (e) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastViewerImgTapAt < 300) {
      refZoomIndex = refZoomIndex === 0 ? 1 : 0;
      applyRefZoom();
      lastViewerImgTapAt = 0;
    } else {
      lastViewerImgTapAt = now;
    }
  });

  refShotViewerBody?.addEventListener('click', (e) => {
    if (e.target === refShotViewerBody) {
      closeRefShotViewer();
    }
  });

  refShotViewer?.addEventListener('click', (e) => {
    if (e.target === refShotViewer) {
      closeRefShotViewer();
    }
  });

  // PC向け：ドロップ追加
  refShotPanel?.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types && Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      refShotPanel.classList.add('is-drag-over');
    }
  });

  refShotPanel?.addEventListener('dragleave', (e) => {
    if (!refShotPanel.contains(e.relatedTarget)) {
      refShotPanel.classList.remove('is-drag-over');
    }
  });

  refShotPanel?.addEventListener('drop', (e) => {
    refShotPanel.classList.remove('is-drag-over');
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      addRefShotFiles(e.dataTransfer.files);
    }
  });

  // PC向け：Ctrl+V で画像貼り付け
  document.addEventListener('paste', (e) => {
    const activeEl = document.activeElement;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.isContentEditable)
    ) {
      return;
    }
    const items = e.clipboardData?.items;
    if (!items) {
      return;
    }
    const imageFiles = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          imageFiles.push(file);
        }
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      switchPaletteTab('ref');
      addRefShotFiles(imageFiles);
    }
  });

  window.addEventListener('beforeunload', () => {
    tempRefShots.forEach(revokeShotUrl);
  });

  renderRefShots();

  dbGetAllRefShots().then(records => {
    const validRecords = records
      .filter(r => r && r.id && r.blob)
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      .slice(0, MAX_TEMP_SHOTS);

    if (validRecords.length === 0) {
      return;
    }

    const existingIds = new Set(tempRefShots.map(s => s.id));
    validRecords.forEach(record => {
      if (existingIds.has(record.id)) {
        return;
      }
      tempRefShots.push({
        id: record.id,
        blob: record.blob,
        name: record.name || '',
        createdAt: record.createdAt || 0,
        url: URL.createObjectURL(record.blob)
      });
    });

    tempRefShots.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    if (tempRefShots.length > MAX_TEMP_SHOTS) {
      tempRefShots.splice(MAX_TEMP_SHOTS).forEach(revokeShotUrl);
    }
    renderRefShots();
  });
}

// ========================================
// 設置済みタタ編集モーダル制御
// ========================================
function closeCellEditModal() {
  if (!cellEditPopover) {
    return;
  }
  cellEditPopover.classList.remove('open');
  cellEditPopover.setAttribute('aria-hidden', 'true');
  editingCell = null;
  editingCellIndex = -1;
  updateBodyScrollLock();
}

function removeEditingCell() {
  let targetCell = editingCell;
  if (
    (!targetCell || !mainGrid?.contains(targetCell)) &&
    editingCellIndex >= 0 &&
    mainGrid
  ) {
    targetCell = mainGrid.children[editingCellIndex] || null;
  }

  if (!targetCell) {
    showToast('削除対象のマスが見つかりません', 'warn');
    closeCellEditModal();
    return;
  }

  targetCell.innerHTML = '';
  targetCell.className = 'cell';
  delete targetCell.dataset.level;
  saveBoardState();
  closeCellEditModal();
  showToast('このマスから外しました');
}

function openCellEditModal(cell) {
  const monsterEl = getCellMonsterElement(cell);
  if (!monsterEl || !cellEditPopover) {
    return;
  }

  const species = monsterEl.dataset ? monsterEl.dataset.species : '';
  const currentTierNum = Number(monsterEl.dataset ? monsterEl.dataset.tier : 0);
  const currentLevel = Number(cell.dataset.level || 0);

  editingCell = cell;
  editingCellIndex = mainGrid ? Array.from(mainGrid.children).indexOf(cell) : -1;
  suppressModalBackdropCloseUntil = Date.now() + 200;

  if (species === FREE_SLOT_SPECIES) {
    if (cellEditName) {
      cellEditName.textContent = '自由枠';
    }
    if (cellTierBlock) {
      cellTierBlock.style.display = 'none';
    }
  } else {
    const monsterObj = allMonsters.find(
      m => m.species === species && m.tierNum === currentTierNum
    );
    if (cellEditName) {
      cellEditName.textContent = monsterObj
        ? `${monsterObj.name} (T${currentTierNum})`
        : `${species} (T${currentTierNum})`;
    }
    if (cellTierBlock) {
      cellTierBlock.style.display = 'block';
    }
    renderCellTierTabs(cell, species, currentTierNum);
  }

  if (cellLevelBlock) {
    if (currentGridType === '6') {
      cellLevelBlock.style.display = 'block';
      renderCellLevelButtons(cell, currentLevel);
    } else {
      cellLevelBlock.style.display = 'none';
    }
  }

  cellEditPopover.classList.add('open');
  cellEditPopover.setAttribute('aria-hidden', 'false');
  updateBodyScrollLock();
}

function renderCellTierTabs(cell, species, activeTierNum) {
  if (!cellTierTabs) {
    return;
  }
  cellTierTabs.innerHTML = '';

  const tiers = speciesTiersMap[species] || [];
  tiers.forEach(tierNum => {
    const tabBtn = document.createElement('button');
    tabBtn.type = 'button';
    tabBtn.className = `cell-tier-tab ${tierNum === activeTierNum ? 'active' : ''}`;
    tabBtn.textContent = `T${tierNum}`;

    tabBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetMonster = allMonsters.find(
        m => m.species === species && m.tierNum === tierNum
      );
      if (!targetMonster) {
        return;
      }

      const monsterEl = getCellMonsterElement(cell);
      const player = monsterEl?.dataset?.player || (currentGridType === '6' ? currentPlayer : '1P');
      const level = cell.dataset.level || null;

      fillCellWithMonster(cell, {
        src: getTataImageUrl(targetMonster.name, 'webp'),
        species: targetMonster.species,
        tier: targetMonster.tierNum,
        player,
        type: targetMonster.type,
        level,
        className: getCleanCellClassName(cell)
      });

      saveBoardState();
      openCellEditModal(cell);
    });

    cellTierTabs.appendChild(tabBtn);
  });
}

function renderCellLevelButtons(cell, activeLevel) {
  if (!cellLevelGrid) {
    return;
  }
  cellLevelGrid.innerHTML = '';

  for (let lv = 1; lv <= MAX_LEVEL; lv++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cell-level-btn ${activeLevel === lv ? 'active' : ''}`;
    btn.textContent = `Lv.${lv}`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextLv = activeLevel === lv ? 0 : lv;
      setCellLevel(cell, nextLv);
      saveBoardState();
      openCellEditModal(cell);
    });

    cellLevelGrid.appendChild(btn);
  }

  const clearLvBtn = document.createElement('button');
  clearLvBtn.type = 'button';
  clearLvBtn.className = `cell-level-btn ${activeLevel === 0 ? 'active' : ''}`;
  clearLvBtn.textContent = '解除';

  clearLvBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setCellLevel(cell, 0);
    saveBoardState();
    openCellEditModal(cell);
  });

  cellLevelGrid.appendChild(clearLvBtn);
}

// イベント委譲で削除・閉じる・背景タップを確実に処理
cellEditPopover?.addEventListener('click', (e) => {
  const removeBtn = e.target.closest('#cellRemoveBtn, .cell-remove-btn');
  if (removeBtn) {
    e.stopPropagation();
    e.preventDefault();
    removeEditingCell();
    return;
  }

  const closeBtn = e.target.closest('#cellEditClose, .cell-edit-close');
  if (closeBtn) {
    e.stopPropagation();
    closeCellEditModal();
    return;
  }

  if (e.target === cellEditPopover) {
    if (Date.now() < suppressModalBackdropCloseUntil) {
      return;
    }
    closeCellEditModal();
  }
});

// ========================================
// T1〜T4 一括切り替えボタン
// ========================================
document.querySelectorAll('.tier-bulk-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const tierVal = Number(btn.dataset.tier);
    if (Number.isNaN(tierVal)) {
      return;
    }

    currentBulkTier = tierVal;
    document.querySelectorAll('.tier-bulk-btn').forEach(b => {
      b.classList.toggle('active', b === btn);
    });

    if (currentSelected && currentSelected.species !== FREE_SLOT_SPECIES) {
      const matched = allMonsters.find(
        m => m.species === currentSelected.species && m.tierNum === currentBulkTier
      );
      currentSelected = matched
        ? {
            species: matched.species,
            tierNum: matched.tierNum,
            name: matched.name,
            imgUrl: getTataImageUrl(matched.name, 'webp'),
            type: matched.type
          }
        : null;
    }

    updateSelectedLabel();
    renderMonsters();
  });
});

// ========================================
// ガオデン裏技（1.5秒以内に7回タップ）
// ========================================
const GAODEN_TAP_MAX = 7;
const GAODEN_TAP_WINDOW = 1500;
const GAODEN_SPECIES = 'ガオデン種';
const GAODEN_ACCESSORY_SRC = './images/tatas/p/アクセガオデン.webp';

let gaodenRapidTapCount = 0;
let gaodenLastTapTime = 0;
let gaodenTrickActivated = false;
let gaodenTapTimer = null;

document.addEventListener('click', () => {
  const now = Date.now();
  if (gaodenTrickActivated) {
    return;
  }

  if (gaodenLastTapTime === 0 || now - gaodenLastTapTime > GAODEN_TAP_WINDOW) {
    gaodenRapidTapCount = 1;
  } else {
    gaodenRapidTapCount++;
  }

  gaodenLastTapTime = now;

  if (gaodenTapTimer) {
    clearTimeout(gaodenTapTimer);
  }

  gaodenTapTimer = setTimeout(() => {
    gaodenRapidTapCount = 0;
    gaodenLastTapTime = 0;
  }, GAODEN_TAP_WINDOW);

  if (gaodenRapidTapCount >= GAODEN_TAP_MAX) {
    gaodenTrickActivated = true;
    gaodenRapidTapCount = 0;
    gaodenLastTapTime = 0;
    if (gaodenTapTimer) {
      clearTimeout(gaodenTapTimer);
      gaodenTapTimer = null;
    }

    let changed = false;
    document.querySelectorAll('#mainGrid .cell').forEach(cell => {
      const monsterEl = cell.querySelector('.placed-monster-image');
      if (!monsterEl || monsterEl.dataset.species !== GAODEN_SPECIES) {
        return;
      }
      monsterEl.dataset.originalSrc = monsterEl.dataset.src || monsterEl.src;
      monsterEl.src = GAODEN_ACCESSORY_SRC;
      changed = true;
    });

    if (changed) {
      saveBoardState();
    }
  }
}, true);

// ========================================
// ドラッグ処理＆ゴースト＆ゴミ箱判定
// ========================================
let dragRafId = null;
let dragPendingX = 0;
let dragPendingY = 0;
let dragUpdatePending = false;
let currentHoveredCell = null;
let currentHoveredTrash = null;

function showDragGhost(isFree, imgUrl) {
  if (!dragGhost) {
    return;
  }
  if (isFree) {
    dragGhost.classList.add('ghost-free-slot');
    dragGhost.style.backgroundImage = 'none';
    dragGhost.textContent = '自由枠';
    dragGhost.style.display = 'flex';
  } else {
    dragGhost.classList.remove('ghost-free-slot');
    dragGhost.textContent = '';
    dragGhost.style.backgroundImage = `url(${imgUrl})`;
    dragGhost.style.display = 'block';
  }
}

function hideDragGhost() {
  if (!dragGhost) {
    return;
  }
  dragGhost.style.display = 'none';
  dragGhost.classList.remove('ghost-free-slot');
  dragGhost.textContent = '';
}

function getCleanCellClassName(cell) {
  return Array.from(cell.classList)
    .filter(cls => cls !== 'drag-over' && cls !== 'is-dragging-source')
    .join(' ');
}

function getActiveTrashZones() {
  return Array.from(document.querySelectorAll('.trash-zone')).filter(el => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function getTrashZoneAtPoint(x, y) {
  const dropTarget = document.elementFromPoint(x, y);
  if (dropTarget) {
    const zone = dropTarget.closest('.trash-zone');
    if (zone) {
      return zone;
    }
  }
  const margin = 8;
  for (const zone of getActiveTrashZones()) {
    const rect = zone.getBoundingClientRect();
    if (
      x >= rect.left - margin &&
      x <= rect.right + margin &&
      y >= rect.top - margin &&
      y <= rect.bottom + margin
    ) {
      return zone;
    }
  }
  return null;
}

function scheduleDragUpdate(x, y) {
  dragPendingX = x;
  dragPendingY = y;

  if (dragUpdatePending) {
    return;
  }
  dragUpdatePending = true;

  dragRafId = requestAnimationFrame(() => {
    dragUpdatePending = false;
    dragRafId = null;

    const currentX = dragPendingX;
    const currentY = dragPendingY;

    if (dragGhost) {
      dragGhost.style.transform = `translate3d(${currentX - 27}px, ${currentY - 27}px, 0)`;
    }
    updateHoverHighlight(currentX, currentY);
  });
}

function cancelDragUpdate() {
  if (dragRafId !== null) {
    cancelAnimationFrame(dragRafId);
    dragRafId = null;
  }
  dragUpdatePending = false;
}

function updateHoverHighlight(x, y) {
  const safeY = Math.max(0, y);
  const dropTarget = document.elementFromPoint(x, safeY);
  const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;
  const targetTrash = getTrashZoneAtPoint(x, safeY);

  if (targetCell && mainGrid.contains(targetCell)) {
    if (currentHoveredCell !== targetCell) {
      currentHoveredCell?.classList.remove('drag-over');
      targetCell.classList.add('drag-over');
      currentHoveredCell = targetCell;
    }
  } else if (currentHoveredCell) {
    currentHoveredCell.classList.remove('drag-over');
    currentHoveredCell = null;
  }

  if (targetTrash) {
    if (currentHoveredTrash !== targetTrash) {
      currentHoveredTrash?.classList.remove('drag-over');
      targetTrash.classList.add('drag-over');
      currentHoveredTrash = targetTrash;
    }
  } else if (currentHoveredTrash) {
    currentHoveredTrash.classList.remove('drag-over');
    currentHoveredTrash = null;
  }
}

function clearHoverHighlight() {
  currentHoveredCell?.classList.remove('drag-over');
  currentHoveredCell = null;
  currentHoveredTrash?.classList.remove('drag-over');
  currentHoveredTrash = null;
  cancelDragUpdate();
}

function getCellMonsterElement(cell) {
  return cell.querySelector('.placed-monster-image, .no-image-badge, .free-slot-label');
}

function getMonsterType(data) {
  if (data.species === FREE_SLOT_SPECIES) {
    return '';
  }
  if (data.type) {
    return data.type;
  }
  const found = allMonsters.find(
    m => m.species === data.species && Number(m.tierNum) === Number(data.tier)
  );
  if (found) {
    return found.type;
  }
  const speciesBase = allMonsters.find(m => m.species === data.species);
  return speciesBase ? speciesBase.type : '';
}

function checkPlacementLimit(player, targetCell, targetSpecies) {
  const existing = getCellMonsterElement(targetCell);
  const isReplacingSelf =
    existing &&
    existing.dataset &&
    existing.dataset.species === targetSpecies &&
    (currentGridType !== '6' || existing.dataset.player === player);

  if (isReplacingSelf) {
    return true;
  }

  let totalCount = 0;
  let p1Count = 0;
  let p2Count = 0;

  document.querySelectorAll('#mainGrid .cell').forEach(c => {
    const im = getCellMonsterElement(c);
    if (im) {
      totalCount++;
      if (im.dataset?.player === '1P') p1Count++;
      if (im.dataset?.player === '2P') p2Count++;
    }
  });

  if (currentGridType === '3x4' && totalCount >= 12) {
    showToast('道場では最大12体までしか配置できません', 'warn');
    return false;
  }
  if (currentGridType === '6') {
    if (player === '1P' && p1Count >= 15) {
      showToast('1Pは最大15体までしか配置できません', 'warn');
      return false;
    }
    if (player === '2P' && p2Count >= 15) {
      showToast('2Pは最大15体までしか配置できません', 'warn');
      return false;
    }
  }
  return true;
}

function hasDuplicateSpecies(targetSpecies, player, ignoreCells = []) {
  if (targetSpecies === FREE_SLOT_SPECIES) {
    return false;
  }
  const cells = document.querySelectorAll('#mainGrid .cell');
  for (const c of cells) {
    if (ignoreCells.includes(c)) {
      continue;
    }
    const im = getCellMonsterElement(c);
    if (im && im.dataset?.species === targetSpecies) {
      if (currentGridType !== '6' || im.dataset.player === player) {
        const playerText = currentGridType === '6' ? `[${player}] ` : '';
        showToast(`${playerText}同じ種族のタタは既に配置されています`, 'warn');
        return true;
      }
    }
  }
  return false;
}

// ========================================
// レベル表示
// ========================================
function setCellLevel(cell, level) {
  const oldLevel = cell.querySelector('.placed-level');
  if (oldLevel) {
    oldLevel.remove();
  }

  level = Number(level) || 0;
  if (level <= 0) {
    delete cell.dataset.level;
    return;
  }
  if (level > MAX_LEVEL) {
    level = MAX_LEVEL;
  }

  cell.dataset.level = String(level);
  const levelBadge = document.createElement('div');
  levelBadge.className = 'placed-level';
  levelBadge.textContent = `Lv.${level}`;
  cell.appendChild(levelBadge);
}

// ========================================
// 盤面状態保存・読み込み（ステージ別保持）
// ========================================
function saveBoardState() {
  const cellsData = [];

  document.querySelectorAll('#mainGrid .cell').forEach((cell, index) => {
    const monsterEl = getCellMonsterElement(cell);
    if (!monsterEl) {
      return;
    }

    const species = monsterEl.dataset ? monsterEl.dataset.species : '';
    const tier = monsterEl.dataset ? monsterEl.dataset.tier : '';
    const player = monsterEl.dataset ? monsterEl.dataset.player : '';
    const type = species === FREE_SLOT_SPECIES ? '' : getMonsterType({ species, tier });

    cellsData.push({
      index,
      isFreeSlot: species === FREE_SLOT_SPECIES,
      src:
        monsterEl.dataset?.originalSrc ||
        monsterEl.dataset?.src ||
        monsterEl.src ||
        '',
      species,
      tier,
      player,
      type,
      level: cell.dataset.level || null,
      className: getCleanCellClassName(cell)
    });
  });

  try {
    localStorage.setItem('monsterBoard_gridType', currentGridType);
    localStorage.setItem(getStageCellsKey(currentGridType), JSON.stringify(cellsData));
    localStorage.setItem('monsterBoard_chips', JSON.stringify(selectedChipsMap));
    localStorage.setItem('monsterBoard_protocol', JSON.stringify(selectedProtocolMap));
  } catch (err) {
    console.error('保存エラー:', err);
  }
}

function normalizeChipsMap(raw) {
  const defaultMap = {
    '1P': [null, null, null],
    '2P': [null, null, null]
  };
  if (!raw || typeof raw !== 'object') {
    return defaultMap;
  }
  ['1P', '2P'].forEach(p => {
    const arr = Array.isArray(raw[p]) ? raw[p] : [];
    defaultMap[p] = [arr[0] || null, arr[1] || null, arr[2] || null];
  });
  return defaultMap;
}

function loadBoardState() {
  const stageKey = getStageCellsKey(currentGridType);
  let rawCells = localStorage.getItem(stageKey);

  // 旧保存形式からの初回引き継ぎ
  if (rawCells === null) {
    const legacyCells = localStorage.getItem('monsterBoard_cells');
    const legacyGrid = localStorage.getItem('monsterBoard_gridType');
    if (legacyCells && (!legacyGrid || legacyGrid === currentGridType)) {
      rawCells = legacyCells;
      try {
        localStorage.setItem(stageKey, legacyCells);
      } catch (err) {}
    }
  }

  const savedCells = JSON.parse(rawCells || '[]');
  savedCells.forEach(data => {
    const cell = mainGrid.children[data.index];
    if (cell) {
      fillCellWithMonster(cell, data);
      if (data.level) {
        setCellLevel(cell, data.level);
      }
    }
  });

  const savedChips = JSON.parse(localStorage.getItem('monsterBoard_chips') || 'null');
  selectedChipsMap = normalizeChipsMap(savedChips);
  applyChipsToSlots();

  const savedProtocol = JSON.parse(localStorage.getItem('monsterBoard_protocol') || 'null');
  selectedProtocolMap =
    savedProtocol && typeof savedProtocol === 'object'
      ? {
          '1P': savedProtocol['1P'] || null,
          '2P': savedProtocol['2P'] || null
        }
      : { '1P': null, '2P': null };

  applyProtocolToSlot();
}

// ========================================
// セルへ配置＆盤面ドラッグ（元要素保持・pointercancel対応）
// ========================================
function fillCellWithMonster(cell, data) {
  const isFree = data.isFreeSlot || data.species === FREE_SLOT_SPECIES;
  const type = isFree ? '' : getMonsterType(data);
  const previousLevel = data.level || cell.dataset.level || null;

  cell.className = (data.className || 'cell')
    .replace(/\b(drag-over|is-dragging-source)\b/g, '')
    .trim();
  cell.classList.add('has-monster');
  delete cell.dataset.level;

  if (isFree) {
    cell.innerHTML = `
      <div
        class="free-slot-label"
        data-species="${FREE_SLOT_SPECIES}"
        data-tier=""
        data-player="${data.player || ''}"
        data-type="">自由枠</div>
    `;
  } else {
    cell.innerHTML = `
      <img
        class="placed-monster-image"
        src="${data.src}"
        alt=""
        data-src="${data.src}"
        data-species="${data.species || ''}"
        data-tier="${data.tier || ''}"
        data-player="${data.player || ''}"
        data-type="${type || ''}"
        draggable="false"
        style="max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; pointer-events: auto; touch-action: none; display: block; margin: auto;"
        onerror="if(!this.dataset.retry){this.dataset.retry=1;this.src='${data.src}'.replace(/\\.webp$/i,'.png');}else if(this.dataset.retry=='1'){this.dataset.retry=2;this.src='${data.src}'.replace(/\\.webp$/i,'.jpg');}else{this.outerHTML='<div class=\\'no-image-badge\\' data-species=\\'${data.species || ''}\\' data-tier=\\'${data.tier || ''}\\' data-player=\\'${data.player || ''}\\'>🌸 no image 🌸</div>';}">
      ${type ? `<img class="placed-type-icon" src="${getTypeImageUrl(type)}" alt="${type}" draggable="false" onerror="this.style.display='none'">` : ''}
      ${data.tier ? `<div class="tier-badge">T${data.tier}</div>` : ''}
    `;
  }

  if (previousLevel) {
    setCellLevel(cell, previousLevel);
  }

  const targetEl = getCellMonsterElement(cell);
  if (!targetEl) {
    return;
  }

  targetEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (draggingItem) {
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    const pointerId = e.pointerId;
    const pointerType = e.pointerType;
    const startX = e.clientX;
    const startY = e.clientY;
    const threshold = getDragThreshold(pointerType);
    const offsetY = getDragOffsetY(pointerType);
    let isDragging = false;

    const cells = Array.from(mainGrid.children);
    const sourceIndex = cells.indexOf(cell);
    const species = targetEl.dataset?.species || data.species;
    const tier = targetEl.dataset?.tier || data.tier;
    const player = targetEl.dataset?.player || data.player;
    const monsterType = targetEl.dataset?.type || type;
    const cellLevel = cell.dataset.level || null;
    const originalSrc = targetEl.dataset?.originalSrc || data.src;

    function onMove(moveEvent) {
      if (moveEvent.pointerId !== pointerId) {
        return;
      }

      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!isDragging && Math.hypot(dx, dy) >= threshold) {
        isDragging = true;
        closeCellEditModal();

        if (currentSelected) {
          currentSelected = null;
          updateMonsterSelectionUI();
        }

        try {
          targetEl.setPointerCapture(pointerId);
        } catch (err) {}

        draggingItem = {
          type: 'board',
          isFreeSlot: species === FREE_SLOT_SPECIES,
          src: originalSrc,
          species,
          tier,
          player,
          monsterType,
          level: cellLevel,
          sourceIndex,
          sourceClassName: getCleanCellClassName(cell)
        };

        cell.classList.add('is-dragging-source');
        showDragGhost(draggingItem.isFreeSlot, originalSrc);
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY + offsetY);
      }

      if (isDragging) {
        if (moveEvent.cancelable) {
          moveEvent.preventDefault();
        }
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY + offsetY);
      }
    }

    function onUp(upEvent) {
      if (upEvent.pointerId !== pointerId) {
        return;
      }

      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      cancelDragUpdate();

      try {
        targetEl.releasePointerCapture(pointerId);
      } catch (err) {}

      clearHoverHighlight();

      if (!isDragging) {
        if (upEvent.type !== 'pointercancel') {
          openCellEditModal(cell);
        }
        return;
      }

      hideDragGhost();
      suppressNextClickUntil = Date.now() + 140;

      // 中断時は絶対に削除・移動せず元へ戻す
      if (upEvent.type === 'pointercancel') {
        cell.classList.remove('is-dragging-source');
        draggingItem = null;
        return;
      }

      const dropX = upEvent.clientX;
      const dropY = Math.max(0, upEvent.clientY + offsetY);
      const hitTrash = getTrashZoneAtPoint(dropX, dropY);

      if (hitTrash) {
        cell.innerHTML = '';
        cell.className = 'cell';
        delete cell.dataset.level;
        draggingItem = null;
        saveBoardState();
        return;
      }

      const dropTarget = document.elementFromPoint(dropX, dropY);
      const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;

      if (!targetCell || !mainGrid.contains(targetCell) || targetCell === cell) {
        cell.classList.remove('is-dragging-source');
        draggingItem = null;
        return;
      }

      const existingMonster = getCellMonsterElement(targetCell);
      let targetCellData = null;

      if (existingMonster) {
        const exSpecies = existingMonster.dataset?.species || '';
        const exTier = existingMonster.dataset?.tier || '';
        const exPlayer = existingMonster.dataset?.player || '';
        targetCellData = {
          isFreeSlot: exSpecies === FREE_SLOT_SPECIES,
          src:
            existingMonster.dataset?.originalSrc ||
            existingMonster.dataset?.src ||
            existingMonster.src ||
            '',
          species: exSpecies,
          tier: exTier,
          player: exPlayer,
          type:
            exSpecies === FREE_SLOT_SPECIES
              ? ''
              : (existingMonster.dataset?.type || getMonsterType({ species: exSpecies, tier: exTier })),
          level: targetCell.dataset.level || null,
          className: getCleanCellClassName(targetCell)
        };
      }

      if (hasDuplicateSpecies(draggingItem.species, draggingItem.player, [cell, targetCell])) {
        cell.classList.remove('is-dragging-source');
        draggingItem = null;
        return;
      }

      const newTargetClass =
        currentGridType === '6'
          ? `cell ${draggingItem.player === '1P' ? 'p1-cell' : 'p2-cell'}`
          : 'cell';

      fillCellWithMonster(targetCell, {
        isFreeSlot: draggingItem.isFreeSlot,
        src: draggingItem.src,
        species: draggingItem.species,
        tier: draggingItem.tier,
        player: draggingItem.player,
        type: draggingItem.monsterType,
        level: draggingItem.level,
        className: newTargetClass
      });

      if (targetCellData) {
        fillCellWithMonster(cell, targetCellData);
      } else {
        cell.innerHTML = '';
        cell.className = 'cell';
        delete cell.dataset.level;
      }

      draggingItem = null;
      saveBoardState();
    }

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}

// ========================================
// 盤面作成
// ========================================
function buildBoard(gridType) {
  currentGridType = gridType;
  closeCellEditModal();

  normalStageBtn?.classList.remove('active');
  zombieStageBtn?.classList.remove('active');
  dojoStageBtn?.classList.remove('active');

  if (gridType === '5') {
    mainGrid.className = 'grid-5x5';
    playerSwitchContainer?.classList.remove('show');
    normalStageBtn?.classList.add('active');
    if (boardNotice) {
      boardNotice.style.display = 'block';
    }
    updateChipsetAreaVisibility(false);
  } else if (gridType === '6') {
    mainGrid.className = 'grid-6x6';
    playerSwitchContainer?.classList.add('show');
    zombieStageBtn?.classList.add('active');
    if (boardNotice) {
      boardNotice.style.display = 'block';
    }
    currentPlayer = '1P';
    btn1P?.classList.add('active');
    btn2P?.classList.remove('active');
    updateChipsetAreaVisibility(true);
  } else if (gridType === '3x4') {
    mainGrid.className = 'grid-3x4';
    playerSwitchContainer?.classList.remove('show');
    dojoStageBtn?.classList.add('active');
    if (boardNotice) {
      boardNotice.style.display = 'none';
    }
    updateChipsetAreaVisibility(false);
  }

  mainGrid.innerHTML = '';

  let totalCells = 25;
  if (gridType === '6') totalCells = 36;
  if (gridType === '3x4') totalCells = 12;

  for (let i = 0; i < totalCells; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';

    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      if (Date.now() < suppressNextClickUntil || !currentSelected) {
        return;
      }

      const targetSpecies = currentSelected.species;
      const targetTier = currentSelected.tierNum;
      const isFree = targetSpecies === FREE_SLOT_SPECIES;
      const player = gridType === '6' ? currentPlayer : '1P';

      if (!checkPlacementLimit(player, cell, targetSpecies)) {
        return;
      }
      if (!isFree && hasDuplicateSpecies(targetSpecies, player, [cell])) {
        return;
      }

      const newCellClassName =
        gridType === '6'
          ? `cell ${currentPlayer === '1P' ? 'p1-cell' : 'p2-cell'}`
          : 'cell';

      fillCellWithMonster(cell, {
        isFreeSlot: isFree,
        src: currentSelected.imgUrl,
        species: targetSpecies,
        tier: targetTier,
        player,
        type: isFree ? '' : (currentSelected.type || getMonsterType({ species: targetSpecies, tier: targetTier })),
        className: newCellClassName
      });

      currentSelected = null;
      updateMonsterSelectionUI();
      saveBoardState();
    });

    mainGrid.appendChild(cell);
  }

  loadBoardState();
  requestAnimationFrame(updateScrollLaneThumb);
}

// ========================================
// タタ選択一覧（パレットからの即ドラッグ対応）
// ========================================
function attachPalettePointerHandlers(itemEl, paletteItemData) {
  const isFree = paletteItemData.species === FREE_SLOT_SPECIES;

  itemEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (draggingItem) {
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    const pointerId = e.pointerId;
    const pointerType = e.pointerType;
    const startX = e.clientX;
    const startY = e.clientY;
    const threshold = getDragThreshold(pointerType);
    const offsetY = getDragOffsetY(pointerType);
    let isDragging = false;

    function onMove(moveEvent) {
      if (moveEvent.pointerId !== pointerId) {
        return;
      }

      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!isDragging && Math.hypot(dx, dy) >= threshold) {
        isDragging = true;

        // ドラッグ開始時は選択状態を解除し、終了後の誤配置を防ぐ
        if (currentSelected) {
          currentSelected = null;
          updateMonsterSelectionUI();
        }

        try {
          itemEl.setPointerCapture(pointerId);
        } catch (err) {}

        draggingItem = {
          type: 'palette',
          isFreeSlot: isFree,
          src: paletteItemData.imgUrl,
          species: paletteItemData.species,
          tier: paletteItemData.tierNum,
          player: currentGridType === '6' ? currentPlayer : '1P',
          monsterType: paletteItemData.type
        };

        showDragGhost(isFree, paletteItemData.imgUrl);
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY + offsetY);
      }

      if (isDragging) {
        if (moveEvent.cancelable) {
          moveEvent.preventDefault();
        }
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY + offsetY);
      }
    }

    function onUp(upEvent) {
      if (upEvent.pointerId !== pointerId) {
        return;
      }

      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      cancelDragUpdate();

      try {
        itemEl.releasePointerCapture(pointerId);
      } catch (err) {}

      clearHoverHighlight();

      if (!isDragging) {
        if (upEvent.type !== 'pointercancel') {
          const isSame =
            currentSelected &&
            currentSelected.species === paletteItemData.species &&
            (isFree || currentSelected.tierNum === paletteItemData.tierNum);
          currentSelected = isSame ? null : paletteItemData;
          updateMonsterSelectionUI();
        }
        return;
      }

      hideDragGhost();
      suppressNextClickUntil = Date.now() + 140;

      if (upEvent.type === 'pointercancel') {
        draggingItem = null;
        return;
      }

      const dropX = upEvent.clientX;
      const dropY = Math.max(0, upEvent.clientY + offsetY);
      const dropTarget = document.elementFromPoint(dropX, dropY);
      const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;

      if (targetCell && mainGrid.contains(targetCell)) {
        if (
          checkPlacementLimit(draggingItem.player, targetCell, draggingItem.species) &&
          !hasDuplicateSpecies(draggingItem.species, draggingItem.player, [targetCell])
        ) {
          const newCellClassName =
            currentGridType === '6'
              ? `cell ${draggingItem.player === '1P' ? 'p1-cell' : 'p2-cell'}`
              : 'cell';

          fillCellWithMonster(targetCell, {
            isFreeSlot: isFree,
            src: draggingItem.src,
            species: draggingItem.species,
            tier: draggingItem.tier,
            player: draggingItem.player,
            type: draggingItem.monsterType,
            className: newCellClassName
          });

          saveBoardState();
        }
      }

      draggingItem = null;
    }

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}

function renderMonsters() {
  if (!monsterGrid) {
    return;
  }
  monsterGrid.innerHTML = '';

  // 先頭に「自由枠」アイテムを追加
  const freeItem = document.createElement('div');
  freeItem.className = 'monster-item free-slot-item';
  freeItem.dataset.species = FREE_SLOT_SPECIES;
  freeItem.dataset.tier = '';
  freeItem.innerHTML = `
    <div class="free-slot-icon">＋</div>
    <div class="monster-name">自由枠</div>
  `;

  attachPalettePointerHandlers(freeItem, {
    species: FREE_SLOT_SPECIES,
    tierNum: '',
    name: '自由枠',
    imgUrl: '',
    type: ''
  });
  monsterGrid.appendChild(freeItem);

  // currentBulkTier に該当する種族のみ表示
  speciesList.forEach(species => {
    const monsterObj = allMonsters.find(
      m => m.species === species && m.tierNum === currentBulkTier
    );
    if (!monsterObj) {
      return;
    }

    const name = monsterObj.name;
    const imgUrl = getTataImageUrl(name, 'webp');
    const pngFallbackUrl = getTataImageUrl(name, 'png');
    const jpgFallbackUrl = getTataImageUrl(name, 'jpg');
    const typeImgUrl = getTypeImageUrl(monsterObj.type);

    const item = document.createElement('div');
    item.className = 'monster-item';
    item.dataset.attr = monsterObj.attr;
    item.dataset.species = monsterObj.species;
    item.dataset.tier = String(monsterObj.tierNum);

    item.innerHTML = `
      <img class="monster-type-icon" src="${typeImgUrl}" alt="${monsterObj.type}" loading="lazy" decoding="async" onerror="this.style.display='none'" draggable="false">
      <img class="monster-thumb" src="${imgUrl}" alt="${name}" loading="lazy" decoding="async" draggable="false" onerror="if(!this.dataset.retry){this.dataset.retry=1;this.src='${pngFallbackUrl}';}else if(this.dataset.retry=='1'){this.dataset.retry=2;this.src='${jpgFallbackUrl}';}else{this.outerHTML='<div class=\\'no-image-badge\\'>🌸 no image 🌸</div>';}">
      <div class="monster-name">${name}</div>
    `;

    attachPalettePointerHandlers(item, {
      species: monsterObj.species,
      tierNum: monsterObj.tierNum,
      name: monsterObj.name,
      imgUrl,
      type: monsterObj.type
    });

    monsterGrid.appendChild(item);
  });

  updateMonsterSelectionUI();
  requestAnimationFrame(updateScrollLaneThumb);
}

// ========================================
// アプリ全体クリック（選択解除）
// ========================================
document.getElementById('appContainer')?.addEventListener('click', (e) => {
  if (Date.now() < suppressNextClickUntil) {
    return;
  }
  if (
    !e.target.closest('.cell, .board-slot') &&
    !e.target.closest('.monster-item') &&
    !e.target.closest('.tier-bulk-btn') &&
    !e.target.closest('.scroll-lane') &&
    !e.target.closest('.trash-zone') &&
    !e.target.closest('.player-btn') &&
    !e.target.closest('.panel-tab-bar') &&
    !e.target.closest('.ref-shot-panel')
  ) {
    if (currentSelected) {
      currentSelected = null;
      updateMonsterSelectionUI();
    }
  }
});

// ========================================
// 盤面クリア（現在表示中のステージのみ）
// ========================================
document.getElementById('clearBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();

  currentSelected = null;
  closeCellEditModal();

  document.querySelectorAll('#mainGrid .cell').forEach(cell => {
    cell.innerHTML = '';
    cell.className = 'cell';
    delete cell.dataset.level;
  });

  try {
    localStorage.removeItem(getStageCellsKey(currentGridType));
    if (currentGridType === '6') {
      localStorage.removeItem('monsterBoard_chips');
      localStorage.removeItem('monsterBoard_protocol');
    }
  } catch (err) {}

  if (currentGridType === '6') {
    selectedChipsMap = { '1P': [null, null, null], '2P': [null, null, null] };
    selectedProtocolMap = { '1P': null, '2P': null };
    applyChipsToSlots();
    applyProtocolToSlot();
  }

  updateMonsterSelectionUI();
  showToast('盤面をクリアしました');
});

// ========================================
// 画像保存
// ========================================
document.getElementById('saveBtn')?.addEventListener('click', async (e) => {
  e.preventDefault();

  const saveBtn = e.currentTarget;
  const appTitleInput = document.getElementById('appTitleInput');

  if (!boardFrame) {
    showToast('盤面が見つかりません', 'warn');
    return;
  }

  if (currentGridType === '5') {
    const normalStageCount = Array.from(
      document.querySelectorAll('#mainGrid .cell')
    ).filter(cell => getCellMonsterElement(cell)).length;

    if (normalStageCount > 15) {
      showToast(
        `ノーマルは最大15体までです（現在${normalStageCount}体）`,
        'warn'
      );
      return;
    }
  }

  const titleText = appTitleInput?.value?.trim() || 'タタ配置ツール';
  const isLightTheme = document.body.classList.contains('theme-light');
  const captureBackground = isLightTheme ? '#f1f5f9' : '#181a29';
  const captureText = isLightTheme ? '#26364b' : '#f8fafc';
  const isCompactDevice =
    window.innerWidth <= 600 || window.matchMedia('(pointer: coarse)').matches;

  saveBtn.disabled = true;
  const originalLabel = saveBtn.textContent;
  saveBtn.textContent = '保存中...';

  if (playerSwitchContainer) {
    playerSwitchContainer.style.visibility = 'hidden';
  }

  const captureContainer = document.createElement('div');
  captureContainer.style.position = 'absolute';
  captureContainer.style.left = '-99999px';
  captureContainer.style.top = '0';
  captureContainer.style.width = `${boardFrame.offsetWidth}px`;
  captureContainer.style.backgroundColor = captureBackground;
  captureContainer.style.zIndex = '-1';
  captureContainer.style.boxSizing = 'border-box';

  const captureTitle = document.createElement('div');
  captureTitle.textContent = titleText;
  captureTitle.style.width = '100%';
  captureTitle.style.backgroundColor = captureBackground;
  captureTitle.style.color = captureText;
  captureTitle.style.fontSize = '18px';
  captureTitle.style.fontWeight = 'bold';
  captureTitle.style.lineHeight = '1.4';
  captureTitle.style.padding = '8px 12px';
  captureTitle.style.textAlign = 'center';
  captureTitle.style.boxSizing = 'border-box';
  captureTitle.style.borderRadius = '8px 8px 0 0';
  captureTitle.style.overflow = 'hidden';
  captureTitle.style.wordBreak = 'break-word';

  const boardClone = boardFrame.cloneNode(true);
  boardClone.querySelectorAll('.cell').forEach(cell => {
    cell.classList.remove('drag-over', 'is-dragging-source');
    cell.style.aspectRatio = '1 / 1';
    cell.style.display = 'flex';
    cell.style.alignItems = 'center';
    cell.style.justifyContent = 'center';

    const img = cell.querySelector('.placed-monster-image');
    if (img) {
      img.style.maxWidth = '100%';
      img.style.maxHeight = '100%';
      img.style.width = 'auto';
      img.style.height = 'auto';
      img.style.objectFit = 'contain';
      img.style.display = 'block';
      img.style.margin = 'auto';
    }
  });

  captureContainer.appendChild(captureTitle);
  captureContainer.appendChild(boardClone);
  document.body.appendChild(captureContainer);

  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 50)));

  try {
    const canvas = await html2canvas(captureContainer, {
      backgroundColor: captureBackground,
      scale: isCompactDevice ? 2 : 3,
      useCORS: true,
      logging: false
    });

    const imageURL = canvas.toDataURL('image/webp', 0.96);
    const downloadLink = document.createElement('a');
    downloadLink.href = imageURL;
    downloadLink.download = `${titleText}-${currentGridType}.webp`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    showToast('画像を保存しました');
  } catch (err) {
    console.error('画像保存エラー:', err);
    showToast('画像の保存に失敗しました', 'warn');
  } finally {
    if (document.body.contains(captureContainer)) {
      captureContainer.remove();
    }
    if (playerSwitchContainer) {
      playerSwitchContainer.style.visibility = '';
    }
    saveBtn.disabled = false;
    saveBtn.textContent = originalLabel;
  }
});

// ========================================
// 1P / 2P 切り替え
// ========================================
btn1P?.addEventListener('click', (e) => {
  e.stopPropagation();
  currentPlayer = '1P';
  btn1P.classList.add('active');
  btn2P?.classList.remove('active');
});

btn2P?.addEventListener('click', (e) => {
  e.stopPropagation();
  currentPlayer = '2P';
  btn2P.classList.add('active');
  btn1P?.classList.remove('active');
});

// ========================================
// メニュー＆テーマ切り替え
// ========================================
const menuOpenBtn = document.getElementById('menuOpenBtn');
const drawerOverlay = document.getElementById('drawerOverlay');
const drawerMenu = document.getElementById('drawerMenu');
const themeDarkBtn = document.getElementById('themeDarkBtn');
const themeLightBtn = document.getElementById('themeLightBtn');

function applyAppTheme(theme) {
  const isLight = theme === 'light';
  document.body.classList.toggle('theme-light', isLight);
  themeDarkBtn?.classList.toggle('active', !isLight);
  themeLightBtn?.classList.toggle('active', isLight);
  themeDarkBtn?.setAttribute('aria-pressed', String(!isLight));
  themeLightBtn?.setAttribute('aria-pressed', String(isLight));
  try {
    localStorage.setItem('monsterBoard_theme', isLight ? 'light' : 'dark');
  } catch (err) {}
}

themeDarkBtn?.addEventListener('click', () => applyAppTheme('dark'));
themeLightBtn?.addEventListener('click', () => applyAppTheme('light'));

const savedTheme = localStorage.getItem('monsterBoard_theme');
applyAppTheme(savedTheme === 'light' ? 'light' : 'dark');

menuOpenBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  drawerOverlay?.classList.add('open');
  updateBodyScrollLock();
});

drawerOverlay?.addEventListener('click', (e) => {
  if (e.target === drawerOverlay) {
    drawerOverlay.classList.remove('open');
    updateBodyScrollLock();
  }
});

drawerMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
});

function switchStage(targetGrid) {
  currentSelected = null;
  try {
    localStorage.setItem('monsterBoard_gridType', targetGrid);
  } catch (err) {}
  buildBoard(targetGrid);
  renderMonsters();
  drawerOverlay?.classList.remove('open');
  updateBodyScrollLock();
}

normalStageBtn?.addEventListener('click', () => switchStage('5'));
zombieStageBtn?.addEventListener('click', () => switchStage('6'));
dojoStageBtn?.addEventListener('click', () => switchStage('3x4'));

// ========================================
// 操作説明ウィンドウ
// ========================================
const helpOpenBtn = document.getElementById('helpOpenBtn');
const helpCloseBtn = document.getElementById('helpCloseBtn');
const helpOverlay = document.getElementById('helpOverlay');

function openHelpWindow() {
  if (!helpOverlay) {
    return;
  }
  helpOverlay.classList.add('open');
  helpOverlay.setAttribute('aria-hidden', 'false');
  updateBodyScrollLock();
  helpCloseBtn?.focus();
}

function closeHelpWindow() {
  if (!helpOverlay) {
    return;
  }
  helpOverlay.classList.remove('open');
  helpOverlay.setAttribute('aria-hidden', 'true');
  updateBodyScrollLock();
  helpOpenBtn?.focus();
}

helpOpenBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  openHelpWindow();
});

helpCloseBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  closeHelpWindow();
});

helpOverlay?.addEventListener('click', (e) => {
  if (e.target === helpOverlay) {
    closeHelpWindow();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (refShotViewer?.classList.contains('open')) {
      closeRefShotViewer();
    } else if (pickerOverlay?.classList.contains('open')) {
      closePickerModal();
    } else if (cellEditPopover?.classList.contains('open')) {
      closeCellEditModal();
    } else if (helpOverlay?.classList.contains('open')) {
      closeHelpWindow();
    } else if (drawerOverlay?.classList.contains('open')) {
      drawerOverlay.classList.remove('open');
      updateBodyScrollLock();
    }
  }
});

// ========================================
// 初期化
// ========================================
buildBoard(currentGridType);
renderMonsters();
initRefShots();
