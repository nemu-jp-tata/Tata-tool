// ========================================
// タタ配置ツール app.js
// ========================================
// ----------------------------------------
// チップ・プロトコル保持状態
// チップ：1P 3枠 / 2P 3枠（各要素はチップオブジェクトまたは null）
// プロトコル：1P 1枠 / 2P 1枠（各要素はプロトコルオブジェクトまたは null）
// ----------------------------------------
let selectedChipsMap = {
  '1P': [null, null, null],
  '2P': [null, null, null]
};

let selectedProtocolMap = {
  '1P': null,
  '2P': null
};

// 現在モーダルで編集中のスロット情報
let activePickerTarget = null;

// ----------------------------------------
// 進化段階（T1〜T4）＆ レベル定数
// ----------------------------------------
const MAX_LEVEL = 8;
const FREE_SLOT_SPECIES = '__FREE_SLOT__';

// ----------------------------------------
// 画像パスヘルパー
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

// ========================================
// ロードアウトバー（〇□□□ 隙間 〇□□□）とゴミ箱の表示・非表示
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
}

function closePickerModal() {
  if (!pickerOverlay) {
    return;
  }
  pickerOverlay.classList.remove('open');
  pickerOverlay.setAttribute('aria-hidden', 'true');
  activePickerTarget = null;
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
      ${isUsedInOtherSlot ? `<span class="picker-dup-badge">使用中</span>` : ''}
    `;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();

      if (isUsedInOtherSlot) {
        alert(`[${target.player}] 「${chip.name}」は既に別の枠に設定されています。同じチップは複数枠に入れられません。`);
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
      openPickerModal({
        kind: 'chip',
        player,
        slotIndex
      });
    }
  });
});

document.querySelectorAll('.protocol-slot').forEach(slot => {
  slot.addEventListener('click', (e) => {
    e.stopPropagation();
    const player = slot.dataset.player;
    if (player) {
      openPickerModal({
        kind: 'protocol',
        player,
        slotIndex: 0
      });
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
  tier: "T" + m.T,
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
// 現在の状態
// ========================================
let currentSelected = null;
let currentBulkTier = 1;
let currentGridType = localStorage.getItem('monsterBoard_gridType') || '5';
let currentPlayer = "1P";
let draggingItem = null;
let editingCell = null;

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
const monsterGrid = document.getElementById('monsterGrid');
const scrollLane = document.getElementById('scrollLane');
const scrollLaneThumb = document.getElementById('scrollLaneThumb');

// 設置済みタタ編集用小型モーダル要素
const cellEditPopover = document.getElementById('cellEditPopover');
const cellEditName = document.getElementById('cellEditName');
const cellEditClose = document.getElementById('cellEditClose');
const cellTierBlock = document.getElementById('cellTierBlock');
const cellTierTabs = document.getElementById('cellTierTabs');
const cellLevelBlock = document.getElementById('cellLevelBlock');
const cellLevelGrid = document.getElementById('cellLevelGrid');

// ========================================
// スマホ右側スクロール専用エリア制御
// ========================================
function updateScrollLaneThumb() {
  if (!monsterGrid || !scrollLane || !scrollLaneThumb) {
    return;
  }
  const maxScroll = monsterGrid.scrollHeight - monsterGrid.clientHeight;
  const laneInnerHeight = scrollLane.clientHeight - 22;
  const thumbHeight = scrollLaneThumb.offsetHeight || 36;
  const travel = Math.max(0, laneInnerHeight - thumbHeight);

  if (maxScroll <= 0 || travel <= 0) {
    scrollLaneThumb.style.transform = 'translate3d(0, 0, 0)';
    return;
  }
  const ratio = monsterGrid.scrollTop / maxScroll;
  scrollLaneThumb.style.transform = `translate3d(0, ${Math.round(ratio * travel)}px, 0)`;
}

monsterGrid?.addEventListener('scroll', updateScrollLaneThumb, { passive: true });

if (scrollLane && monsterGrid) {
  let isLaneDragging = false;
  let laneStartY = 0;
  let laneStartScrollTop = 0;

  function scrollByLanePoint(clientY) {
    const rect = scrollLane.getBoundingClientRect();
    const padTop = 14;
    const padBottom = 8;
    const usable = Math.max(1, rect.height - padTop - padBottom);
    const ratio = Math.min(1, Math.max(0, (clientY - rect.top - padTop) / usable));
    const maxScroll = Math.max(0, monsterGrid.scrollHeight - monsterGrid.clientHeight);
    monsterGrid.scrollTop = ratio * maxScroll;
    updateScrollLaneThumb();
  }

  scrollLane.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    isLaneDragging = true;
    laneStartY = e.clientY;
    laneStartScrollTop = monsterGrid.scrollTop;
    scrollLane.classList.add('active');
    try {
      scrollLane.setPointerCapture(e.pointerId);
    } catch (err) {}
    scrollByLanePoint(e.clientY);
  });

  scrollLane.addEventListener('pointermove', (e) => {
    if (!isLaneDragging) {
      return;
    }
    if (e.cancelable) {
      e.preventDefault();
    }
    const maxScroll = Math.max(0, monsterGrid.scrollHeight - monsterGrid.clientHeight);
    const rect = scrollLane.getBoundingClientRect();
    const usable = Math.max(20, rect.height - 22);
    const dy = e.clientY - laneStartY;
    monsterGrid.scrollTop = Math.min(
      maxScroll,
      Math.max(0, laneStartScrollTop + (dy / usable) * maxScroll)
    );
    updateScrollLaneThumb();
  });

  function endLaneDrag(e) {
    if (!isLaneDragging) {
      return;
    }
    isLaneDragging = false;
    scrollLane.classList.remove('active');
    try {
      scrollLane.releasePointerCapture(e.pointerId);
    } catch (err) {}
  }

  scrollLane.addEventListener('pointerup', endLaneDrag);
  scrollLane.addEventListener('pointercancel', endLaneDrag);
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
      cellEditName.textContent = monsterObj ? `${monsterObj.name} (T${currentTierNum})` : `${species} (T${currentTierNum})`;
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
        player: player,
        type: targetMonster.type,
        level: level,
        className: cell.className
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

cellEditClose?.addEventListener('click', (e) => {
  e.stopPropagation();
  closeCellEditModal();
});

cellEditPopover?.addEventListener('click', (e) => {
  if (e.target === cellEditPopover) {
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
    if (!Number.isNaN(tierVal)) {
      currentBulkTier = tierVal;
      document.querySelectorAll('.tier-bulk-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      if (currentSelected && currentSelected.species !== FREE_SLOT_SPECIES) {
        const matched = allMonsters.find(
          m => m.species === currentSelected.species && m.tierNum === currentBulkTier
        );
        if (matched) {
          currentSelected = {
            species: matched.species,
            tierNum: matched.tierNum,
            name: matched.name,
            imgUrl: getTataImageUrl(matched.name, 'webp'),
            type: matched.type
          };
          if (selectedNameEl) {
            selectedNameEl.textContent = `${currentSelected.name} (T${currentSelected.tierNum})`;
          }
        } else {
          currentSelected = null;
          if (selectedNameEl) {
            selectedNameEl.textContent = 'なし';
          }
        }
      }
      renderMonsters();
    }
  });
});

// ========================================
// ガオデン裏技
// 画面のどこでも1.5秒以内に7回タップ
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

  if (
    gaodenLastTapTime === 0 ||
    now - gaodenLastTapTime > GAODEN_TAP_WINDOW
  ) {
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

      if (!monsterEl) {
        return;
      }

      if (monsterEl.dataset.species !== GAODEN_SPECIES) {
        return;
      }

      monsterEl.dataset.originalSrc =
        monsterEl.dataset.src || monsterEl.src;

      monsterEl.src = GAODEN_ACCESSORY_SRC;

      changed = true;
    });

    if (changed) {
      saveBoardState();
    }
  }
}, true);

// ========================================
// ドラッグ処理用変数＆ゴミ箱判定
// ========================================
let dragRafId = null;
let dragPendingX = 0;
let dragPendingY = 0;
let dragUpdatePending = false;
let currentHoveredCell = null;
let currentHoveredTrash = null;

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
  const zones = getActiveTrashZones();
  for (const zone of zones) {
    const rect = zone.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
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
      dragGhost.style.transform =
        `translate3d(${currentX - 25}px, ${currentY - 25}px, 0)`;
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
  const dropTarget = document.elementFromPoint(x, y);
  const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;
  const targetTrash = getTrashZoneAtPoint(x, y);

  if (targetCell && mainGrid.contains(targetCell)) {
    if (currentHoveredCell !== targetCell) {
      if (currentHoveredCell) {
        currentHoveredCell.classList.remove('drag-over');
      }
      targetCell.classList.add('drag-over');
      currentHoveredCell = targetCell;
    }
  } else if (currentHoveredCell) {
    currentHoveredCell.classList.remove('drag-over');
    currentHoveredCell = null;
  }

  if (targetTrash) {
    if (currentHoveredTrash !== targetTrash) {
      if (currentHoveredTrash) {
        currentHoveredTrash.classList.remove('drag-over');
      }
      targetTrash.classList.add('drag-over');
      currentHoveredTrash = targetTrash;
    }
  } else if (currentHoveredTrash) {
    currentHoveredTrash.classList.remove('drag-over');
    currentHoveredTrash = null;
  }
}

function clearHoverHighlight() {
  if (currentHoveredCell) {
    currentHoveredCell.classList.remove('drag-over');
    currentHoveredCell = null;
  }
  if (currentHoveredTrash) {
    currentHoveredTrash.classList.remove('drag-over');
    currentHoveredTrash = null;
  }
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

  const found = allMonsters.find(m =>
    m.species === data.species &&
    Number(m.tierNum) === Number(data.tier)
  );

  if (found) {
    return found.type;
  }

  const speciesBase = allMonsters.find(
    m => m.species === data.species
  );

  return speciesBase ? speciesBase.type : '';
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
// 盤面状態保存
// ========================================
function saveBoardState() {
  const cellsData = [];

  document.querySelectorAll('#mainGrid .cell').forEach((cell, index) => {
    const monsterEl = getCellMonsterElement(cell);

    if (monsterEl) {
      const species = monsterEl.dataset ? monsterEl.dataset.species : '';
      const tier = monsterEl.dataset ? monsterEl.dataset.tier : '';
      const player = monsterEl.dataset ? monsterEl.dataset.player : '';
      const type = species === FREE_SLOT_SPECIES ? '' : getMonsterType({ species, tier });

      cellsData.push({
        index: index,
        isFreeSlot: species === FREE_SLOT_SPECIES,
        src:
          monsterEl.dataset && monsterEl.dataset.originalSrc
            ? monsterEl.dataset.originalSrc
            : (
                monsterEl.dataset && monsterEl.dataset.src
                  ? monsterEl.dataset.src
                  : (monsterEl.src || '')
              ),
        species: species,
        tier: tier,
        player: player,
        type: type,
        level: cell.dataset.level || null,
        className: cell.className
      });
    }
  });

  localStorage.setItem('monsterBoard_gridType', currentGridType);
  localStorage.setItem('monsterBoard_cells', JSON.stringify(cellsData));
  localStorage.setItem('monsterBoard_chips', JSON.stringify(selectedChipsMap));
  localStorage.setItem('monsterBoard_protocol', JSON.stringify(selectedProtocolMap));
}

// ========================================
// 保存状態読み込み
// ========================================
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
    defaultMap[p] = [
      arr[0] || null,
      arr[1] || null,
      arr[2] || null
    ];
  });
  return defaultMap;
}

function loadBoardState() {
  const savedCells = JSON.parse(
    localStorage.getItem('monsterBoard_cells') || '[]'
  );

  savedCells.forEach(data => {
    const cell = mainGrid.children[data.index];

    if (cell) {
      fillCellWithMonster(cell, data);

      if (data.level) {
        setCellLevel(cell, data.level);
      }
    }
  });

  const savedChips = JSON.parse(
    localStorage.getItem('monsterBoard_chips') || 'null'
  );

  selectedChipsMap = normalizeChipsMap(savedChips);
  applyChipsToSlots();

  const savedProtocol = JSON.parse(
    localStorage.getItem('monsterBoard_protocol') || 'null'
  );

  if (savedProtocol && typeof savedProtocol === 'object') {
    selectedProtocolMap = {
      '1P': savedProtocol['1P'] || null,
      '2P': savedProtocol['2P'] || null
    };
  } else {
    selectedProtocolMap = {
      '1P': null,
      '2P': null
    };
  }

  applyProtocolToSlot();
}

// ========================================
// キャラクター（または自由枠）をセルへ配置
// ========================================
function fillCellWithMonster(cell, data) {
  const isFree = data.isFreeSlot || data.species === FREE_SLOT_SPECIES;
  const type = isFree ? '' : getMonsterType(data);

  const previousLevel =
    data.level ||
    cell.dataset.level ||
    null;

  cell.className = data.className || 'cell';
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

    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;

    let isDragging = false;

    const cells = Array.from(mainGrid.children);
    const sourceIndex = cells.indexOf(cell);

    const species = targetEl.dataset ? targetEl.dataset.species : data.species;
    const tier = targetEl.dataset ? targetEl.dataset.tier : data.tier;
    const player = targetEl.dataset ? targetEl.dataset.player : data.player;
    const monsterType = targetEl.dataset && targetEl.dataset.type ? targetEl.dataset.type : type;
    const cellLevel = cell.dataset.level || null;

    function onMove(moveEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!isDragging) {
        if (dy < -6 || Math.hypot(dx, dy) > 7) {
          isDragging = true;
          closeCellEditModal();

          try {
            targetEl.setPointerCapture(pointerId);
          } catch (err) {}

          draggingItem = {
            type: 'board',
            isFreeSlot: species === FREE_SLOT_SPECIES,
            src: data.src,
            species: species,
            tier: tier,
            player: player,
            monsterType: monsterType,
            level: cellLevel,
            sourceIndex: sourceIndex,
            sourceClassName: cell.className
          };

          if (dragGhost) {
            if (species === FREE_SLOT_SPECIES) {
              dragGhost.style.backgroundImage = 'none';
            } else {
              dragGhost.style.backgroundImage = `url(${data.src})`;
            }
            dragGhost.style.display = 'block';
            dragGhost.style.left = '0px';
            dragGhost.style.top = '0px';
          }

          scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY);

          cell.innerHTML = '';
          cell.className = 'cell';
          delete cell.dataset.level;
        }
      }

      if (isDragging) {
        if (moveEvent.cancelable) {
          moveEvent.preventDefault();
        }
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY);
      }
    }

    function onUp(upEvent) {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      cancelDragUpdate();

      try {
        targetEl.releasePointerCapture(pointerId);
      } catch (err) {}

      clearHoverHighlight();

      if (!isDragging) {
        openCellEditModal(cell);
        return;
      }

      if (dragGhost) {
        dragGhost.style.display = 'none';
      }

      const dropTarget = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
      const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;
      const hitTrash = getTrashZoneAtPoint(upEvent.clientX, upEvent.clientY);

      if (hitTrash) {
        draggingItem = null;
        saveBoardState();
        return;
      }

      if (!targetCell || !mainGrid.contains(targetCell)) {
        revertToSourceCell();
        return;
      }

      const targetIndex = cells.indexOf(targetCell);
      const existingMonster = getCellMonsterElement(targetCell);

      let targetCellData = null;

      if (existingMonster) {
        const exSpecies = existingMonster.dataset ? existingMonster.dataset.species : '';
        const exTier = existingMonster.dataset ? existingMonster.dataset.tier : '';
        const exPlayer = existingMonster.dataset ? existingMonster.dataset.player : '';
        targetCellData = {
          isFreeSlot: exSpecies === FREE_SLOT_SPECIES,
          src:
            existingMonster.dataset && existingMonster.dataset.src
              ? existingMonster.dataset.src
              : existingMonster.src,
          species: exSpecies,
          tier: exTier,
          player: exPlayer,
          type:
            exSpecies === FREE_SLOT_SPECIES
              ? ''
              : (existingMonster.dataset && existingMonster.dataset.type
                  ? existingMonster.dataset.type
                  : getMonsterType({ species: exSpecies, tier: exTier })),
          level: targetCell.dataset.level || null,
          className: targetCell.className
        };
      }

      const targetSpecies = draggingItem.species;

      if (targetSpecies !== FREE_SLOT_SPECIES) {
        let isSpeciesOnBoard = false;

        cells.forEach((c, idx) => {
          if (idx === targetIndex || idx === sourceIndex) {
            return;
          }
          const im = getCellMonsterElement(c);
          if (im && im.dataset && im.dataset.species === targetSpecies) {
            if (
              currentGridType === '5' ||
              currentGridType === '3x4' ||
              im.dataset.player === draggingItem.player
            ) {
              isSpeciesOnBoard = true;
            }
          }
        });

        if (isSpeciesOnBoard) {
          const playerText = currentGridType === '6' ? `[${draggingItem.player}]` : '';
          alert(`${playerText} 同じ種族のタタは既に盤面に配置されています。`);
          revertToSourceCell();
          return;
        }
      }

      targetCell.className = 'cell';
      if (currentGridType === '6') {
        targetCell.classList.add(draggingItem.player === '1P' ? 'p1-cell' : 'p2-cell');
      }

      fillCellWithMonster(targetCell, {
        isFreeSlot: draggingItem.isFreeSlot,
        src: draggingItem.src,
        species: draggingItem.species,
        tier: draggingItem.tier,
        player: draggingItem.player,
        type: draggingItem.monsterType,
        level: draggingItem.level,
        className: targetCell.className
      });

      const sourceCell = cells[sourceIndex];
      if (targetCellData && sourceCell) {
        fillCellWithMonster(sourceCell, targetCellData);
      }

      draggingItem = null;
      saveBoardState();
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}

// ========================================
// ドラッグしたキャラを元へ戻す
// ========================================
function revertToSourceCell() {
  if (!draggingItem || draggingItem.type !== 'board') {
    return;
  }

  const cells = Array.from(mainGrid.children);
  const sourceCell = cells[draggingItem.sourceIndex];

  if (sourceCell) {
    fillCellWithMonster(sourceCell, {
      isFreeSlot: draggingItem.isFreeSlot,
      src: draggingItem.src,
      species: draggingItem.species,
      tier: draggingItem.tier,
      player: draggingItem.player,
      type: draggingItem.monsterType,
      level: draggingItem.level,
      className: draggingItem.sourceClassName
    });
  }

  draggingItem = null;
  saveBoardState();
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
  if (gridType === '6') {
    totalCells = 36;
  }
  if (gridType === '3x4') {
    totalCells = 12;
  }

  for (let i = 0; i < totalCells; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';

    cell.addEventListener('click', (e) => {
      e.stopPropagation();

      if (!currentSelected) {
        return;
      }

      const targetSpecies = currentSelected.species;
      const targetTier = currentSelected.tierNum;
      const isFree = targetSpecies === FREE_SLOT_SPECIES;

      let totalCount = 0;
      let p1Count = 0;
      let p2Count = 0;

      document.querySelectorAll('#mainGrid .cell').forEach(c => {
        const im = getCellMonsterElement(c);
        if (im) {
          totalCount++;
          if (im.dataset && im.dataset.player === '1P') {
            p1Count++;
          }
          if (im.dataset && im.dataset.player === '2P') {
            p2Count++;
          }
        }
      });

      const existingImg = getCellMonsterElement(cell);
      const isReplacingSelf =
        existingImg &&
        existingImg.dataset &&
        existingImg.dataset.species === targetSpecies &&
        (gridType !== '6' || existingImg.dataset.player === currentPlayer);

      if (!isReplacingSelf) {
        if (gridType === '3x4' && totalCount >= 12) {
          alert('道場では最大12体までしか配置できません。');
          return;
        }
        if (gridType === '6') {
          if (currentPlayer === '1P' && p1Count >= 15) {
            alert('1Pは最大15体までしか配置できません。');
            return;
          }
          if (currentPlayer === '2P' && p2Count >= 15) {
            alert('2Pは最大15体までしか配置できません。');
            return;
          }
        }
      }

      if (!isFree) {
        let isSpeciesOnBoard = false;

        document.querySelectorAll('#mainGrid .cell').forEach(c => {
          const im = getCellMonsterElement(c);
          if (im && im.dataset && im.dataset.species === targetSpecies) {
            if (gridType !== '6' || im.dataset.player === currentPlayer) {
              if (c !== cell) {
                isSpeciesOnBoard = true;
              }
            }
          }
        });

        if (isSpeciesOnBoard) {
          const playerText = gridType === '6' ? `[${currentPlayer}]` : '';
          alert(`${playerText} 同じ種族のタタは既に盤面に配置されています。`);
          return;
        }
      }

      const newCellClassName =
        'cell ' + (gridType === '6' ? (currentPlayer === '1P' ? 'p1-cell' : 'p2-cell') : '');

      fillCellWithMonster(cell, {
        isFreeSlot: isFree,
        src: currentSelected.imgUrl,
        species: targetSpecies,
        tier: targetTier,
        player: gridType === '6' ? currentPlayer : '1P',
        type: isFree ? '' : (currentSelected.type || getMonsterType({ species: targetSpecies, tier: targetTier })),
        className: newCellClassName.trim()
      });

      currentSelected = null;
      if (selectedNameEl) {
        selectedNameEl.textContent = 'なし';
      }

      saveBoardState();
      renderMonsters();
    });

    mainGrid.appendChild(cell);
  }

  loadBoardState();
}

// ========================================
// モンスター一覧（一括T対応＋自由枠追加・該当Tなしは非表示）
// ========================================
function renderMonsters() {
  monsterGrid.innerHTML = '';

  // 先頭に「自由枠」アイテムを追加
  const freeItem = document.createElement('div');
  freeItem.className = 'monster-item free-slot-item';
  freeItem.style.touchAction = 'pan-y';
  if (currentSelected && currentSelected.species === FREE_SLOT_SPECIES) {
    freeItem.classList.add('active');
  }
  freeItem.innerHTML = `
    <div class="free-slot-icon">＋</div>
    <div class="monster-name">自由枠</div>
  `;

  freeItem.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    let isDragging = false;

    function onMove(moveEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!isDragging && Math.hypot(dx, dy) > 10) {
        isDragging = true;
        try {
          freeItem.setPointerCapture(pointerId);
        } catch (err) {}

        draggingItem = {
          type: 'palette',
          isFreeSlot: true,
          src: '',
          species: FREE_SLOT_SPECIES,
          tier: '',
          player: currentGridType === '6' ? currentPlayer : '1P',
          monsterType: ''
        };

        if (dragGhost) {
          dragGhost.style.backgroundImage = 'none';
          dragGhost.style.display = 'block';
          dragGhost.style.left = '0px';
          dragGhost.style.top = '0px';
        }
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY);
      }

      if (isDragging) {
        if (moveEvent.cancelable) {
          moveEvent.preventDefault();
        }
        scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY);
      }
    }

    function onUp(upEvent) {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      cancelDragUpdate();
      try {
        freeItem.releasePointerCapture(pointerId);
      } catch (err) {}
      clearHoverHighlight();

      if (!isDragging) {
        if (currentSelected && currentSelected.species === FREE_SLOT_SPECIES) {
          currentSelected = null;
          if (selectedNameEl) {
            selectedNameEl.textContent = 'なし';
          }
        } else {
          currentSelected = {
            species: FREE_SLOT_SPECIES,
            tierNum: '',
            name: '自由枠',
            imgUrl: '',
            type: ''
          };
          if (selectedNameEl) {
            selectedNameEl.textContent = '自由枠';
          }
        }
        renderMonsters();
        return;
      }

      if (dragGhost) {
        dragGhost.style.display = 'none';
      }

      const dropTarget = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
      const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;
      const cells = Array.from(mainGrid.children);

      if (targetCell && mainGrid.contains(targetCell)) {
        const existingMonster = getCellMonsterElement(targetCell);
        const isReplacingSelf = existingMonster && existingMonster.dataset?.species === FREE_SLOT_SPECIES;

        if (!isReplacingSelf) {
          let totalCount = 0;
          let p1Count = 0;
          let p2Count = 0;
          cells.forEach(c => {
            const im = getCellMonsterElement(c);
            if (im) {
              totalCount++;
              if (im.dataset?.player === '1P') p1Count++;
              if (im.dataset?.player === '2P') p2Count++;
            }
          });

          if (currentGridType === '3x4' && totalCount >= 12) {
            alert('道場では最大12体までしか配置できません。');
            draggingItem = null;
            return;
          }
          if (currentGridType === '6') {
            if (draggingItem.player === '1P' && p1Count >= 15) {
              alert('1Pは最大15体までしか配置できません。');
              draggingItem = null;
              return;
            }
            if (draggingItem.player === '2P' && p2Count >= 15) {
              alert('2Pは最大15体までしか配置できません。');
              draggingItem = null;
              return;
            }
          }
        }

        targetCell.className = 'cell';
        if (currentGridType === '6') {
          targetCell.classList.add(draggingItem.player === '1P' ? 'p1-cell' : 'p2-cell');
        }

        fillCellWithMonster(targetCell, {
          isFreeSlot: true,
          src: '',
          species: FREE_SLOT_SPECIES,
          tier: '',
          player: draggingItem.player,
          type: '',
          className: targetCell.className
        });

        saveBoardState();
      }

      draggingItem = null;
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  monsterGrid.appendChild(freeItem);

  // currentBulkTier に該当する種族のみ表示（該当Tがなければ非表示）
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
    item.style.touchAction = 'pan-y';

    if (
      currentSelected &&
      currentSelected.species === species &&
      currentSelected.tierNum === currentBulkTier
    ) {
      item.classList.add('active');
    }

    item.innerHTML = `
      <img class="monster-type-icon" src="${typeImgUrl}" alt="${monsterObj.type}" onerror="this.style.display='none'" draggable="false">
      <img class="monster-thumb" src="${imgUrl}" alt="${name}" draggable="false" onerror="if(!this.dataset.retry){this.dataset.retry=1;this.src='${pngFallbackUrl}';}else if(this.dataset.retry=='1'){this.dataset.retry=2;this.src='${jpgFallbackUrl}';}else{this.outerHTML='<div class=\\'no-image-badge\\'>🌸 no image 🌸</div>';}">
      <div class="monster-name">${name}</div>
    `;

    item.addEventListener('pointerdown', (e) => {
      e.stopPropagation();

      if (e.button !== 0 && e.pointerType === 'mouse') {
        return;
      }

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      let isDragging = false;

      const paletteItemData = {
        species: monsterObj.species,
        tierNum: monsterObj.tierNum,
        name: monsterObj.name,
        imgUrl: imgUrl,
        type: monsterObj.type
      };

      function onMove(moveEvent) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        if (!isDragging && Math.hypot(dx, dy) > 10) {
          isDragging = true;

          try {
            item.setPointerCapture(pointerId);
          } catch (err) {}

          draggingItem = {
            type: 'palette',
            isFreeSlot: false,
            src: paletteItemData.imgUrl,
            species: paletteItemData.species,
            tier: paletteItemData.tierNum,
            player: currentGridType === '6' ? currentPlayer : '1P',
            monsterType: paletteItemData.type
          };

          if (dragGhost) {
            dragGhost.style.backgroundImage = `url(${paletteItemData.imgUrl})`;
            dragGhost.style.display = 'block';
            dragGhost.style.left = '0px';
            dragGhost.style.top = '0px';
          }

          scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY);
        }

        if (isDragging) {
          if (moveEvent.cancelable) {
            moveEvent.preventDefault();
          }
          scheduleDragUpdate(moveEvent.clientX, moveEvent.clientY);
        }
      }

      function onUp(upEvent) {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        cancelDragUpdate();

        try {
          item.releasePointerCapture(pointerId);
        } catch (err) {}

        clearHoverHighlight();

        if (!isDragging) {
          if (
            currentSelected &&
            currentSelected.species === species &&
            currentSelected.tierNum === currentBulkTier
          ) {
            currentSelected = null;
          } else {
            currentSelected = paletteItemData;
          }

          renderMonsters();

          if (selectedNameEl) {
            selectedNameEl.textContent = currentSelected
              ? `${currentSelected.name} (T${currentSelected.tierNum})`
              : 'なし';
          }
          return;
        }

        if (dragGhost) {
          dragGhost.style.display = 'none';
        }

        const dropTarget = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
        const targetCell = dropTarget ? dropTarget.closest('.cell, .board-slot') : null;
        const cells = Array.from(mainGrid.children);

        if (targetCell && mainGrid.contains(targetCell)) {
          const targetIndex = cells.indexOf(targetCell);
          const existingMonster = getCellMonsterElement(targetCell);
          const targetSpecies = draggingItem.species;

          let totalCount = 0;
          let p1Count = 0;
          let p2Count = 0;

          cells.forEach(c => {
            const im = getCellMonsterElement(c);
            if (im) {
              totalCount++;
              if (im.dataset?.player === '1P') p1Count++;
              if (im.dataset?.player === '2P') p2Count++;
            }
          });

          const isReplacingSelf =
            existingMonster &&
            existingMonster.dataset &&
            existingMonster.dataset.species === targetSpecies &&
            (currentGridType !== '6' || existingMonster.dataset.player === draggingItem.player);

          if (!isReplacingSelf) {
            if (currentGridType === '3x4' && totalCount >= 12) {
              alert('道場では最大12体までしか配置できません。');
              draggingItem = null;
              return;
            }
            if (currentGridType === '6') {
              if (draggingItem.player === '1P' && p1Count >= 15) {
                alert('1Pは最大15体までしか配置できません。');
                draggingItem = null;
                return;
              }
              if (draggingItem.player === '2P' && p2Count >= 15) {
                alert('2Pは最大15体までしか配置できません。');
                draggingItem = null;
                return;
              }
            }
          }

          let isSpeciesOnBoard = false;

          cells.forEach((c, idx) => {
            if (idx === targetIndex) {
              return;
            }
            const im = getCellMonsterElement(c);
            if (im && im.dataset && im.dataset.species === targetSpecies) {
              if (currentGridType !== '6' || im.dataset.player === draggingItem.player) {
                isSpeciesOnBoard = true;
              }
            }
          });

          if (isSpeciesOnBoard) {
            const playerText = currentGridType === '6' ? `[${draggingItem.player}]` : '';
            alert(`${playerText} 同じ種族のタタは既に盤面に配置されています。`);
            draggingItem = null;
            return;
          }

          targetCell.className = 'cell';
          if (currentGridType === '6') {
            targetCell.classList.add(draggingItem.player === '1P' ? 'p1-cell' : 'p2-cell');
          }

          fillCellWithMonster(targetCell, {
            isFreeSlot: false,
            src: draggingItem.src,
            species: draggingItem.species,
            tier: draggingItem.tier,
            player: draggingItem.player,
            type: draggingItem.monsterType,
            className: targetCell.className
          });

          saveBoardState();
        }

        draggingItem = null;
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    monsterGrid.appendChild(item);
  });

  updateScrollLaneThumb();
}

// ========================================
// アプリ全体クリック
// ========================================
document
  .getElementById('appContainer')
  ?.addEventListener('click', (e) => {
    if (
      !e.target.closest('.cell, .board-slot') &&
      !e.target.closest('.monster-item') &&
      !e.target.closest('.tier-bulk-btn')
    ) {
      if (currentSelected) {
        currentSelected = null;
        if (selectedNameEl) {
          selectedNameEl.textContent = 'なし';
        }
        renderMonsters();
      }
    }
  });

// ========================================
// 盤面クリア
// ========================================
document
  .getElementById('clearBtn')
  ?.addEventListener('click', (e) => {
    e.stopPropagation();

    currentSelected = null;
    closeCellEditModal();

    if (selectedNameEl) {
      selectedNameEl.textContent = 'なし';
    }

    document.querySelectorAll('.cell').forEach(cell => {
      cell.innerHTML = '';
      cell.className = 'cell';
      delete cell.dataset.level;
    });

    localStorage.removeItem('monsterBoard_cells');
    localStorage.removeItem('monsterBoard_chips');
    localStorage.removeItem('monsterBoard_protocol');

    selectedChipsMap = {
      '1P': [null, null, null],
      '2P': [null, null, null]
    };

    selectedProtocolMap = {
      '1P': null,
      '2P': null
    };

    applyChipsToSlots();
    applyProtocolToSlot();
    renderMonsters();
  });

// ========================================
// 画像保存（タイトル）
// ========================================
document
  .getElementById('saveBtn')
  ?.addEventListener('click', async (e) => {
    e.preventDefault();

    const boardFrame = document.getElementById('boardFrame');
    const appTitleInput = document.getElementById('appTitleInput');
    const playerSwitchContainer = document.getElementById('playerSwitchContainer');

    if (!boardFrame) {
      alert('盤面が見つかりません。');
      return;
    }

    if (currentGridType === '5') {
      const normalStageCount =
        Array.from(document.querySelectorAll('#mainGrid .cell'))
          .filter(cell => getCellMonsterElement(cell)).length;

      if (normalStageCount > 15) {
        alert(
          `ノーマルステージは最大15体までです。\n現在 ${normalStageCount}体配置されています。\n${normalStageCount - 15}体減らしてから画像化してください。`
        );
        return;
      }
    }

    const titleText = appTitleInput?.value?.trim() || 'タタ配置ツール';
    const isLightTheme = document.body.classList.contains('theme-light');
    const captureBackground = isLightTheme ? '#f1f5f9' : '#181a29';
    const captureText = isLightTheme ? '#26364b' : '#f8fafc';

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
    const cells = boardClone.querySelectorAll('.cell');

    cells.forEach(cell => {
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

    await new Promise(resolve =>
      requestAnimationFrame(() => setTimeout(resolve, 50))
    );

    try {
      const canvas = await html2canvas(captureContainer, {
        backgroundColor: captureBackground,
        scale: 3,
        useCORS: true,
        logging: false
      });

      captureContainer.remove();

      if (playerSwitchContainer) {
        playerSwitchContainer.style.visibility = '';
      }

      const imageURL = canvas.toDataURL('image/webp', 0.98);
      const downloadLink = document.createElement('a');
      downloadLink.href = imageURL;
      downloadLink.download = `${titleText}-${currentGridType}.webp`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch (err) {
      console.error('画像保存エラー:', err);
      alert('画像の保存に失敗しました。');
      if (playerSwitchContainer) {
        playerSwitchContainer.style.visibility = '';
      }
      if (document.body.contains(captureContainer)) {
        captureContainer.remove();
      }
    }
  });

// ========================================
// 1P / 2P切り替え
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
  localStorage.setItem('monsterBoard_theme', isLight ? 'light' : 'dark');
}

themeDarkBtn?.addEventListener('click', () => applyAppTheme('dark'));
themeLightBtn?.addEventListener('click', () => applyAppTheme('light'));

const savedTheme = localStorage.getItem('monsterBoard_theme');
applyAppTheme(savedTheme === 'light' ? 'light' : 'dark');

menuOpenBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  drawerOverlay?.classList.add('open');
});

drawerOverlay?.addEventListener('click', (e) => {
  if (e.target === drawerOverlay) {
    drawerOverlay.classList.remove('open');
  }
});

drawerMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
});

function switchStage(targetGrid) {
  if (currentGridType !== targetGrid) {
    localStorage.removeItem('monsterBoard_cells');
    localStorage.removeItem('monsterBoard_chips');
    localStorage.removeItem('monsterBoard_protocol');
    selectedChipsMap = {
      '1P': [null, null, null],
      '2P': [null, null, null]
    };
    selectedProtocolMap = {
      '1P': null,
      '2P': null
    };
  }
  currentSelected = null;
  if (selectedNameEl) {
    selectedNameEl.textContent = 'なし';
  }
  buildBoard(targetGrid);
  renderMonsters();
  drawerOverlay?.classList.remove('open');
}

normalStageBtn?.addEventListener('click', () => switchStage('5'));
zombieStageBtn?.addEventListener('click', () => switchStage('6'));
dojoStageBtn?.addEventListener('click', () => switchStage('3x4'));

// ========================================
// 初期化
// ========================================
buildBoard(currentGridType);
renderMonsters();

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
  helpCloseBtn?.focus();
}

function closeHelpWindow() {
  if (!helpOverlay) {
    return;
  }
  helpOverlay.classList.remove('open');
  helpOverlay.setAttribute('aria-hidden', 'true');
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
    if (pickerOverlay?.classList.contains('open')) {
      closePickerModal();
    } else if (cellEditPopover?.classList.contains('open')) {
      closeCellEditModal();
    } else if (helpOverlay?.classList.contains('open')) {
      closeHelpWindow();
    }
  }
});
