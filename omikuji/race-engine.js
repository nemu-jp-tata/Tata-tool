// race-engine.js

const ELEMENT_ADVANTAGE = Object.freeze({
  水: '炎',
  炎: '草',
  草: '岩',
  岩: '雷',
  雷: '水'
});

function getElementMatchup(attackerElement, defenderElement) {
  if (!attackerElement || !defenderElement) return 0;
  if (ELEMENT_ADVANTAGE[attackerElement] === defenderElement) return 1;
  if (ELEMENT_ADVANTAGE[defenderElement] === attackerElement) return -1;
  return 0;
}

export function createRaceEngine(
  state,
  dom,
  renderer,
  cutin,
  roster,
  sound,
  onAllFinished
) {
  const {
    raceStatusLabel,
    raceCommentary,
    distanceDisplay,
    photoFinishBadge
  } = dom;

  let finishCallbackTimer = null;

  // --------------------------------------------------
  // 共通処理
  // --------------------------------------------------

  // 動的な文字列をHTMLに埋め込む際のエスケープ
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => {
      const entities = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      };

      return entities[char];
    });
  }

  function playSound(method, ...args) {
    if (sound && typeof sound[method] === 'function') {
      sound[method](...args);
    }
  }

  function isOshiRacer(racer) {
    return Boolean(
      racer &&
      state.selectedOshiId &&
      racer.id === state.selectedOshiId
    );
  }

  function setStatusText(text) {
    if (!raceStatusLabel) return;
    const textEl = raceStatusLabel.querySelector('#raceStatusText');
    if (textEl) {
      textEl.textContent = text;
    } else {
      raceStatusLabel.textContent = text;
    }
  }

  function updateCommentary(htmlText, cooldownSec = 1.4) {
    if (!raceCommentary) return;
    if (state.commentaryCooldown > 0) return;

    const textEl = raceCommentary.querySelector('#raceCommentaryText');
    if (textEl) {
      textEl.innerHTML = htmlText;
    } else {
      raceCommentary.innerHTML = htmlText;
    }
    state.commentaryCooldown = cooldownSec;
  }

  function lockFirstPlaceToRacer(winnerId) {
    state.guaranteedWinnerId = winnerId;

    state.racers.forEach(other => {
      if (other.id !== winnerId && !other.finished) {
        other.stateEffect = null;
        other.effectTimer = 0;
      }
    });
  }

  // --------------------------------------------------
  // エフェクト生成
  // --------------------------------------------------

  function spawnParticles(meterX, lane, color, count) {
    if (!Array.isArray(state.particles)) {
      state.particles = [];
    }

    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: meterX,
        lane,
        vx: (Math.random() - 0.5) * 35,
        life: 0.45 + Math.random() * 0.35,
        color,
        size: 4 + Math.random() * 4
      });
    }
  }

  function spawnFloatingText(meterX, lane, text, color) {
    if (!Array.isArray(state.floatingTexts)) {
      state.floatingTexts = [];
    }

    const originScreenX = renderer.meterToScreenX(meterX) + 18;

    state.floatingTexts.push({
      x: meterX,
      anchorScreenX: originScreenX,
      lane,
      text,
      color,
      life: 1.65,
      maxLife: 1.65,
      offsetY: -10
    });
  }

  // --------------------------------------------------
  // レース初期化
  // --------------------------------------------------

  function resetRacePositions() {
    // 前回の結果表示タイマーを解除
    if (finishCallbackTimer !== null) {
      clearTimeout(finishCallbackTimer);
      finishCallbackTimer = null;
    }

    if (cutin?.clearAllBannersAndTimers) {
      cutin.clearAllBannersAndTimers();
    }

    state.status = 'IDLE';
    state.cameraX = 0;

    state.racersFinishedCount = 0;
    state.finishOrder = [];

    state.particles = [];
    state.floatingTexts = [];

    state.slowMoFactor = 1.0;
    state.commentaryCooldown = 0;

    // 10連勝確率約1%（単勝率 ~63%前後）を狙い、終盤の波乱を抑えめに抽選
    const dramaChancePerRace = 0.12;
    state.dramaScheduled = Math.random() < dramaChancePerRace;
    state.dramaTriggered = false;
    state.guaranteedWinnerId = null;

    state.racers.forEach((r, idx) => {
      const speedFactor = r.conditionMods?.speedFactor ?? 1.0;

      r.x = 10;
      r.lane = idx;
      r.speed = 0;
      r.baseSpeed = (76 + Math.random() * 10) * speedFactor;

      r.stateEffect = null;
      r.effectTimer = 0;
      r.elementMatchCooldown = 2.2 + Math.random() * 1.8;

      r.finished = false;
      r.finishRank = null;
    });

    state.obstacles.forEach(o => {
      if (o.triggeredBy instanceof Set) {
        o.triggeredBy.clear();
      } else {
        o.triggeredBy = new Set();
      }
    });

    if (photoFinishBadge) {
      photoFinishBadge.classList.add('hidden');
    }

    setStatusText('新春出走スタンバイOK！');

    if (raceCommentary) {
      const textEl = raceCommentary.querySelector('#raceCommentaryText');
      const initialText = '初日の出の開運神社ゲートを目指してタタたちが大激走！';
      if (textEl) {
        textEl.textContent = initialText;
      } else {
        raceCommentary.textContent = initialText;
      }
    }

    if (distanceDisplay) {
      distanceDisplay.textContent =
        `0 / ${state.trackLength}m`;
    }

    const startButton = document.getElementById('btnStartRace');

    if (startButton) {
      startButton.disabled = false;
    }

    roster.updateMinimap();
    roster.syncRacerDomPositions();
  }

  // --------------------------------------------------
  // レース開始
  // --------------------------------------------------

  function startRaceSequence() {
    if (!cutin?.startCountdown) return;

    cutin.startCountdown(() => {
      roster.generateTrackObjects();
      resetRacePositions();
    });
  }

  // --------------------------------------------------
  // レース更新
  // --------------------------------------------------

  function updateRace(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }

    const { viewWidth: w, viewHeight: h } = dom.getView();

    // ----------------------------------------------
    // 桜の花びら
    // ----------------------------------------------

    if (Array.isArray(state.sakuraPetals)) {
      state.sakuraPetals.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += 2.2 * dt;

        if (p.y > h) {
          p.y = -10;
          p.x = Math.random() * w;
        }

        if (p.x < -10) {
          p.x = w + 10;
        }
      });
    }

    // レース中以外はここで終了
    if (state.status !== 'RACING') return;

    // 中間カットイン中は一時停止
    if (state.midCutinPaused) return;

    if (!Array.isArray(state.racers) || state.racers.length === 0) {
      return;
    }

    // ----------------------------------------------
    // コメント表示クールダウン
    // ----------------------------------------------

    if (state.commentaryCooldown > 0) {
      state.commentaryCooldown = Math.max(
        0,
        state.commentaryCooldown - dt
      );
    }

    // ----------------------------------------------
    // レーサー情報
    // ----------------------------------------------

    const activeRacers = state.racers.filter(
      r => !r.finished
    );

    // 全員の現在位置から先頭位置を取得
    const leaderX = Math.max(
      ...state.racers.map(r => r.x)
    );

    // ----------------------------------------------
    // ゴール前スローモーション
    // ----------------------------------------------

    if (
      leaderX > state.trackLength - 65 &&
      state.racersFinishedCount === 0
    ) {
      state.slowMoFactor = 0.45;

      if (photoFinishBadge) {
        photoFinishBadge.classList.remove('hidden');
      }
    } else {
      state.slowMoFactor = 1.0;

      if (photoFinishBadge) {
        photoFinishBadge.classList.add('hidden');
      }
    }

    const effectiveDt = dt * state.slowMoFactor;

    // ----------------------------------------------
    // ゴール前の逆転イベント（レースごと最大1回・抽選済みのみ）
    // ----------------------------------------------

    if (
      state.dramaScheduled &&
      !state.dramaTriggered &&
      state.racersFinishedCount === 0 &&
      activeRacers.length >= 2 &&
      leaderX >= 780 &&
      leaderX < state.trackLength - 20
    ) {
      const sortedActive = [...activeRacers].sort(
        (a, b) => b.x - a.x
      );

      const frontRunner = sortedActive[0];
      const lastRunner = sortedActive[sortedActive.length - 1];
      const gap = frontRunner.x - lastRunner.x;

      if (gap >= 35) {
        const isOshiFront = isOshiRacer(frontRunner);

        // 推しタタが先頭のときは「一発逆転」自体を発生させない
        if (isOshiFront) {
          state.dramaTriggered = true;
        } else {
          state.dramaTriggered = true;

          if (Math.random() < 0.35) {
            const nonOshiCandidates = sortedActive.filter(
              (r, idx) => idx > 0 && !isOshiRacer(r)
            );

            const challenger =
              nonOshiCandidates.length > 0
                ? nonOshiCandidates[
                    Math.floor(Math.random() * nonOshiCandidates.length)
                  ]
                : lastRunner;

            frontRunner.stateEffect = 'BRAKE';
            frontRunner.effectTimer = 999;

            challenger.stateEffect = 'SUPER_SURGE';
            challenger.effectTimer = 999;

            lockFirstPlaceToRacer(challenger.id);

            playSound('playTrap');

            const frontName = escapeHtml(frontRunner.name);
            const challengerName = escapeHtml(challenger.name);

            cutin.showMidRaceCutin(
              `<span>🛑 一発逆転チャンス！先頭「${frontName}」大ブレーキ！</span>`,
              'brake',
              1100
            );

            spawnFloatingText(
              frontRunner.x,
              frontRunner.lane,
              '🛑 ゴール前大ブレーキ！！',
              '#fda4af'
            );

            spawnParticles(
              frontRunner.x,
              frontRunner.lane,
              '#f43f5e',
              10
            );

            updateCommentary(
              `<span>🛑 なんと先頭の「${frontName}」がゴール前で大ブレーキ！1位は「${challengerName}」か！？</span>`,
              2.2
            );

            return;
          } else {
            const oshiChasing = state.racers.find(
              r => isOshiRacer(r) && !r.finished && r.id !== frontRunner.id
            );

            const surgeTarget = oshiChasing || lastRunner;

            surgeTarget.stateEffect = 'SUPER_SURGE';
            surgeTarget.effectTimer = 999;

            lockFirstPlaceToRacer(surgeTarget.id);

            playSound('playBoost');

            const surgeName = escapeHtml(surgeTarget.name);

            cutin.showMidRaceCutin(
              `<span>🔥</span><span>一発逆転！「${surgeName}」爆走ごぼう抜き！！</span>`,
              'surge',
              1100
            );

            spawnFloatingText(
              surgeTarget.x,
              surgeTarget.lane,
              '🔥 爆走ごぼう抜き！！',
              '#fde047'
            );

            spawnParticles(
              surgeTarget.x,
              surgeTarget.lane,
              '#fb923c',
              16
            );

            updateCommentary(
              `<span>🔥</span><span>「${surgeName}」が爆走ごぼう抜きで1位を奪取！！</span>`,
              2.2
            );

            return;
          }
        }
      }
    }

    // ----------------------------------------------
    // 1位確定対象
    // ----------------------------------------------

    const guaranteedWinner = state.guaranteedWinnerId
      ? state.racers.find(
          r =>
            r.id === state.guaranteedWinnerId &&
            !r.finished
        )
      : null;

    // ----------------------------------------------
    // 各レーサーの移動
    // ----------------------------------------------

    state.racers.forEach(r => {
      if (r.finished) {
        return;
      }

      // --------------------------------------------
      // 状態異常タイマー
      // --------------------------------------------

      if (
        r.effectTimer > 0 &&
        r.effectTimer < 100
      ) {
        r.effectTimer -= effectiveDt;

        if (r.effectTimer <= 0) {
          r.effectTimer = 0;
          r.stateEffect = null;
        }
      }

      // --------------------------------------------
      // 基本速度
      // --------------------------------------------

      const isOshi = isOshiRacer(r);

      const rankRatio =
        1 - (r.x / Math.max(1, leaderX));

      // 団子状態・接戦を作りやすい追走ボーナス
      const catchupBonus = rankRatio * 21;

      // 推しタタをほんの少し底上げ（単勝率 ~63% / 10連勝 ~1% 目安）
      const oshiBonus = isOshi ? 7.5 : 0;

      const randomSwing =
        (Math.random() - 0.49) * 26;

      // --------------------------------------------
      // ランダム加速
      // --------------------------------------------

      const boostBonus = r.conditionMods?.boostBonus ?? 0;

      const boostChance =
        Math.max(0.05, (isOshi ? 0.37 : 0.25) + boostBonus) *
        effectiveDt;

      if (
        !r.stateEffect &&
        r.id !== state.guaranteedWinnerId &&
        Math.random() < boostChance
      ) {
        r.stateEffect = 'T3_BOOST';
        r.effectTimer = 1.25;

        playSound('playBoost');

        const skillName = escapeHtml(r.skill);
        const racerName = escapeHtml(r.name);

        spawnFloatingText(
          r.x,
          r.lane,
          `🎍${r.skill}！`,
          '#fef08a'
        );

        spawnParticles(
          r.x,
          r.lane,
          r.color,
          10
        );

        updateCommentary(
          `<span>✨</span><span>${racerName} が「${skillName}」を発動して急加速！</span>`
        );
      }

      // --------------------------------------------
      // 属性相性（5すくみ：水→炎→草→岩→雷→水）
      // --------------------------------------------

      if (typeof r.elementMatchCooldown !== 'number') {
        r.elementMatchCooldown = 2.5;
      } else if (r.elementMatchCooldown > 0) {
        r.elementMatchCooldown = Math.max(0, r.elementMatchCooldown - effectiveDt);
      }

      let elementMatchDelta = 0;

      if (r.elementMatchCooldown <= 0 && r.element) {
        const nearbyRivals = state.racers.filter(other => {
          if (other.id === r.id || other.finished || !other.element) return false;
          const dx = Math.abs(other.x - r.x);
          const laneDiff = Math.abs((other.lane ?? 0) - (r.lane ?? 0));
          return dx <= 28 && laneDiff <= 2;
        });

        let advantageTarget = null;
        let disadvantageTarget = null;

        for (const rival of nearbyRivals) {
          const match = getElementMatchup(r.element, rival.element);
          if (match === 1 && !advantageTarget) advantageTarget = rival;
          if (match === -1 && !disadvantageTarget) disadvantageTarget = rival;
        }

        if (advantageTarget) {
          r.elementMatchCooldown = 5.5;
          elementMatchDelta = 11.5;

          if (!r.stateEffect && r.id !== state.guaranteedWinnerId) {
            r.stateEffect = 'T3_BOOST';
            r.effectTimer = 0.85;
          }

          playSound('playBoost');
          spawnFloatingText(
            r.x,
            r.lane,
            `${r.elementIcon || '⚡'}相性◎！${r.element}→${advantageTarget.element}`,
            '#bbf7d0'
          );
          spawnParticles(r.x, r.lane, r.color || '#38bdf8', 8);

          const rName = escapeHtml(r.name);
          const tName = escapeHtml(advantageTarget.name);
          updateCommentary(
            `<span>${escapeHtml(r.elementIcon || '⚡')}</span><span>属性相性◎！「${rName}」(${escapeHtml(r.element)}) が「${tName}」(${escapeHtml(advantageTarget.element)}) を圧倒して加速！</span>`,
            1.8
          );
        } else if (disadvantageTarget && r.id !== state.guaranteedWinnerId && r.stateEffect !== 'SUPER_SURGE') {
          r.elementMatchCooldown = 6.0;
          elementMatchDelta = -5.5;

          spawnFloatingText(
            r.x,
            r.lane,
            `💦相性△…(${disadvantageTarget.element}に注意)`,
            '#fecdd3'
          );
        }
      }

      // --------------------------------------------
      // 速度計算
      // --------------------------------------------

      let currentSpeed =
        r.baseSpeed +
        catchupBonus +
        oshiBonus +
        randomSwing +
        elementMatchDelta;

      if (r.stateEffect === 'SUPER_SURGE') {
        const otherRacers = state.racers.filter(
          other =>
            other.id !== r.id &&
            !other.finished
        );

        const aheadGap = guaranteedWinner
          ? Math.max(
              0,
              Math.max(
                ...otherRacers.map(other => other.x),
                0
              ) - r.x
            )
          : 0;

        const surgeBoost = Math.min(
          6.0,
          4.0 + aheadGap * 0.025
        );

        currentSpeed = Math.max(
          currentSpeed * surgeBoost,
          r.baseSpeed * surgeBoost
        );
      } else if (r.stateEffect === 'BRAKE') {
        currentSpeed = Math.max(
          22,
          currentSpeed * 0.32
        );
      } else if (r.stateEffect === 'T3_BOOST') {
        currentSpeed *= 1.42;
      } else if (
        r.stateEffect === 'FREEZE' ||
        r.stateEffect === 'MOCHI'
      ) {
        currentSpeed *= 0.4;
      }

      // --------------------------------------------
      // 1位確定時の速度調整
      // --------------------------------------------

      if (
        guaranteedWinner &&
        r.id !== guaranteedWinner.id &&
        state.racersFinishedCount === 0
      ) {
        currentSpeed *= 0.57;
      }

      r.speed = Math.max(18, currentSpeed);

      r.x += r.speed * effectiveDt;

      // --------------------------------------------
      // 一発逆転の1位保証
      // --------------------------------------------

      if (
        guaranteedWinner &&
        r.id !== guaranteedWinner.id &&
        !guaranteedWinner.finished &&
        r.x >= state.trackLength
      ) {
        r.x = state.trackLength - 0.01;
      }

      // --------------------------------------------
      // 障害物判定
      // --------------------------------------------

      state.obstacles.forEach(obs => {
        if (!obs.triggeredBy) {
          obs.triggeredBy = new Set();
        }

        if (
          obs.lane !== r.lane ||
          obs.triggeredBy.has(r.id) ||
          Math.abs(r.x - obs.x) >= 14
        ) {
          return;
        }

        obs.triggeredBy.add(r.id);

        if (
          r.id === state.guaranteedWinnerId &&
          obs.effect !== 'T3_BOOST'
        ) {
          spawnFloatingText(
            r.x,
            r.lane,
            '🛡️開運オーラで弾いた！',
            '#38bdf8'
          );

          return;
        }

        if (
          (
            obs.effect === 'FREEZE' ||
            obs.effect === 'MOCHI'
          ) &&
          (
            r.stateEffect === 'T3_BOOST' ||
            r.stateEffect === 'SUPER_SURGE'
          )
        ) {
          spawnFloatingText(
            r.x,
            r.lane,
            '🛡️開運オーラで弾いた！',
            '#38bdf8'
          );
        } else {
          const hazardResist = r.conditionMods?.hazardResist ?? 0;
          const durationScale =
            obs.effect === 'T3_BOOST'
              ? 1.0
              : Math.max(0.65, 1.0 - hazardResist);

          r.stateEffect = obs.effect;

          r.effectTimer =
            (obs.effect === 'T3_BOOST' ? 1.4 : 1.05) *
            durationScale;

          if (obs.effect === 'T3_BOOST') {
            playSound('playBoost');

            spawnFloatingText(
              r.x,
              r.lane,
              obs.label,
              '#fde047'
            );

            spawnParticles(
              r.x,
              r.lane,
              '#f59e0b',
              10
            );

            if (obs.type === 'ZOMBIE_APPEAR') {
              const racerName = escapeHtml(r.name);

              updateCommentary(
                `<span>🦁</span><span>コースにゾンビが登場！${racerName} が猛ダッシュ！</span>`
              );
            }
          } else {
            playSound('playTrap');

            spawnFloatingText(
              r.x,
              r.lane,
              obs.label,
              '#bae6fd'
            );

            spawnParticles(
              r.x,
              r.lane,
              '#ffffff',
              8
            );
          }
        }
      });

      // --------------------------------------------
      // ゴール判定
      // --------------------------------------------

      if (r.x >= state.trackLength) {
        r.finished = true;

        state.racersFinishedCount++;

        r.finishRank = state.racersFinishedCount;

        state.finishOrder.push(r);

        if (r.finishRank === 1) {
          playSound('playTaiko', 145, 0.4);

          spawnFloatingText(
            r.x,
            r.lane,
            '👑 1着ゴール！！',
            '#fde047'
          );

          const racerName = escapeHtml(r.name);

          updateCommentary(
            `<span>🎉</span><span>1位は「${racerName}」！開運神社ゲートを突破！</span>`,
            2.5
          );
        }
      }
    });

    // ----------------------------------------------
    // 距離表示・カメラ
    // ----------------------------------------------

    const activeLeaderX = Math.min(
      state.trackLength + 30,
      Math.max(...state.racers.map(r => r.x))
    );

    if (distanceDisplay) {
      distanceDisplay.textContent =
        `${Math.min(
          state.trackLength,
          Math.floor(activeLeaderX)
        )} / ${state.trackLength}m`;
    }

    const viewMeters = renderer.getViewMeters();

    const targetCamX = Math.max(
      0,
      Math.min(
        state.trackLength - viewMeters + 85,
        activeLeaderX - viewMeters * 0.65
      )
    );

    state.cameraX +=
      (targetCamX - state.cameraX) * 3.1 * dt;

    roster.updateMinimap();

    // ----------------------------------------------
    // 全員ゴール判定
    // ----------------------------------------------

    if (
      state.racers.length > 0 &&
      state.racersFinishedCount >= state.racers.length
    ) {
      state.status = 'FINISHED';

      if (photoFinishBadge) {
        photoFinishBadge.classList.add('hidden');
      }

      setStatusText('全員ゴール！新春おみくじ発表！');

      const startButton =
        document.getElementById('btnStartRace');

      if (startButton) {
        startButton.disabled = false;
      }

      if (finishCallbackTimer === null) {
        finishCallbackTimer = setTimeout(() => {
          finishCallbackTimer = null;

          if (typeof onAllFinished === 'function') {
            onAllFinished();
          }
        }, 650);
      }
    }
  }

  // --------------------------------------------------
  // 外部公開
  // --------------------------------------------------

  return {
    resetRacePositions,
    startRaceSequence,
    updateRace
  };
}
