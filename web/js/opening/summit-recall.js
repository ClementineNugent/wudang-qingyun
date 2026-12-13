import { VIEW, HIT, CLEAR, SEAL } from './summit-walk.js?v=1';
import { paintInk, buildSummitRecallProfile } from './summit-ink.js?v=2';
import { createSummitStarfall } from './summit-starfall.js?v=1';
import { createSummitWaterVeils } from './summit-veils.js?v=1';

/**
 * Summit Recall Orchestrator (#32 Anime Rework — Style A 清冷仙侠空灵)
 *
 * Coordinates the 4-beat 92%–99% Tianzhu Summit climax:
 *   Beat 1 (92%–95%)   : Northern Seven Mansions star-vein charge -> 3D dual-star sky/mirror convergence
 *   Beat 2 (95.0%)     : Impact bloom, physical ripples & full-44m frost-cyan parallax Star-Abyss shockwave
 *   Beat 3 (95%–97.8%) : Two sweeping 3D curved water-mist silk wings condensing real journey photography
 *                        above (and reflected in) the 44m Sky-Mirror + 84 anti-gravity rising stardust motes
 *   Beat 4 (97.5%–99%) : Veils dissolve to stardust; poetic couplet + personal journey epigraph float clean
 *                        above centered converging Taiji seal trigger.
 */
export function createSummitRecall({
  THREE, scene, state, camera, scrollCtrl, cloudIp, mirrorWater,
  adaptiveQuality, prefersReduced, playWaterDropChime, wudangAudio
}) {
  const pool = mirrorWater.mirrorTerrace4;
  const { uInk, uMemory, uLanding } = pool.refl.material.uniforms;
  const landing = new THREE.Vector3(uLanding.value.x, pool.yPos, uLanding.value.y);

  const verse = document.getElementById('summitVerse');
  const verseA = verse?.querySelector('.sv-a') || verse?.firstElementChild || null;
  const verseB = verse?.querySelector('.sv-b') || null;
  const noteEl = document.getElementById('summitNote');
  const smooth = THREE.MathUtils.smoothstep;

  const starfall = scene ? createSummitStarfall({ THREE, scene, cloudIp, landing }) : null;
  const veils = scene ? createSummitWaterVeils({ THREE, scene }) : null;

  let active = false;
  let contacted = false;
  let detachedCue = false;
  let veilCue = false;
  let previous = 0;
  let hushUntil = 0;
  let paintedKey = '';
  let failed = false;
  let lastEpigraph = '';
  let lastUiKey = '';
  let cachedProfile = null;

  function ensureAbyssBase(memory) {
    if (failed || !memory) return;
    const key = memory.kind || 'steps';
    if (key === paintedKey) return;
    try {
      let tex = uInk.value;
      if (!tex) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        tex = uInk.value = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
      }
      paintInk(tex.image, key, false);
      tex.needsUpdate = true;
      paintedKey = key;
    } catch (err) {
      failed = true;
      uInk.value?.dispose();
      uInk.value = null;
      console.warn('Summit abyss base unavailable, retaining reflection', err);
    }
  }

  function resolveProfile(memory) {
    if (!memory) return null;
    const stats = scrollCtrl.getBehaviorStats?.() || null;
    const nextKey = `${memory.kind}|${memory.squirrel ? 1 : 0}|${stats?.topStopId || ''}|${(stats?.unlockedWonders || []).join(',')}`;
    if (cachedProfile && cachedProfile._cacheKey === nextKey) return cachedProfile;
    const profile = buildSummitRecallProfile(stats, state, memory);
    profile._cacheKey = nextKey;
    cachedProfile = profile;
    return profile;
  }

  function update(t) {
    const p = state.currentP;
    if (p < 0.045 && !state.interludeActive) {
      contacted = false;
      detachedCue = false;
      veilCue = false;
      cachedProfile = null;
    }
    const show = p > VIEW && p <= SEAL && !state.inspecting && !state.inEpilogue &&
      !state.interludeActive && !state.portalZooming && state.entered;

    const crossingDetach = show && previous >= VIEW && previous < 0.925 && p >= 0.925 && !detachedCue;
    const crossingHit = show && previous >= VIEW && previous < HIT && p >= HIT && !contacted;
    const crossingVeil = show && previous >= HIT && previous < 0.953 && p >= 0.953 && !veilCue;
    previous = p;

    if (show !== active) {
      active = show;
      document.body.classList.toggle('summit-recall', show);
      if (!show) {
        lastUiKey = '';
        uMemory.value.set(-1, 0, 0, prefersReduced ? 0 : 1);
        document.body.classList.remove('summit-water', 'summit-finale');
        starfall?.reset();
        if (veils) veils.root.visible = false;
        if (verse) {
          verse.style.opacity = '0';
          verse.setAttribute('aria-hidden', 'true');
        }
      }
    }
    if (!show) return;

    const memory = scrollCtrl.getMemory();
    const saver = prefersReduced || adaptiveQuality.getTier() !== 'high';
    const audioReady = state.audioOn && !document.hidden && performance.now() > hushUntil && !scrollCtrl.holding();

    ensureAbyssBase(memory);
    const profile = resolveProfile(memory);

    if (crossingDetach) {
      detachedCue = true;
      if (audioReady && !prefersReduced) {
        wudangAudio?.playDaoistQing?.({ gain: 0.18, rate: 1.48, pan: 0.10 });
      }
    }
    if (crossingHit) {
      contacted = true;
      starfall?.triggerImpact(t);
      if (!prefersReduced) {
        mirrorWater.triggerRipple(pool, landing.x, landing.z, 1.18, t);
        mirrorWater.triggerRipple(pool, landing.x - 2.6, landing.z + 1.4, 0.72, t + 0.14);
        mirrorWater.triggerRipple(pool, landing.x + 2.6, landing.z + 1.4, 0.72, t + 0.18);
      }
      if (audioReady) playWaterDropChime(landing.x, landing.z);
    }
    if (crossingVeil) {
      veilCue = true;
      if (audioReady && !prefersReduced) {
        wudangAudio?.playSilkWindSwish?.({ pan: 0.0, intensity: 0.34 });
      }
    }

    // Full-44m shockwave expansion & parallax Star-Abyss envelope across 95% -> 98.4%
    const phase = p >= HIT && p < 0.986 ? (p - HIT) / (0.986 - HIT) * 2.0 : -1.0;
    const sweepRadius = phase >= 0 ? (0.4 + Math.pow(Math.min(1, phase / 0.85), 0.72) * 22.0) : 0.0;
    const abyssEnv = phase >= 0
      ? smooth(p, HIT, 0.956) * (1 - smooth(p, 0.971, 0.983))
      : 0.0;

    uMemory.value.set(phase, sweepRadius, failed ? 0 : abyssEnv, prefersReduced ? 0 : 1);

    // Update 3D volumetric starfall, impact halo, 84 rising stardust motes & Feishu spirit ribbon
    starfall?.update({
      t, p, camera, show, saver, reduced: prefersReduced,
      hasFeishu: Boolean(memory?.squirrel),
      sweepRadius
    });

    // Update dual sweeping 3D curved water-mist silk wings (real photography & gold blueprint!)
    veils?.update({
      t, p, aspect: camera.aspect || 1.6, show, profile, saver, reduced: prefersReduced
    });

    // Update clean poetic verse + personalized journey epigraph + centered Taiji seal state
    const holding = scrollCtrl.holding();
    const inWaterAct = p < 0.973;
    const inFinale = p >= 0.973;
    const epigraph = profile?.epigraph || '';
    const uiKey = `${p.toFixed(4)}|${holding ? 1 : 0}|${epigraph}`;
    if (uiKey === lastUiKey) return;
    lastUiKey = uiKey;

    document.body.classList.toggle('summit-water', inWaterAct);
    document.body.classList.toggle('summit-finale', inFinale);

    if (noteEl && epigraph !== lastEpigraph) {
      noteEl.textContent = epigraph;
      lastEpigraph = epigraph;
    }

    const fade = holding ? 0 : 1;
    const aOp = fade * smooth(p, CLEAR, 0.978);
    const bOp = fade * smooth(p, 0.975, 0.983);
    const noteOp = fade * smooth(p, 0.979, 0.986);
    if (verse) {
      verse.style.opacity = aOp.toFixed(3);
      verse.style.setProperty('--sv-spread', `${((1 - bOp) * 0.14).toFixed(3)}em`);
      if (verseA) verseA.style.opacity = aOp.toFixed(3);
      if (verseB) verseB.style.opacity = bOp.toFixed(3);
      if (noteEl) noteEl.style.opacity = noteOp.toFixed(3);
      const hidden = bOp < 0.45 ? 'true' : 'false';
      if (verse.getAttribute('aria-hidden') !== hidden) verse.setAttribute('aria-hidden', hidden);
    }
  }

  function dispose() {
    uInk.value?.dispose();
    uInk.value = null;
    starfall?.dispose();
    veils?.dispose();
  }

  return {
    // Graceful anime gaze: gently dips ~8.5 deg onto the 44m Sky-Mirror & veils, then lifts to crown Golden Hall
    pitch: (p) => smooth(p, 0.927, 0.955) * (1 - smooth(p, 0.970, 0.989)) * 0.145,
    // Subtle IMAX wide-angle breath (+1.8 deg) while the 220° dual water-silk wings & 44m star-abyss bloom
    fovBoost: (p) => smooth(p, 0.946, 0.960) * (1 - smooth(p, 0.972, 0.988)) * 1.8,
    chord() { hushUntil = performance.now() + 5500; },
    update,
    dispose
  };
}
