import * as T from "three";

const MAX_ACTIVE = 24;
const PLAYER_EYE = 1.72;
const PLAYER_MAX_HP = 100;
const ATTACK_COOLDOWN = 0.92;
const RADAR_RANGE = 26;

const WEAPONS = {
  pistol: {
    name: "Pistol",
    mag: 12,
    reloadTime: 1.15,
    cooldown: 0.2,
    pellets: 1,
    spread: 0.004,
    bodyDmg: 42,
    headDmg: 130,
    push: 0.32,
    recoil: 1.0,
    infiniteReserve: true,
  },
  shotgun: {
    name: "Shotgun",
    mag: 6,
    reloadTime: 1.55,
    cooldown: 0.78,
    pellets: 7,
    spread: 0.068,
    bodyDmg: 26,
    headDmg: 52,
    push: 0.72,
    recoil: 1.85,
    infiniteReserve: false,
  },
};

// Procedural Web Audio sound engine with stone-hall reverb and 3D stereo panning.
function createAudio() {
  let ctx = null;
  let noiseBuf = null;
  let reverb = null;
  let reverbGain = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      // White noise buffer for gunshots & rasps
      const len = Math.floor(ctx.sampleRate * 0.55);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Procedural stone-hall impulse response (~0.95s decay)
      const irLen = Math.floor(ctx.sampleRate * 0.95);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const buf = ir.getChannelData(ch);
        for (let i = 0; i < irLen; i++) {
          const t = i / irLen;
          // Early reflections + exponential stone tail
          const decay = Math.pow(1 - t, 2.8);
          buf[i] = (Math.random() * 2 - 1) * decay;
        }
      }
      reverb = ctx.createConvolver();
      reverb.buffer = ir;
      reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.28;
      reverb.connect(reverbGain).connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function makePanner(c, pan = 0) {
    if (typeof c.createStereoPanner === "function") {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    return null;
  }

  function gunshot(kind = "pistol") {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const isShotgun = kind === "shotgun";

    // Low punch
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isShotgun ? 115 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(
      isShotgun ? 26 : 38,
      now + (isShotgun ? 0.24 : 0.11),
    );
    og.gain.setValueAtTime(isShotgun ? 0.5 : 0.34, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + (isShotgun ? 0.25 : 0.12));
    osc.connect(og);
    og.connect(c.destination);
    if (reverb) og.connect(reverb);
    osc.start(now);
    osc.stop(now + (isShotgun ? 0.26 : 0.13));

    // Noise crack / boom with hall reverb tail
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = isShotgun ? "lowpass" : "bandpass";
    filt.frequency.setValueAtTime(isShotgun ? 1250 : 1480, now);
    if (!isShotgun) filt.Q.value = 0.85;
    const ng = c.createGain();
    ng.gain.setValueAtTime(isShotgun ? 0.44 : 0.3, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (isShotgun ? 0.28 : 0.16));
    src.connect(filt).connect(ng);
    ng.connect(c.destination);
    if (reverb) ng.connect(reverb);
    src.start(now);
    src.stop(now + (isShotgun ? 0.3 : 0.17));

    // Brass casing clink on travertine floor
    const clinkDelay = isShotgun ? 0.54 : 0.29;
    const clink = c.createOscillator();
    const cg = c.createGain();
    clink.type = "sine";
    const f0 = isShotgun ? 2600 : 3800 + Math.random() * 500;
    clink.frequency.setValueAtTime(f0, now + clinkDelay);
    clink.frequency.exponentialRampToValueAtTime(f0 * 0.72, now + clinkDelay + 0.045);
    cg.gain.setValueAtTime(0.032, now + clinkDelay);
    cg.gain.exponentialRampToValueAtTime(0.001, now + clinkDelay + 0.05);
    clink.connect(cg).connect(c.destination);
    clink.start(now + clinkDelay);
    clink.stop(now + clinkDelay + 0.055);

    // Shotgun pump rack click
    if (isShotgun) {
      for (const [offset, freq] of [
        [0.34, 480],
        [0.46, 690],
      ]) {
        const p = c.createOscillator();
        const pg = c.createGain();
        p.type = "square";
        p.frequency.setValueAtTime(freq, now + offset);
        p.frequency.exponentialRampToValueAtTime(freq * 0.55, now + offset + 0.04);
        pg.gain.setValueAtTime(0.075, now + offset);
        pg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
        p.connect(pg).connect(c.destination);
        p.start(now + offset);
        p.stop(now + offset + 0.05);
      }
    }
  }

  function dryFire() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.03);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  function reload() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    for (const [offset, freq] of [
      [0.05, 520],
      [0.52, 760],
      [0.92, 1080],
    ]) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + offset + 0.045);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g).connect(c.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    }
  }

  function hit(headshot) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = headshot ? "sine" : "triangle";
    osc.frequency.setValueAtTime(headshot ? 920 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1380 : 95, now + 0.075);
    g.gain.setValueAtTime(headshot ? 0.17 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function pickup() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    for (const [offset, freq] of [
      [0, 523],
      [0.07, 659],
      [0.14, 784],
    ]) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + offset);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      osc.connect(g).connect(c.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    }
  }

  // Distance-attenuated, stereo-panned formant-filtered zombie groan
  function groan(distance, pan = 0, isBrute = false) {
    const c = ensure();
    if (!c) return;
    const vol = Math.max(0.025, Math.min(0.18, (1 - distance / 22) * 0.2));
    const now = c.currentTime;
    const osc = c.createOscillator();
    const f1 = c.createBiquadFilter();
    const f2 = c.createBiquadFilter();
    const g = c.createGain();
    osc.type = "sawtooth";
    const startF = (isBrute ? 56 : 84) + Math.random() * 24;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.64, now + 0.62);
    f1.type = "bandpass";
    f1.frequency.setValueAtTime(isBrute ? 210 : 320 + Math.random() * 110, now);
    f1.Q.value = 3.5;
    f2.type = "lowpass";
    f2.frequency.setValueAtTime(900, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.66);

    const panner = makePanner(c, pan);
    osc.connect(f1).connect(f2).connect(g);
    if (panner) {
      g.connect(panner);
      panner.connect(c.destination);
      if (reverb) panner.connect(reverb);
    } else {
      g.connect(c.destination);
    }
    osc.start(now);
    osc.stop(now + 0.68);
  }

  // Aggressive close-range lunge snarl (stereo-panned)
  function lungeSnarl(pan = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(780, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.24);
    bp.Q.value = 2.4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    const panner = makePanner(c, pan);
    src.connect(bp).connect(g);
    if (panner) {
      g.connect(panner).connect(c.destination);
    } else {
      g.connect(c.destination);
    }
    src.start(now);
    src.stop(now + 0.28);
  }

  function heartbeat() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    for (const [offset, freq, amp] of [
      [0, 58, 0.18],
      [0.18, 50, 0.12],
    ]) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.13);
      g.gain.setValueAtTime(amp, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g).connect(c.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    }
  }

  function fireballCast(pan = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(320, now + 0.28);
    bp.Q.value = 1.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    const panner = makePanner(c, pan);
    src.connect(bp).connect(g);
    if (panner) {
      g.connect(panner);
      panner.connect(c.destination);
      if (reverb) panner.connect(reverb);
    } else {
      g.connect(c.destination);
    }
    src.start(now);
    src.stop(now + 0.32);
  }

  function fireballHit() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  function playerHurt() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function waveStart() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(185, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(g);
    g.connect(c.destination);
    if (reverb) g.connect(reverb);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  return {
    gunshot,
    dryFire,
    reload,
    hit,
    pickup,
    groan,
    lungeSnarl,
    fireballCast,
    fireballHit,
    heartbeat,
    playerHurt,
    waveStart,
  };
}

// Shared assets for 2.5D Doom sprites, fireballs, hitboxes, pickups, and impact sparks.
async function loadZombieAssets(renderer, onProgress) {
  const loader = new T.TextureLoader();
  const spriteFiles = [
    ["orb", "./zombies/orb.webp", 28],
    ["imp", "./zombies/imp.webp", 48],
    ["bull", "./zombies/bull.webp", 68],
  ];
  const sprites = {};
  for (const [key, url, pct] of spriteFiles) {
    onProgress?.(pct, "Loading Doom monsters");
    const tex = await loader.loadAsync(url);
    tex.colorSpace = T.SRGBColorSpace;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    renderer.initTexture(tex);
    const aspect = tex.image ? tex.image.width / tex.image.height : 1;
    sprites[key] = { tex, aspect };
  }

  const geo = {
    shadow: new T.CircleGeometry(0.56, 16),
    bodyHit: new T.CylinderGeometry(0.46, 0.46, 1.35, 8),
    headHit: new T.SphereGeometry(0.32, 8, 6),
    orbBodyHit: new T.SphereGeometry(0.66, 8, 6),
    orbEyeHit: new T.SphereGeometry(0.3, 8, 6),
    fireCore: new T.SphereGeometry(0.11, 8, 6),
    fireHalo: new T.SphereGeometry(0.23, 8, 6),
    spark: new T.BoxGeometry(0.042, 0.042, 0.042),
    medBox: new T.BoxGeometry(0.42, 0.28, 0.32),
    medCrossA: new T.BoxGeometry(0.16, 0.045, 0.33),
    medCrossB: new T.BoxGeometry(0.045, 0.16, 0.33),
    ammoBox: new T.BoxGeometry(0.44, 0.26, 0.3),
    ammoStripe: new T.BoxGeometry(0.45, 0.06, 0.31),
    ring: new T.RingGeometry(0.34, 0.44, 20),
  };
  geo.shadow.rotateX(-Math.PI / 2);
  geo.ring.rotateX(-Math.PI / 2);

  const shadowMat = new T.MeshBasicMaterial({
    color: 0x16120d,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  const sparkBodyMat = new T.MeshBasicMaterial({ color: 0xe06d44 });
  const sparkHeadMat = new T.MeshBasicMaterial({ color: 0xffe066 });
  const fireOrangeCore = new T.MeshBasicMaterial({ color: 0xfff3b0 });
  const fireOrangeHalo = new T.MeshBasicMaterial({
    color: 0xff5a1f,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const fireGreenCore = new T.MeshBasicMaterial({ color: 0xd8ffbe });
  const fireGreenHalo = new T.MeshBasicMaterial({
    color: 0x35e05a,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });

  const medWhiteMat = new T.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.45 });
  const medCrossMat = new T.MeshBasicMaterial({ color: 0x234b43 });
  const ammoBodyMat = new T.MeshStandardMaterial({ color: 0x4b533b, roughness: 0.65 });
  const ammoStripeMat = new T.MeshBasicMaterial({ color: 0xd8a84e });
  const medRingMat = new T.MeshBasicMaterial({
    color: 0x234b43,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const ammoRingMat = new T.MeshBasicMaterial({
    color: 0xc28f34,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  return {
    sprites,
    geo,
    shadowMat,
    hitMat,
    sparkBodyMat,
    sparkHeadMat,
    fireOrangeCore,
    fireOrangeHalo,
    fireGreenCore,
    fireGreenHalo,
    medWhiteMat,
    medCrossMat,
    ammoBodyMat,
    ammoStripeMat,
    medRingMat,
    ammoRingMat,
  };
}

// First-person weapon viewmodels (detailed Pistol + Pump Shotgun) with moving parts & ejecting shells.
function createWeaponViewmodel() {
  const root = new T.Group();
  root.position.set(0.24, -0.22, -0.43);

  const gunmetal = new T.MeshStandardMaterial({
    color: 0x32373d,
    roughness: 0.36,
    metalness: 0.78,
  });
  const darkSteel = new T.MeshStandardMaterial({
    color: 0x1e2126,
    roughness: 0.48,
    metalness: 0.65,
  });
  const chromeBarrel = new T.MeshStandardMaterial({
    color: 0x9aa2ab,
    roughness: 0.25,
    metalness: 0.9,
  });
  const wood = new T.MeshStandardMaterial({
    color: 0x6f462a,
    roughness: 0.56,
    metalness: 0.08,
  });
  const woodDark = new T.MeshStandardMaterial({
    color: 0x4f301b,
    roughness: 0.65,
    metalness: 0.06,
  });
  const brassMat = new T.MeshStandardMaterial({
    color: 0xd9a94e,
    roughness: 0.28,
    metalness: 0.88,
  });
  const shellRedMat = new T.MeshStandardMaterial({
    color: 0xb83227,
    roughness: 0.45,
    metalness: 0.15,
  });
  const sightMat = new T.MeshBasicMaterial({ color: 0x58e2c4 });
  const rearSightMat = new T.MeshBasicMaterial({ color: 0xd9e8e4 });
  const portDark = new T.MeshBasicMaterial({ color: 0x0e1012 });

  // ── PISTOL (Tactical Sidearm with moving slide & removable magazine) ──
  const pistol = new T.Group();

  // Moving slide group (kicks back on shot & reload rack)
  const pSlideGroup = new T.Group();
  const pSlide = new T.Mesh(new T.BoxGeometry(0.066, 0.064, 0.34), gunmetal);
  pSlide.position.set(0, 0.032, -0.05);
  const pRib = new T.Mesh(new T.BoxGeometry(0.036, 0.012, 0.33), darkSteel);
  pRib.position.set(0, 0.066, -0.05);
  const pPort = new T.Mesh(new T.BoxGeometry(0.012, 0.028, 0.072), portDark);
  pPort.position.set(0.031, 0.042, -0.04);
  const pFrontSight = new T.Mesh(new T.BoxGeometry(0.011, 0.014, 0.016), sightMat);
  pFrontSight.position.set(0, 0.075, -0.2);
  const pRearL = new T.Mesh(new T.BoxGeometry(0.012, 0.014, 0.016), rearSightMat);
  pRearL.position.set(-0.018, 0.074, 0.105);
  const pRearR = new T.Mesh(new T.BoxGeometry(0.012, 0.014, 0.016), rearSightMat);
  pRearR.position.set(0.018, 0.074, 0.105);
  // Slide serrations
  for (let i = 0; i < 4; i++) {
    const ser = new T.Mesh(new T.BoxGeometry(0.07, 0.042, 0.007), darkSteel);
    ser.position.set(0, 0.03, 0.035 + i * 0.016);
    pSlideGroup.add(ser);
  }
  pSlideGroup.add(pSlide, pRib, pPort, pFrontSight, pRearL, pRearR);

  // Fixed lower frame, barrel, trigger guard, walnut grip & removable mag
  const pFrame = new T.Mesh(new T.BoxGeometry(0.058, 0.034, 0.31), darkSteel);
  pFrame.position.set(0, -0.01, -0.035);
  const pBarrel = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.22, 10), chromeBarrel);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.032, -0.15);
  const pBore = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.02, 8), portDark);
  pBore.rotation.x = Math.PI / 2;
  pBore.position.set(0, 0.032, -0.258);
  const pGuard = new T.Mesh(new T.BoxGeometry(0.02, 0.045, 0.075), darkSteel);
  pGuard.position.set(0, -0.045, -0.015);
  const pGrip = new T.Mesh(new T.BoxGeometry(0.056, 0.15, 0.088), darkSteel);
  pGrip.position.set(0, -0.082, 0.062);
  pGrip.rotation.x = 0.25;
  const pPanel = new T.Mesh(new T.BoxGeometry(0.062, 0.118, 0.062), wood);
  pPanel.position.set(0, -0.082, 0.062);
  pPanel.rotation.x = 0.25;
  const pMag = new T.Mesh(new T.BoxGeometry(0.046, 0.14, 0.07), gunmetal);
  pMag.position.set(0, -0.09, 0.064);
  pMag.rotation.x = 0.25;

  pistol.add(pSlideGroup, pFrame, pBarrel, pBore, pGuard, pGrip, pPanel, pMag);

  // ── PUMP SHOTGUN (Classic Doom Trench/Pump Shotgun with moving pump forend) ──
  const shotgun = new T.Group();
  const sReceiver = new T.Mesh(new T.BoxGeometry(0.082, 0.092, 0.34), darkSteel);
  sReceiver.position.set(0, 0.008, -0.03);
  const sTopRib = new T.Mesh(new T.BoxGeometry(0.024, 0.014, 0.72), gunmetal);
  sTopRib.position.set(0, 0.06, -0.22);
  const sPort = new T.Mesh(new T.BoxGeometry(0.014, 0.034, 0.1), portDark);
  sPort.position.set(0.038, 0.018, -0.05);
  const sGate = new T.Mesh(new T.BoxGeometry(0.038, 0.012, 0.09), brassMat);
  sGate.position.set(0, -0.038, -0.04);
  const sStock = new T.Mesh(new T.BoxGeometry(0.072, 0.108, 0.28), wood);
  sStock.position.set(0, -0.032, 0.21);
  sStock.rotation.x = 0.14;
  const sBarrel = new T.Mesh(new T.CylinderGeometry(0.023, 0.024, 0.56, 12), gunmetal);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.036, -0.37);
  const sBore = new T.Mesh(new T.CylinderGeometry(0.017, 0.017, 0.02, 10), portDark);
  sBore.rotation.x = Math.PI / 2;
  sBore.position.set(0, 0.036, -0.648);
  const sTube = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.44, 10), darkSteel);
  sTube.rotation.x = Math.PI / 2;
  sTube.position.set(0, -0.006, -0.31);
  const sClamp = new T.Mesh(new T.BoxGeometry(0.052, 0.076, 0.024), darkSteel);
  sClamp.position.set(0, 0.015, -0.5);
  const sBead = new T.Mesh(new T.SphereGeometry(0.009, 6, 5), sightMat);
  sBead.position.set(0, 0.07, -0.62);

  // Moving ribbed wooden pump forend
  const sPumpGroup = new T.Group();
  const sPump = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.19, 10), wood);
  sPump.rotation.x = Math.PI / 2;
  sPump.position.set(0, -0.008, -0.33);
  for (let i = -3; i <= 3; i++) {
    const groove = new T.Mesh(new T.CylinderGeometry(0.038, 0.038, 0.009, 10), woodDark);
    groove.rotation.x = Math.PI / 2;
    groove.position.set(0, -0.008, -0.33 + i * 0.024);
    sPumpGroup.add(groove);
  }
  sPumpGroup.add(sPump);

  shotgun.add(
    sReceiver,
    sTopRib,
    sPort,
    sGate,
    sStock,
    sBarrel,
    sBore,
    sTube,
    sClamp,
    sBead,
    sPumpGroup,
  );
  shotgun.visible = false;

  // Multi-fin star muzzle flash (emissive only — zero dynamic lights / shader recompiles)
  const flash = new T.Group();
  const flashCoreMat = new T.MeshBasicMaterial({
    color: 0xfff8cc,
    transparent: true,
    opacity: 0.96,
  });
  const flashFinMat = new T.MeshBasicMaterial({
    color: 0xffa62e,
    transparent: true,
    opacity: 0.85,
  });
  const fCore = new T.Mesh(new T.OctahedronGeometry(0.048, 0), flashCoreMat);
  const fFin1 = new T.Mesh(new T.BoxGeometry(0.19, 0.026, 0.026), flashFinMat);
  const fFin2 = new T.Mesh(new T.BoxGeometry(0.026, 0.19, 0.026), flashFinMat);
  const fFin3 = new T.Mesh(new T.BoxGeometry(0.14, 0.022, 0.022), flashFinMat);
  fFin3.rotation.z = Math.PI / 4;
  const fFin4 = new T.Mesh(new T.BoxGeometry(0.14, 0.022, 0.022), flashFinMat);
  fFin4.rotation.z = -Math.PI / 4;
  flash.add(fCore, fFin1, fFin2, fFin3, fFin4);
  flash.position.set(0, 0.032, -0.31);
  flash.visible = false;

  // Shell casing container in camera space for crisp ejecting brass & red shells
  const shellContainer = new T.Group();
  const shells = [];
  const pistolShellGeo = new T.CylinderGeometry(0.0055, 0.0055, 0.022, 6);
  const shotgunShellGeo = new T.CylinderGeometry(0.011, 0.011, 0.044, 7);

  function ejectShell(kind) {
    const isShotgun = kind === "shotgun";
    const mesh = new T.Mesh(
      isShotgun ? shotgunShellGeo : pistolShellGeo,
      isShotgun ? shellRedMat : brassMat,
    );
    mesh.position.set(
      root.position.x + (isShotgun ? 0.045 : 0.038),
      root.position.y + (isShotgun ? 0.022 : 0.045),
      root.position.z + (isShotgun ? -0.05 : -0.04),
    );
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    shellContainer.add(mesh);
    shells.push({
      mesh,
      vx: (isShotgun ? 0.62 : 0.72) + Math.random() * 0.25,
      vy: (isShotgun ? 0.55 : 0.65) + Math.random() * 0.22,
      vz: 0.12 + Math.random() * 0.15,
      rx: (Math.random() - 0.5) * 18,
      ry: (Math.random() - 0.5) * 18,
      rz: 12 + Math.random() * 8,
      life: 0.45,
    });
  }

  function updateShells(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      if (s.life <= 0) {
        shellContainer.remove(s.mesh);
        shells.splice(i, 1);
      } else {
        s.vy -= 3.6 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.rotation.x += s.rx * dt;
        s.mesh.rotation.y += s.ry * dt;
        s.mesh.rotation.z += s.rz * dt;
      }
    }
  }

  root.add(pistol, shotgun, flash);
  root.traverse((o) => {
    o.frustumCulled = false;
    o.raycast = () => {};
  });
  root.visible = false;

  function setModel(kind) {
    pistol.visible = kind === "pistol";
    shotgun.visible = kind === "shotgun";
    flash.position.set(
      0,
      kind === "shotgun" ? 0.036 : 0.032,
      kind === "shotgun" ? -0.69 : -0.31,
    );
    flash.scale.setScalar(kind === "shotgun" ? 1.45 : 0.92);
  }

  return {
    root,
    shellContainer,
    flash,
    pSlideGroup,
    pMag,
    sPumpGroup,
    setModel,
    ejectShell,
    updateShells,
  };
}

// Precompute a reachable navigation graph across the entire museum once when Zombie Mode loads.
// Because walls, benches, stairs, and the reflecting pool are static, per-frame BFS over integer
// adjacency lists takes < 0.3ms for the whole museum and guarantees zombies never get stranded.
function buildNavGraph(geo, seedX, seedZ, seedY) {
  const step = 0.8;
  const snap = (v) => Math.round(v / step) * step;
  const sx = snap(seedX);
  const sz = snap(seedZ);
  const sy = geo.ground(sx, sz, seedY) ?? 0;

  const nodes = [];
  const adj = [];
  const byCell = new Map(); // "ix,iz" -> [nodeIdx, ...] (supports multi-level floors)
  const byKey = new Map();

  const cellKey = (ix, iz) => `${ix},${iz}`;
  const fullKey = (ix, iz, ih) => `${ix},${iz},${ih}`;

  function addNode(x, z, y) {
    const ix = Math.round(x / step);
    const iz = Math.round(z / step);
    const ih = Math.round(y * 2);
    const fk = fullKey(ix, iz, ih);
    const existing = byKey.get(fk);
    if (existing !== undefined) return existing;
    const idx = nodes.length;
    nodes.push({ x, z, y, ix, iz, roomId: geo.room(x, z)?.id ?? null });
    adj.push([]);
    byKey.set(fk, idx);
    const ck = cellKey(ix, iz);
    let list = byCell.get(ck);
    if (!list) {
      list = [];
      byCell.set(ck, list);
    }
    list.push(idx);
    return idx;
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  const root = addNode(sx, sz, sy);
  const queue = [root];

  for (let qi = 0; qi < queue.length && nodes.length < 7500; qi++) {
    const u = queue[qi];
    const nu = nodes[u];
    for (const [dx, dz] of dirs) {
      const nx = (nu.ix + dx) * step;
      const nz = (nu.iz + dz) * step;
      if (Math.abs(nx) > 68 || Math.abs(nz) > 58) continue;
      const ny = geo.ground(nx, nz, nu.y);
      if (ny === null || Math.abs(ny - nu.y) > 0.45) continue;
      // Prevent diagonal corner-cutting into walls/benches
      if (dx !== 0 && dz !== 0) {
        if (
          geo.ground((nu.ix + dx) * step, nu.z, nu.y) === null ||
          geo.ground(nu.x, (nu.iz + dz) * step, nu.y) === null
        )
          continue;
      }
      if (!geo.line([nu.x, nu.z, nu.y], [nx, nz, ny])) continue;
      const had = byKey.has(fullKey(nu.ix + dx, nu.iz + dz, Math.round(ny * 2)));
      const v = addNode(nx, nz, ny);
      adj[u].push(v);
      if (!had) queue.push(v);
    }
  }

  const parent = new Int32Array(nodes.length);
  const dist = new Int32Array(nodes.length);
  const bfsQueue = new Int32Array(nodes.length);

  function nearestNode(x, z, y) {
    const cix = Math.round(x / step);
    const ciz = Math.round(z / step);
    let best = -1;
    let bestScore = Infinity;
    for (let r = 0; r <= 3; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const list = byCell.get(cellKey(cix + dx, ciz + dz));
          if (!list) continue;
          for (const idx of list) {
            const n = nodes[idx];
            const dh = Math.abs(n.y - y);
            if (dh > 1.2) continue;
            const score = Math.hypot(n.x - x, n.z - z) + dh * 2.5;
            if (score < bestScore) {
              bestScore = score;
              best = idx;
            }
          }
        }
      }
      if (best !== -1) return best;
    }
    return best;
  }

  function updateFlow(px, pz, py) {
    parent.fill(-1);
    dist.fill(-1);
    const start = nearestNode(px, pz, py);
    if (start === -1) return;
    parent[start] = start;
    dist[start] = 0;
    let head = 0;
    let tail = 0;
    bfsQueue[tail++] = start;
    while (head < tail) {
      const u = bfsQueue[head++];
      const du = dist[u] + 1;
      const neighbors = adj[u];
      for (let i = 0; i < neighbors.length; i++) {
        const v = neighbors[i];
        if (dist[v] !== -1) continue;
        dist[v] = du;
        parent[v] = u;
        bfsQueue[tail++] = v;
      }
    }
  }

  function nextTarget(x, z, y) {
    const idx = nearestNode(x, z, y);
    if (idx === -1 || parent[idx] === -1) return null;
    // Look 2-3 hops ahead along the shortest path for smooth cornering when line-of-sight is clear.
    let target = parent[idx];
    const hop2 = parent[target];
    if (hop2 !== -1 && hop2 !== target) {
      const n2 = nodes[hop2];
      if (geo.line([x, z, y], [n2.x, n2.z, n2.y])) {
        target = hop2;
        const hop3 = parent[hop2];
        if (hop3 !== -1 && hop3 !== hop2) {
          const n3 = nodes[hop3];
          if (geo.line([x, z, y], [n3.x, n3.z, n3.y])) {
            target = hop3;
          }
        }
      }
    }
    return nodes[target];
  }

  // Build guaranteed-reachable spawn pools directly from the graph (spaced ~2.4m apart)
  const spawnAll = [];
  const spawnGalleries = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.ix % 3 !== 0 || n.iz % 3 !== 0) continue;
    // Avoid spawning right on stairs or narrow ledges where fewer than 4 neighbors exist
    if (adj[i].length < 4) continue;
    const pt = [n.x, n.z, n.y, n.roomId];
    spawnAll.push(pt);
    if (n.roomId && n.roomId !== "entry") spawnGalleries.push(pt);
  }

  return { nodes, updateFlow, nextTarget, nearestNode, spawnAll, spawnGalleries };
}

export async function createZombieMode({
  layout,
  camera,
  scene,
  renderer,
  geo,
  onProgress,
}) {
  const $ = (id) => document.getElementById(id);
  const audio = createAudio();
  const assets = await loadZombieAssets(renderer, onProgress);
  const weapon = createWeaponViewmodel();

  if (!camera.parent) scene.add(camera);
  camera.add(weapon.root, weapon.shellContainer);

  const zombieGroup = new T.Group();
  zombieGroup.name = "zombies-root";
  scene.add(zombieGroup);

  const fxGroup = new T.Group();
  fxGroup.name = "zombies-fx";
  scene.add(fxGroup);

  const pickupGroup = new T.Group();
  pickupGroup.name = "zombies-pickups";
  scene.add(pickupGroup);

  onProgress?.(84, "Mapping museum galleries");
  await new Promise((r) => requestAnimationFrame(r));
  const nav = buildNavGraph(geo, 0, 12, 0);
  const spawnPoints = nav.spawnAll;
  const galleryPoints = nav.spawnGalleries;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const state = {
    active: false,
    paused: false,
    gameOver: false,
    hp: PLAYER_MAX_HP,
    wave: 0,
    kills: 0,
    weaponKey: "pistol",
    ammo: { pistol: WEAPONS.pistol.mag, shotgun: WEAPONS.shotgun.mag },
    reserve: { shotgun: 18 },
    reloading: 0,
    fireCooldown: 0,
    flashTimer: 0,
    recoil: 0,
    slideKick: 0,
    pumpTimer: 0,
    pumpShellEjected: false,
    equipAnim: 0,
    swayX: 0,
    swayY: 0,
    idleTime: 0,
    lastCamYaw: 0,
    lastCamPitch: 0,
    bobPhase: 0,
    damageDir: { top: 0, right: 0, bottom: 0, left: 0 },
    hitmarkerTimer: 0,
    hitmarkerHead: false,
    toastText: "",
    toastTimer: 0,
    waveBannerTimer: 0,
    waveDelay: 0,
    toSpawn: 0,
    spawnTimer: 0,
    groanTimer: 2.5,
    heartbeatTimer: 0,
    pickupTime: 0,
    zombies: [],
    tracers: [],
    sparks: [],
    fireballs: [],
    pickups: [],
    flow: null,
    flowTimer: 0,
    lastFlowPos: new T.Vector3(1e9, 0, 1e9),
    lastPlayerPos: new T.Vector3(),
  };

  const raycaster = new T.Raycaster();
  const tmpDir = new T.Vector3();
  const tmpStart = new T.Vector3();
  const tmpEnd = new T.Vector3();

  function showToast(text, duration = 1.35) {
    state.toastText = text;
    state.toastTimer = duration;
    const el = $("zombieToast");
    if (el) {
      el.textContent = text;
      el.hidden = false;
    }
  }

  function buildZombieMesh(archetype) {
    const group = new T.Group();
    const spec = assets.sprites[archetype] ?? assets.sprites.imp;

    const baseHeight =
      archetype === "bull"
        ? 1.9 + Math.random() * 0.1
        : archetype === "orb"
          ? 1.24 + Math.random() * 0.12
          : 1.66 + Math.random() * 0.14;
    const baseWidth = baseHeight * spec.aspect;
    const baseY = archetype === "orb" ? 1.38 : baseHeight * 0.5;

    const spriteMat = new T.SpriteMaterial({
      map: spec.tex,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: true,
      color: 0xffffff,
    });
    const sprite = new T.Sprite(spriteMat);
    sprite.scale.set(baseWidth, baseHeight, 1);
    sprite.position.set(0, baseY, 0);
    sprite.raycast = () => {};
    group.add(sprite);

    const shadow = new T.Mesh(assets.geo.shadow, assets.shadowMat);
    shadow.position.y = 0.02;
    shadow.scale.setScalar(archetype === "bull" ? 1.35 : archetype === "orb" ? 1.0 : 1.05);
    shadow.raycast = () => {};
    group.add(shadow);

    let bodyHit;
    let headHit;
    if (archetype === "orb") {
      bodyHit = new T.Mesh(assets.geo.orbBodyHit, assets.hitMat);
      bodyHit.position.set(0, baseY, 0);
      headHit = new T.Mesh(assets.geo.orbEyeHit, assets.hitMat);
      headHit.position.set(0, baseY + 0.06, 0);
    } else {
      bodyHit = new T.Mesh(assets.geo.bodyHit, assets.hitMat);
      bodyHit.position.set(0, baseHeight * 0.42, 0);
      if (archetype === "bull") bodyHit.scale.set(1.35, 1.15, 1.35);
      headHit = new T.Mesh(assets.geo.headHit, assets.hitMat);
      headHit.position.set(0, baseHeight * 0.78, 0);
      if (archetype === "bull") headHit.scale.setScalar(1.22);
    }
    group.add(bodyHit, headHit);

    return {
      group,
      sprite,
      spriteMat,
      shadow,
      baseWidth,
      baseHeight,
      baseY,
      bodyHit,
      headHit,
    };
  }

  function pickSpawnPoint(pool = spawnPoints, minDist = 11, maxDist = 38) {
    const px = camera.position.x;
    const pz = camera.position.z;
    camera.getWorldDirection(tmpDir);
    const candidates = [];
    const fallback = [];

    for (const pt of pool) {
      const dx = pt[0] - px;
      const dz = pt[1] - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist || dist > maxDist) continue;
      const dot = (dx * tmpDir.x + dz * tmpDir.z) / dist;
      if (dot < 0.45) candidates.push(pt);
      else fallback.push(pt);
    }

    const chosen = candidates.length ? candidates : fallback.length ? fallback : pool;
    return chosen[Math.floor(Math.random() * chosen.length)];
  }

  function spawnZombie() {
    const pt = pickSpawnPoint();
    if (!pt) return;
    // Spiky Imps are the main mass-horde melee monster; Floating Orbs drift in packs;
    // Coral-Pink Bull Bruisers enter from Wave 2+.
    let archetype = "imp";
    const roll = Math.random();
    if (state.wave >= 2 && roll < Math.min(0.26, 0.12 + state.wave * 0.03)) {
      archetype = "bull";
    } else if (roll < 0.42) {
      archetype = "orb";
    }

    const mesh = buildZombieMesh(archetype);
    mesh.group.position.set(pt[0], pt[2], pt[1]);
    zombieGroup.add(mesh.group);

    const maxHp =
      archetype === "bull"
        ? 230 + state.wave * 35
        : archetype === "orb"
          ? 105 + state.wave * 14
          : 82 + state.wave * 12;
    const baseSpeed =
      archetype === "bull"
        ? Math.min(2.55, 1.85 + state.wave * 0.1)
        : archetype === "orb"
          ? Math.min(3.15, 2.05 + state.wave * 0.12)
          : Math.min(3.2, 1.9 + state.wave * 0.12);

    const z = {
      ...mesh,
      archetype,
      x: pt[0],
      z: pt[1],
      y: pt[2],
      yaw: 0,
      hp: maxHp,
      maxHp,
      speed: baseSpeed * (0.92 + Math.random() * 0.16),
      attackRange: archetype === "bull" ? 1.55 : archetype === "orb" ? 1.45 : 1.35,
      damage: archetype === "bull" ? 24 : archetype === "orb" ? 14 : 15,
      phase: Math.random() * Math.PI * 2,
      attackCd: 0.4,
      fireCd: 1.6 + Math.random() * 2.4,
      lunge: 0,
      flash: 0,
      dead: false,
      deathTimer: 0,
      fallDir: Math.random() < 0.5 ? 1 : -1,
      lastCheckX: pt[0],
      lastCheckZ: pt[1],
      stuckTimer: 0,
      unstickTimer: 0,
    };
    z.bodyHit.userData.zombie = z;
    z.bodyHit.userData.hitZone = "body";
    z.headHit.userData.zombie = z;
    z.headHit.userData.hitZone = "head";
    state.zombies.push(z);
  }

  function roomTitle(roomId) {
    return layout.rooms.find((r) => r.id === roomId)?.title ?? "a gallery";
  }

  function spawnPickup(kind) {
    if (state.pickups.length >= 3) return;
    const pt = pickSpawnPoint(galleryPoints.length ? galleryPoints : spawnPoints, 12, 46);
    if (!pt) return;

    const group = new T.Group();
    const body = new T.Group();
    if (kind === "medkit") {
      const box = new T.Mesh(assets.geo.medBox, assets.medWhiteMat);
      const ca = new T.Mesh(assets.geo.medCrossA, assets.medCrossMat);
      const cb = new T.Mesh(assets.geo.medCrossB, assets.medCrossMat);
      body.add(box, ca, cb);
    } else {
      const box = new T.Mesh(assets.geo.ammoBox, assets.ammoBodyMat);
      const stripe = new T.Mesh(assets.geo.ammoStripe, assets.ammoStripeMat);
      body.add(box, stripe);
    }
    body.position.y = 0.55;
    const ring = new T.Mesh(
      assets.geo.ring,
      kind === "medkit" ? assets.medRingMat : assets.ammoRingMat,
    );
    ring.position.y = 0.03;
    group.add(body, ring);
    group.traverse((o) => (o.raycast = () => {}));
    group.position.set(pt[0], pt[2], pt[1]);
    pickupGroup.add(group);

    state.pickups.push({
      kind,
      group,
      body,
      x: pt[0],
      z: pt[1],
      y: pt[2],
      roomId: pt[3],
      phase: Math.random() * Math.PI * 2,
    });

    const label = kind === "medkit" ? "Medkit" : "Shell crate";
    showToast(`${label} dropped in ${roomTitle(pt[3])}`, 3.2);
  }

  function startWave(n) {
    state.wave = n;
    state.toSpawn = 4 + n * 3;
    state.spawnTimer = 0.4;
    state.waveBannerTimer = 2.4;
    if (n > 1) {
      state.hp = Math.min(PLAYER_MAX_HP, state.hp + 15);
    }
    // Scarce, tactical gallery drops (1 pickup every other wave, or medkit if injured)
    if (n >= 2) {
      if (state.hp < 55 && !state.pickups.some((p) => p.kind === "medkit")) {
        spawnPickup("medkit");
      } else if (n % 2 === 0) {
        spawnPickup("ammo");
      } else if (n % 3 === 0) {
        spawnPickup("medkit");
      }
    }
    audio.waveStart();
    updateHud();
  }

  function clearEntities() {
    for (const z of state.zombies) {
      zombieGroup.remove(z.group);
      z.spriteMat.dispose();
    }
    state.zombies.length = 0;
    for (const tr of state.tracers) {
      fxGroup.remove(tr.line);
      tr.line.geometry.dispose();
      tr.line.material.dispose();
    }
    state.tracers.length = 0;
    for (const sp of state.sparks) fxGroup.remove(sp.mesh);
    state.sparks.length = 0;
    for (const fb of state.fireballs) fxGroup.remove(fb.group);
    state.fireballs.length = 0;
    for (const pk of state.pickups) pickupGroup.remove(pk.group);
    state.pickups.length = 0;
  }

  function spawnFireball(z, targetPos, pan) {
    if (state.fireballs.length >= 16) return;
    const isPlasma = z.archetype === "orb";
    const start = new T.Vector3(z.x, z.y + (isPlasma ? 1.32 : 1.18), z.z);
    const dir = targetPos.clone().sub(start).normalize();

    // One-time raycast on launch so flight uses zero per-frame raycasts & flies cleanly over pools
    raycaster.set(start, dir);
    raycaster.far = 36;
    const hits = raycaster.intersectObjects(scene.children, true);
    let maxDist = 36;
    for (const h of hits) {
      if (h.object.userData.zombie) continue;
      if (h.object.material?.transparent) continue;
      if (h.distance > 0.6) {
        maxDist = h.distance;
        break;
      }
    }
    // Don't fire if a wall is directly in front of the monster
    if (maxDist < 2.2) return;

    const group = new T.Group();
    const core = new T.Mesh(
      assets.geo.fireCore,
      isPlasma ? assets.fireGreenCore : assets.fireOrangeCore,
    );
    const halo = new T.Mesh(
      assets.geo.fireHalo,
      isPlasma ? assets.fireGreenHalo : assets.fireOrangeHalo,
    );
    group.add(core, halo);
    group.traverse((o) => (o.raycast = () => {}));
    group.position.copy(start);
    fxGroup.add(group);

    state.fireballs.push({
      group,
      halo,
      originX: z.x,
      originZ: z.z,
      dir,
      speed: isPlasma ? 10.2 : 9.0,
      traveled: 0,
      maxDist,
      damage: isPlasma ? 13 : 11,
      isPlasma,
      sparkTimer: 0,
    });
    z.lunge = 0.85;
    audio.fireballCast(pan);
  }

  function addTracer(endPoint) {
    weapon.flash.getWorldPosition(tmpStart);
    const geom = new T.BufferGeometry().setFromPoints([
      tmpStart.clone(),
      endPoint.clone(),
    ]);
    const mat = new T.LineBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.8,
    });
    const line = new T.Line(geom, mat);
    line.raycast = () => {};
    fxGroup.add(line);
    state.tracers.push({ line, life: 0.08 });
  }

  function spawnHitSparks(point, isHead) {
    const count = isHead ? 7 : 4;
    const mat = isHead ? assets.sparkHeadMat : assets.sparkBodyMat;
    for (let i = 0; i < count; i++) {
      if (state.sparks.length > 48) break;
      const mesh = new T.Mesh(assets.geo.spark, mat);
      mesh.position.copy(point);
      mesh.raycast = () => {};
      fxGroup.add(mesh);
      state.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 4.2,
        vy: 1.2 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 4.2,
        life: 0.28 + Math.random() * 0.14,
      });
    }
  }

  function selectWeapon(key) {
    if (!state.active || state.gameOver || state.paused) return;
    if (!WEAPONS[key] || state.weaponKey === key) return;
    state.weaponKey = key;
    state.reloading = 0;
    state.pumpTimer = 0;
    state.equipAnim = 1;
    state.fireCooldown = 0.24;
    weapon.setModel(key);
    updateHud();
  }

  function cycleWeapon() {
    selectWeapon(state.weaponKey === "pistol" ? "shotgun" : "pistol");
  }

  function reload() {
    if (!state.active || state.gameOver || state.paused) return;
    const w = WEAPONS[state.weaponKey];
    if (state.reloading > 0 || state.ammo[state.weaponKey] >= w.mag) return;
    if (!w.infiniteReserve && state.reserve[state.weaponKey] <= 0) {
      showToast("No shotgun shells — find crates in galleries");
      return;
    }
    state.reloading = w.reloadTime;
    audio.reload();
    updateHud();
  }

  function shoot(ndcX = 0, ndcY = 0) {
    if (!state.active || state.gameOver || state.paused) return;
    const w = WEAPONS[state.weaponKey];
    if (state.fireCooldown > 0 || state.reloading > 0) return;
    if (state.ammo[state.weaponKey] <= 0) {
      audio.dryFire();
      reload();
      return;
    }

    state.ammo[state.weaponKey]--;
    state.fireCooldown = w.cooldown;
    state.flashTimer = state.weaponKey === "shotgun" ? 0.07 : 0.05;
    state.recoil = w.recoil;
    weapon.flash.rotation.z = Math.random() * Math.PI * 2;
    if (state.weaponKey === "pistol") {
      state.slideKick = 1;
      weapon.ejectShell("pistol");
    } else {
      state.pumpTimer = 0.62;
      state.pumpShellEjected = false;
    }
    audio.gunshot(state.weaponKey);

    const hitboxes = [];
    for (const z of state.zombies) {
      if (!z.dead) hitboxes.push(z.headHit, z.bodyHit);
    }

    let landedAny = false;
    let landedHead = false;
    const killedThisShot = new Set();

    for (let p = 0; p < w.pellets; p++) {
      const sx = ndcX + (Math.random() - 0.5) * w.spread * 2;
      const sy = ndcY + (Math.random() - 0.5) * w.spread * 2;
      raycaster.setFromCamera({ x: sx, y: sy }, camera);
      raycaster.far = state.weaponKey === "shotgun" ? 32 : 65;

      const zHits = raycaster.intersectObjects(hitboxes, false);
      let bestHit = zHits[0] ?? null;

      // Wall occlusion check up to hit distance
      if (bestHit) {
        raycaster.far = bestHit.distance;
        const wallHits = raycaster.intersectObjects(scene.children, true);
        const blockedByWall = wallHits.some((h) => {
          if (h.object.userData.zombie) return false;
          if (h.object.material?.transparent) return false;
          if (h.distance < bestHit.distance - 0.15) return true;
          return false;
        });
        if (blockedByWall) bestHit = null;
      }

      if (bestHit) {
        const z = bestHit.object.userData.zombie;
        const isHead = bestHit.object.userData.hitZone === "head";
        const dmg = isHead ? w.headDmg : w.bodyDmg;
        z.hp -= dmg;
        z.flash = 0.12;
        landedAny = true;
        if (isHead) landedHead = true;

        camera.getWorldDirection(tmpDir);
        const push = (isHead ? w.push * 1.25 : w.push) / (z.archetype === "bull" ? 2.4 : 1);
        const nx = z.x + tmpDir.x * push;
        const nz = z.z + tmpDir.z * push;
        const nh = geo.ground(nx, nz, z.y);
        if (nh !== null && Math.abs(nh - z.y) < 0.45) {
          z.x = nx;
          z.z = nz;
          z.y = nh;
        }

        if (z.hp <= 0 && !z.dead) {
          z.dead = true;
          z.deathTimer = 0;
          state.kills++;
          killedThisShot.add(z);
        }
        spawnHitSparks(bestHit.point, isHead);
        addTracer(bestHit.point);
      } else if (p < 3) {
        raycaster.ray.at(state.weaponKey === "shotgun" ? 22 : 28, tmpEnd);
        addTracer(tmpEnd);
      }
    }

    if (landedAny) {
      state.hitmarkerTimer = 0.17;
      state.hitmarkerHead = landedHead;
      audio.hit(landedHead);
      if (landedHead && killedThisShot.size > 0) {
        showToast("Headshot", 0.85);
      }
    }

    if (state.ammo[state.weaponKey] === 0) {
      if (w.infiniteReserve || state.reserve[state.weaponKey] > 0) reload();
    }
    updateHud();
  }

  function applyDamageEdge(zombieX, zombieZ) {
    const dx = zombieX - camera.position.x;
    const dz = zombieZ - camera.position.z;
    // Transform into camera-local horizontal coordinates
    const cy = Math.cos(camera.rotation.y);
    const sy = Math.sin(camera.rotation.y);
    const localX = dx * cy - dz * sy;
    const localZ = dx * sy + dz * cy;
    // Camera looks along -Z in local space
    if (Math.abs(localX) > Math.abs(localZ)) {
      if (localX > 0) state.damageDir.right = 1;
      else state.damageDir.left = 1;
    } else {
      if (localZ > 0) state.damageDir.bottom = 1;
      else state.damageDir.top = 1;
    }
  }

  function renderRadar() {
    const canvas = $("zombieRadar");
    if (!canvas || !state.active) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = cx - 8;

    ctx.clearRect(0, 0, w, h);

    // Subtle range rings
    ctx.strokeStyle = "#bbaa92";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#d8cebd";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Forward view cone
    ctx.fillStyle = "#234b4316";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
    ctx.closePath();
    ctx.fill();

    const cosY = Math.cos(camera.rotation.y);
    const sinY = Math.sin(camera.rotation.y);
    const px = camera.position.x;
    const pz = camera.position.z;

    const project = (tx, tz) => {
      const dx = tx - px;
      const dz = tz - pz;
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;
      const dist = Math.hypot(lx, lz);
      const clamped = Math.min(dist, RADAR_RANGE);
      const scale = dist > 0.001 ? (clamped / RADAR_RANGE) * r / dist : 0;
      return [cx + lx * scale, cy + lz * scale, dist > RADAR_RANGE];
    };

    // Pickups (teal = medkit, brass = ammo)
    for (const pk of state.pickups) {
      const [rx, ry] = project(pk.x, pk.z);
      ctx.fillStyle = pk.kind === "medkit" ? "#234b43" : "#b8822a";
      ctx.fillRect(rx - 3, ry - 3, 6, 6);
    }

    // Alive zombies (clamped to radar edge if far away so stragglers are findable)
    for (const z of state.zombies) {
      if (z.dead) continue;
      const [rx, ry, far] = project(z.x, z.z);
      ctx.fillStyle =
        z.archetype === "bull"
          ? "#c94858"
          : z.archetype === "orb"
            ? "#d9362b"
            : "#8f5232";
      ctx.beginPath();
      ctx.arc(rx, ry, z.archetype === "bull" ? 4.2 : far ? 2.4 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player chevron at center facing up
    ctx.fillStyle = "#302a23";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.closePath();
    ctx.fill();
  }

  function updateHud() {
    const hud = $("zombieHud");
    if (!hud) return;
    hud.hidden = !state.active;
    if (!state.active) return;

    const w = WEAPONS[state.weaponKey];
    const alive = state.zombies.filter((z) => !z.dead).length + state.toSpawn;
    $("zHp").textContent = Math.max(0, Math.ceil(state.hp));
    $("zWave").textContent = state.wave;
    $("zLeft").textContent = alive;
    $("zKills").textContent = state.kills;
    $("zWeapon").textContent = `${state.weaponKey === "pistol" ? "1" : "2"} ${w.name}`;
    $("zAmmo").textContent =
      state.reloading > 0
        ? "Reloading"
        : w.infiniteReserve
          ? `${state.ammo[state.weaponKey]} / ${w.mag}`
          : `${state.ammo[state.weaponKey]} / ${state.reserve[state.weaponKey]}`;

    $("zHpItem").classList.toggle("low", state.hp <= 30);

    const banner = $("zombieBanner");
    if (state.waveBannerTimer > 0 && !state.gameOver) {
      banner.hidden = false;
      banner.textContent = `Wave ${state.wave}`;
    } else {
      banner.hidden = true;
    }

    const over = $("zombieOver");
    if (over) {
      over.hidden = !state.gameOver;
      if (state.gameOver) {
        let best = { wave: state.wave, kills: state.kills };
        try {
          const prev = JSON.parse(localStorage.getItem("museum-zombies-best") || "null");
          if (prev) {
            best = {
              wave: Math.max(prev.wave || 0, state.wave),
              kills: Math.max(prev.kills || 0, state.kills),
            };
          }
          localStorage.setItem("museum-zombies-best", JSON.stringify(best));
        } catch {}
        $("zOverStats").textContent =
          `Reached wave ${state.wave} with ${state.kills} eliminated. Best: wave ${best.wave}, ${best.kills} eliminated.`;
      }
    }

    const aimPrompt = $("zombieAimPrompt");
    if (aimPrompt) {
      aimPrompt.hidden = state.gameOver || !state.paused;
    }
  }

  function setPaused(paused, message) {
    state.paused = Boolean(paused);
    const aimPrompt = $("zombieAimPrompt");
    if (aimPrompt && message) aimPrompt.textContent = message;
    updateHud();
  }

  function start() {
    if (state.active) return;
    state.active = true;
    state.gameOver = false;
    state.hp = PLAYER_MAX_HP;
    state.kills = 0;
    state.weaponKey = "pistol";
    state.ammo.pistol = WEAPONS.pistol.mag;
    state.ammo.shotgun = WEAPONS.shotgun.mag;
    state.reserve.shotgun = 18;
    state.reloading = 0;
    state.fireCooldown = 0;
    state.damageDir = { top: 0, right: 0, bottom: 0, left: 0 };
    state.waveDelay = 0;
    state.flow = null;
    state.flowTimer = 0;
    state.lastFlowPos.set(1e9, 0, 1e9);
    state.lastPlayerPos.copy(camera.position);
    clearEntities();

    document.body.classList.add("zombies-active");
    weapon.setModel("pistol");
    weapon.root.visible = true;
    const btnLabel = $("zombiesButton")?.querySelector("span");
    if (btnLabel) btnLabel.textContent = "Exit DOOM";
    startWave(1);
    updateHud();
  }

  function stop() {
    if (!state.active) return;
    state.active = false;
    state.paused = false;
    state.gameOver = false;
    clearEntities();
    weapon.root.visible = false;
    weapon.flash.visible = false;
    document.body.classList.remove("zombies-active");
    if (document.pointerLockElement === renderer.domElement) {
      document.exitPointerLock();
    }
    const btnLabel = $("zombiesButton")?.querySelector("span");
    if (btnLabel) btnLabel.textContent = "DOOM mode";
    const damage = $("zombieDamage");
    if (damage) damage.style.boxShadow = "none";
    const toast = $("zombieToast");
    if (toast) toast.hidden = true;
    updateHud();
  }

  function restart() {
    state.gameOver = false;
    state.hp = PLAYER_MAX_HP;
    state.kills = 0;
    state.weaponKey = "pistol";
    state.ammo.pistol = WEAPONS.pistol.mag;
    state.ammo.shotgun = WEAPONS.shotgun.mag;
    state.reserve.shotgun = 18;
    state.reloading = 0;
    state.damageDir = { top: 0, right: 0, bottom: 0, left: 0 };
    clearEntities();
    weapon.setModel("pistol");
    startWave(1);
    updateHud();
  }

  function moveZombie(z, dx, dz) {
    // Try combined step first for smooth diagonal/doorway movement
    const hBoth = geo.ground(z.x + dx, z.z + dz, z.y);
    if (hBoth !== null && Math.abs(hBoth - z.y) < 0.45) {
      z.x += dx;
      z.z += dz;
      z.y = hBoth;
      return true;
    }
    // Fall back to axis-separated wall sliding
    let moved = false;
    const h1 = geo.ground(z.x + dx, z.z, z.y);
    if (h1 !== null && Math.abs(h1 - z.y) < 0.45) {
      z.x += dx;
      z.y = h1;
      moved = true;
    }
    const h2 = geo.ground(z.x, z.z + dz, z.y);
    if (h2 !== null && Math.abs(h2 - z.y) < 0.45) {
      z.z += dz;
      z.y = h2;
      moved = true;
    }
    return moved;
  }

  function update(dt) {
    if (!state.active) return;

    if (state.fireCooldown > 0) state.fireCooldown = Math.max(0, state.fireCooldown - dt);
    if (state.reloading > 0) {
      state.reloading -= dt;
      if (state.reloading <= 0) {
        state.reloading = 0;
        const w = WEAPONS[state.weaponKey];
        if (w.infiniteReserve) {
          state.ammo[state.weaponKey] = w.mag;
        } else {
          const need = w.mag - state.ammo[state.weaponKey];
          const take = Math.min(need, state.reserve[state.weaponKey]);
          state.ammo[state.weaponKey] += take;
          state.reserve[state.weaponKey] -= take;
        }
        updateHud();
      }
    }
    if (state.flashTimer > 0) {
      state.flashTimer -= dt;
      weapon.flash.visible = state.flashTimer > 0;
      weapon.flash.rotation.z += dt * 32;
    } else {
      weapon.flash.visible = false;
    }

    // Mechanical weapon animations: recoil, slide blowback, shotgun pump, reload, equip & sway
    state.recoil *= Math.exp(-15 * dt);
    state.slideKick *= Math.exp(-26 * dt);
    if (state.equipAnim > 0) state.equipAnim = Math.max(0, state.equipAnim - dt * 4.2);
    state.idleTime += dt;

    // Camera-look inertia sway
    let dYaw = camera.rotation.y - state.lastCamYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const dPitch = camera.rotation.x - state.lastCamPitch;
    state.lastCamYaw = camera.rotation.y;
    state.lastCamPitch = camera.rotation.x;
    if (!reducedMotion.matches) {
      state.swayX = T.MathUtils.clamp(state.swayX + dYaw * 0.28, -0.032, 0.032);
      state.swayY = T.MathUtils.clamp(state.swayY - dPitch * 0.22, -0.026, 0.026);
      state.swayX *= Math.exp(-10 * dt);
      state.swayY *= Math.exp(-10 * dt);
    } else {
      state.swayX = 0;
      state.swayY = 0;
    }

    // Walk figure-8 bob + subtle breathing
    const moved = camera.position.distanceTo(state.lastPlayerPos);
    state.lastPlayerPos.copy(camera.position);
    if (!reducedMotion.matches && moved > 0.002) {
      state.bobPhase += moved * 2.5;
    }
    const bobX = reducedMotion.matches
      ? 0
      : Math.cos(state.bobPhase) * 0.009 + Math.sin(state.idleTime * 1.4) * 0.0018;
    const bobY = reducedMotion.matches
      ? 0
      : Math.abs(Math.sin(state.bobPhase)) * 0.011 + Math.cos(state.idleTime * 2.1) * 0.0022;

    const wDef = WEAPONS[state.weaponKey];
    let reloadDip = 0;
    let reloadRoll = 0;
    let reloadSlide = 0;
    let reloadPump = 0;
    let magDrop = 0;

    if (state.reloading > 0) {
      const p = 1 - state.reloading / wDef.reloadTime; // 0 -> 1
      if (state.weaponKey === "pistol") {
        reloadDip = Math.sin(p * Math.PI) * 0.095;
        reloadRoll = Math.sin(p * Math.PI) * 0.52;
        // Magazine drops out (0.15..0.45), snaps back in (0.45..0.72), slide racks (0.76..0.95)
        if (p > 0.14 && p < 0.72) {
          magDrop = Math.sin(((p - 0.14) / 0.58) * Math.PI) * 0.16;
        }
        if (p > 0.76 && p < 0.96) {
          reloadSlide = Math.sin(((p - 0.76) / 0.2) * Math.PI) * 0.068;
        }
      } else {
        // Shotgun tilts sideways to feed shells, pulses, then racks pump at end
        reloadDip = Math.sin(p * Math.PI) * 0.065;
        reloadRoll = Math.sin(p * Math.PI) * 0.65;
        if (p > 0.18 && p < 0.75) {
          reloadDip += Math.abs(Math.sin((p - 0.18) * 18)) * 0.018;
        }
        if (p > 0.76 && p < 0.96) {
          reloadPump = Math.sin(((p - 0.76) / 0.2) * Math.PI) * 0.11;
        }
      }
    }

    // Shotgun post-fire pump action (synced to audio clicks at ~0.34s & 0.46s)
    let pumpOffset = reloadPump;
    let pumpRoll = 0;
    if (state.pumpTimer > 0) {
      state.pumpTimer = Math.max(0, state.pumpTimer - dt);
      const elapsed = 0.62 - state.pumpTimer;
      if (elapsed > 0.24 && elapsed < 0.54) {
        const pt = (elapsed - 0.24) / 0.3;
        pumpOffset = Math.max(pumpOffset, Math.sin(pt * Math.PI) * 0.115);
        pumpRoll = Math.sin(pt * Math.PI) * 0.22;
        if (!state.pumpShellEjected && pt > 0.42) {
          state.pumpShellEjected = true;
          weapon.ejectShell("shotgun");
        }
      }
    }

    const equipDrop = state.equipAnim * state.equipAnim * 0.24;
    weapon.pSlideGroup.position.z = state.slideKick * 0.065 + reloadSlide;
    weapon.pMag.position.y = -0.09 - magDrop;
    weapon.sPumpGroup.position.z = pumpOffset;

    weapon.root.position.set(
      0.24 + bobX + state.swayX,
      -0.22 - bobY + state.swayY - reloadDip - equipDrop,
      -0.43 + state.recoil * 0.06,
    );
    weapon.root.rotation.set(
      state.recoil * 0.24 - reloadDip * 1.4 - equipDrop * 1.8,
      state.swayX * 1.5,
      reloadRoll + pumpRoll + state.recoil * 0.06,
    );
    weapon.updateShells(dt);

    // Crosshair hitmarker
    const cross = $("zombieCrosshair");
    if (cross) {
      cross.classList.toggle("shotgun", state.weaponKey === "shotgun");
      if (state.hitmarkerTimer > 0) {
        state.hitmarkerTimer -= dt;
        cross.classList.add("hit");
        cross.classList.toggle("head", state.hitmarkerHead);
      } else {
        cross.classList.remove("hit", "head");
      }
    }

    // Directional damage edge glow
    const damageEl = $("zombieDamage");
    if (damageEl) {
      const shadows = [];
      for (const side of ["top", "right", "bottom", "left"]) {
        if (state.damageDir[side] > 0) {
          state.damageDir[side] = Math.max(0, state.damageDir[side] - dt * 2.1);
        }
        const v = state.damageDir[side];
        if (v > 0.01) {
          const alpha = Math.min(0.7, v * 0.7).toFixed(2);
          if (side === "top") shadows.push(`inset 0 46px 65px -24px rgba(178,38,27,${alpha})`);
          if (side === "bottom") shadows.push(`inset 0 -46px 65px -24px rgba(178,38,27,${alpha})`);
          if (side === "left") shadows.push(`inset 46px 0 65px -24px rgba(178,38,27,${alpha})`);
          if (side === "right") shadows.push(`inset -46px 0 65px -24px rgba(178,38,27,${alpha})`);
        }
      }
      damageEl.style.boxShadow = shadows.length ? shadows.join(", ") : "none";
    }

    // Toast fade
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) {
        const el = $("zombieToast");
        if (el) el.hidden = true;
      }
    }

    // Update tracers
    for (let i = state.tracers.length - 1; i >= 0; i--) {
      const tr = state.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        fxGroup.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        state.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = tr.life / 0.08;
      }
    }

    // Update hit sparks
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        fxGroup.remove(sp.mesh);
        state.sparks.splice(i, 1);
      } else {
        sp.vy -= 11 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mesh.scale.setScalar(Math.max(0.1, sp.life / 0.35));
      }
    }

    if (state.waveBannerTimer > 0) {
      state.waveBannerTimer -= dt;
      if (state.waveBannerTimer <= 0) updateHud();
    }

    renderRadar();
    if (state.gameOver || state.paused) return;

    const px = camera.position.x;
    const pz = camera.position.z;
    const py = camera.position.y - PLAYER_EYE;

    // Animate & collect gallery pickups
    state.pickupTime += dt;
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      if (!reducedMotion.matches) {
        pk.body.rotation.y += dt * 1.4;
        pk.body.position.y = 0.52 + Math.sin(state.pickupTime * 2.8 + pk.phase) * 0.08;
      }
      if (Math.hypot(px - pk.x, pz - pk.z) < 1.45 && Math.abs(py - pk.y) < 1.2) {
        if (pk.kind === "medkit") {
          if (state.hp >= PLAYER_MAX_HP) continue;
          state.hp = Math.min(PLAYER_MAX_HP, state.hp + 35);
          showToast("+35 Health");
        } else {
          state.reserve.shotgun += 12;
          showToast("+12 Shotgun shells");
        }
        audio.pickup();
        pickupGroup.remove(pk.group);
        state.pickups.splice(i, 1);
        updateHud();
      }
    }

    // Refresh full-museum BFS over precomputed nav graph (<0.3ms) every ~0.35s or >0.6m move
    state.flowTimer -= dt;
    if (
      state.flowTimer <= 0 ||
      Math.hypot(px - state.lastFlowPos.x, pz - state.lastFlowPos.z) > 0.6
    ) {
      nav.updateFlow(px, pz, py);
      state.flowTimer = 0.35;
      state.lastFlowPos.set(px, py, pz);
    }

    // Spawn pending zombies
    const aliveCount = state.zombies.filter((z) => !z.dead).length;
    if (state.toSpawn > 0 && aliveCount < MAX_ACTIVE) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnZombie();
        state.toSpawn--;
        state.spawnTimer = Math.max(0.45, 1.35 - state.wave * 0.08);
        updateHud();
      }
    } else if (state.toSpawn === 0 && aliveCount === 0) {
      state.waveDelay += dt;
      if (state.waveDelay >= 2.6) {
        state.waveDelay = 0;
        startWave(state.wave + 1);
      }
    }

    // Update monster fireballs
    for (let i = state.fireballs.length - 1; i >= 0; i--) {
      const fb = state.fireballs[i];
      const stepDist = fb.speed * dt;
      fb.group.position.addScaledVector(fb.dir, stepDist);
      fb.traveled += stepDist;
      const pulse = 1 + Math.sin(fb.traveled * 6) * 0.14;
      fb.halo.scale.setScalar(pulse);

      // Subtle trailing embers
      fb.sparkTimer -= dt;
      if (fb.sparkTimer <= 0 && state.sparks.length < 44) {
        fb.sparkTimer = 0.055;
        const mesh = new T.Mesh(
          assets.geo.spark,
          fb.isPlasma ? assets.fireGreenCore : assets.sparkHeadMat,
        );
        mesh.position.copy(fb.group.position);
        mesh.raycast = () => {};
        fxGroup.add(mesh);
        state.sparks.push({
          mesh,
          vx: (Math.random() - 0.5) * 0.9,
          vy: (Math.random() - 0.5) * 0.9,
          vz: (Math.random() - 0.5) * 0.9,
          life: 0.22,
        });
      }

      // Check player hit (dodgeable radius)
      const hitPlayer = fb.group.position.distanceTo(camera.position) < 0.72;
      if (hitPlayer) {
        fxGroup.remove(fb.group);
        state.fireballs.splice(i, 1);
        state.hp = Math.max(0, state.hp - fb.damage);
        applyDamageEdge(fb.originX, fb.originZ);
        audio.fireballHit();
        audio.playerHurt();
        if (state.hp <= 0) {
          state.gameOver = true;
          if (document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock();
          }
        }
        updateHud();
        continue;
      }

      // Burst on wall impact
      if (fb.traveled >= fb.maxDist) {
        spawnHitSparks(fb.group.position, !fb.isPlasma);
        audio.fireballHit();
        fxGroup.remove(fb.group);
        state.fireballs.splice(i, 1);
      }
    }

    // Periodic stereo-panned zombie groan & low-HP heartbeat
    const panFor = (zx, zz) => {
      const dx = zx - px;
      const dz = zz - pz;
      const dist = Math.hypot(dx, dz) || 1;
      const cy = Math.cos(camera.rotation.y);
      const sy = Math.sin(camera.rotation.y);
      const localX = (dx * cy - dz * sy) / dist;
      return Math.max(-0.95, Math.min(0.95, localX));
    };

    let nearestDist = Infinity;
    let nearestZombie = null;
    for (let i = state.zombies.length - 1; i >= 0; i--) {
      const z = state.zombies[i];

      if (z.dead) {
        z.deathTimer += dt;
        const fall = Math.min(1, z.deathTimer / 0.36);
        const hScale = Math.max(0.18, 1 - fall * 0.82);
        const wScale = 1 + fall * 0.24;
        z.sprite.scale.set(z.baseWidth * wScale, z.baseHeight * hScale, 1);
        z.sprite.position.y =
          z.baseHeight * hScale * 0.5 +
          (1 - fall) * (z.archetype === "orb" ? 0.7 : 0);
        z.spriteMat.rotation = fall * 0.25 * z.fallDir;
        z.spriteMat.color.setHex(0xb87670);
        if (z.deathTimer > 0.65) {
          z.spriteMat.opacity = Math.max(0, 1 - (z.deathTimer - 0.65) / 0.6);
        }
        if (z.deathTimer > 1.3) {
          zombieGroup.remove(z.group);
          z.spriteMat.dispose();
          state.zombies.splice(i, 1);
        }
        continue;
      }

      if (z.flash > 0) {
        z.flash -= dt;
        z.spriteMat.color.setHex(z.flash > 0 ? 0xff9a8a : 0xffffff);
      } else {
        z.spriteMat.color.setHex(0xffffff);
      }

      const dxPlayer = px - z.x;
      const dzPlayer = pz - z.z;
      const distPlayer = Math.hypot(dxPlayer, dzPlayer);
      if (distPlayer < nearestDist) {
        nearestDist = distPlayer;
        nearestZombie = z;
      }

      let tx = px;
      let tz = pz;
      const directClear =
        z.unstickTimer <= 0 &&
        distPlayer < 8 &&
        Math.abs(py - z.y) < 0.65 &&
        geo.line([z.x, z.z, z.y], [px, pz, py]);
      if (!directClear) {
        const next = nav.nextTarget(z.x, z.z, z.y);
        if (next) {
          tx = next.x;
          tz = next.z;
        }
      }

      let vx = tx - z.x;
      let vz = tz - z.z;
      const vLen = Math.hypot(vx, vz) || 1;
      vx /= vLen;
      vz /= vLen;

      // Soft separation (reduced while unsticking so crowds file cleanly through doorways)
      const sepScale = z.unstickTimer > 0 ? 0.25 : 1.0;
      for (let j = 0; j < state.zombies.length; j++) {
        if (i === j) continue;
        const other = state.zombies[j];
        if (other.dead) continue;
        const ox = z.x - other.x;
        const oz = z.z - other.z;
        const od = Math.hypot(ox, oz);
        const minSep = z.archetype === "bull" || other.archetype === "bull" ? 1.1 : 0.85;
        if (od > 0.001 && od < minSep) {
          const rep = (minSep - od) * 1.45 * sepScale;
          vx += (ox / od) * rep;
          vz += (oz / od) * rep;
        }
      }

      const norm = Math.hypot(vx, vz) || 1;
      vx /= norm;
      vz /= norm;

      if (z.unstickTimer > 0) z.unstickTimer -= dt;
      if (distPlayer > 0.95) {
        const stepDist = z.speed * dt;
        const movedOk = moveZombie(z, vx * stepDist, vz * stepDist);
        // Track actual progress; if snagged on a corner, steer directly onto the nearest nav node center
        z.stuckTimer += dt;
        if (z.stuckTimer >= 0.55) {
          const prog = Math.hypot(z.x - z.lastCheckX, z.z - z.lastCheckZ);
          z.lastCheckX = z.x;
          z.lastCheckZ = z.z;
          z.stuckTimer = 0;
          if (prog < 0.22 || !movedOk) {
            z.unstickTimer = 1.0;
            const snapNode = nav.nextTarget(z.x, z.z, z.y);
            if (snapNode) {
              const sx = snapNode.x - z.x;
              const sz = snapNode.z - z.z;
              const sd = Math.hypot(sx, sz) || 1;
              const nudge = Math.min(0.45, sd);
              moveZombie(z, (sx / sd) * nudge, (sz / sd) * nudge);
            }
          }
        }
      }

      const targetYaw = Math.atan2(
        distPlayer < 4 ? dxPlayer : vx,
        distPlayer < 4 ? dzPlayer : vz,
      );
      let diff = targetYaw - z.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      z.yaw += diff * Math.min(1, dt * 8);

      z.group.position.set(z.x, z.y, z.z);
      z.group.rotation.y = z.yaw;

      z.phase += dt * z.speed * 3.6;
      const swing = Math.sin(z.phase);
      if (z.lunge > 0) z.lunge = Math.max(0, z.lunge - dt * 3.2);
      const lungeAmt = Math.sin(z.lunge * Math.PI);
      const pop = 1 + lungeAmt * 0.2;

      if (z.archetype === "orb") {
        z.sprite.position.y = z.baseY + Math.sin(z.phase * 0.55) * 0.15;
        z.sprite.scale.set(z.baseWidth * pop, z.baseHeight * pop, 1);
        z.spriteMat.rotation = swing * 0.06;
      } else {
        const hop = Math.abs(swing) * 0.085;
        const stretchY = 1 + hop * 0.45;
        const squashX = 1 - hop * 0.25;
        z.sprite.position.y = z.baseY + hop;
        z.sprite.scale.set(
          z.baseWidth * squashX * pop,
          z.baseHeight * stretchY * pop,
          1,
        );
        z.spriteMat.rotation = swing * 0.055;
      }

      // Ranged fireballs from Orbs (emerald plasma) & Imps (orange fireballs)
      if (z.archetype === "orb" || z.archetype === "imp") {
        z.fireCd -= dt;
        const minR = z.archetype === "orb" ? 4.5 : 5.5;
        const maxR = z.archetype === "orb" ? 24 : 18;
        if (z.fireCd <= 0 && distPlayer >= minR && distPlayer <= maxR) {
          const target = camera.position.clone();
          target.y -= 0.18;
          spawnFireball(z, target, panFor(z.x, z.z));
          z.fireCd =
            z.archetype === "orb"
              ? 2.8 + Math.random() * 1.5
              : 3.8 + Math.random() * 1.8;
        }
      }

      if (z.attackCd > 0) z.attackCd -= dt;
      if (distPlayer < z.attackRange && Math.abs(py - z.y) < 1.1 && z.attackCd <= 0) {
        z.attackCd = ATTACK_COOLDOWN;
        z.lunge = 1;
        audio.lungeSnarl(panFor(z.x, z.z));
        state.hp = Math.max(0, state.hp - z.damage);
        applyDamageEdge(z.x, z.z);
        audio.playerHurt();
        if (state.hp <= 0) {
          state.gameOver = true;
          if (document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock();
          }
        }
        updateHud();
      }
    }

    state.groanTimer -= dt;
    if (state.groanTimer <= 0 && nearestZombie && nearestDist < 22) {
      audio.groan(
        nearestDist,
        panFor(nearestZombie.x, nearestZombie.z),
        nearestZombie.archetype === "bull",
      );
      state.groanTimer = 2.6 + Math.random() * 2.5;
    }

    if (state.hp <= 35 && state.hp > 0) {
      state.heartbeatTimer -= dt;
      if (state.heartbeatTimer <= 0) {
        audio.heartbeat();
        state.heartbeatTimer = state.hp <= 20 ? 0.68 : 0.95;
      }
    }
  }

  return {
    get active() {
      return state.active;
    },
    get paused() {
      return state.paused;
    },
    get gameOver() {
      return state.gameOver;
    },
    start,
    stop,
    toggle() {
      if (state.active) stop();
      else start();
    },
    setPaused,
    selectWeapon,
    cycleWeapon,
    restart,
    shoot,
    reload,
    update,
    updateHud,
  };
}
