// Pikselkjøkken: to kokker bak benken. Tegnes på et lite canvas og skaleres opp med skarpe piksler.
(() => {
  const cv = document.getElementById("kjokken");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const H = 66;
  let W = 200, cx = 100, tick = 0;

  const C = {
    k: "#1a1620", wall: "#2a2035", wallDot: "#342842", tile: "#3b2e4a", grout: "#30253d",
    wood: "#b07a45", woodHi: "#dba468", woodLo: "#7a4f2a", cab: "#5a3f2c", cabLine: "#3f2b1e",
    floor: "#6b4a32", floorLine: "#523826", butter: "#f2b53a", tomato: "#d9502b", basil: "#2f7d4f",
    steel: "#a4aab4", steelLo: "#6f7580", steelHi: "#d7dbe1", stove: "#24222b",
    sky: "#1d2b4d", moon: "#fff1bf", star: "#ffe39a", glass: "#8fc9c0", paper: "#f4f0e6", white: "#f7f4ee",
  };

  // Kokk forfra, uten bein (står bak benken). k = kontur, w = jakke, W = skygge, s/S = hud, h = hår, e = øyne, m = munn, r = halstørkle
  const KOKK = [
    "....kkkkkk....",
    "...kwwwwwwk...",
    "..kwwwwwwwwk..",
    "..kwwwwwwwwk..",
    "...kwwwwwwk...",
    "...kWWWWWWk...",
    "...khhhhhhk...",
    "...kssssssk...",
    "...ksessesk...",
    "...kssssssk...",
    "...ksSmmSsk...",
    "....kssssk....",
    "..kkkrrrrkkk..",
    ".kwwwwrrwwwwk.",
    ".kwwwwwwwwwwk.",
    ".kwwwkwwkwwwk.",
    ".kwwwwwwwwwwk.",
    ".kwwwkwwkwwwk.",
    ".kwwwwwwwwwwk.",
    ".kWwwwwwwwwWk.",
  ];
  const PAL_A = { k: C.k, w: C.white, W: "#d6cfc4", s: "#f0c29a", S: "#dba27a", h: "#5a3a28", e: C.k, m: "#a8432f", r: C.tomato };
  const PAL_B = { k: C.k, w: C.white, W: "#d6cfc4", s: "#a06a47", S: "#875737", h: "#1a1620", e: C.k, m: "#5e2a1f", r: C.basil };
  const HJERTE = [".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."];
  const NOTE = ["...kk", "...kk", "...k.", "...k.", ".kkk.", "kkkk.", ".kk.."];

  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const sprite = (map, x, y, pal) => map.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== "." && pal[ch]) px(x + i, y + j, 1, 1, pal[ch]); }));

  // Fast «tilfeldighet» så scenen ser lik ut hver gang
  const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function vegg() {
    px(0, 0, W, 22, C.wall);
    for (let y = 2; y < 22; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < W; x += 4) px(x, y, 1, 1, C.wallDot);
    px(0, 22, W, 16, C.grout);
    for (let r = 0; r < 4; r++) {
      const y = 22 + r * 4, off = r % 2 ? 3 : 0;
      for (let x = -off; x < W; x += 6) px(x + 1, y + 1, 5, 3, C.tile);
    }
  }

  function vindu(x, y) {
    px(x - 1, y - 1, 28, 20, C.k);
    px(x, y, 26, 18, C.woodLo);
    px(x + 2, y + 2, 22, 14, C.sky);
    px(x + 18, y + 4, 3, 3, C.moon); px(x + 17, y + 5, 1, 1, C.moon); px(x + 19, y + 3, 1, 1, C.moon);
    [[5, 4], [9, 9], [13, 5], [6, 12], [21, 12], [15, 13]].forEach(([sx, sy], i) => {
      if ((tick + i * 7) % 23 > 3) px(x + sx, y + sy, 1, 1, C.star);
    });
    px(x + 12, y + 2, 2, 14, C.woodLo); px(x + 2, y + 8, 22, 1, C.woodLo);
    px(x - 2, y + 18, 30, 2, C.wood); px(x - 2, y + 18, 30, 1, C.woodHi);
  }

  function hylle(x, y) {
    px(x, y + 8, 30, 2, C.wood); px(x, y + 8, 30, 1, C.woodHi); px(x + 3, y + 10, 1, 3, C.woodLo); px(x + 26, y + 10, 1, 3, C.woodLo);
    const glass = (gx, h, lokk, innhold) => {
      px(gx - 1, y + 8 - h - 1, 7, h + 1, C.k);
      px(gx, y + 8 - h, 5, h, C.glass); px(gx, y + 8 - h + Math.floor(h / 2), 5, Math.ceil(h / 2), innhold);
      px(gx, y + 8 - h - 1, 5, 1, lokk); px(gx + 1, y + 8 - h + 1, 1, 2, "#d9f0ec");
    };
    glass(x + 2, 6, C.tomato, "#e9d9b0");
    glass(x + 9, 4, C.butter, "#c8743a");
    // Plante
    px(x + 18, y + 4, 6, 4, C.tomato); px(x + 18, y + 4, 6, 1, "#a83c1f");
    [[19, 1], [21, 0], [23, 2], [20, 2], [22, 1], [17, 2], [24, 3]].forEach(([lx, ly]) => px(x + lx, y + ly, 1, 2, C.basil));
  }

  const disk = (mx, my, r, c) => {
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      px(mx - hw, my + dy, hw * 2 + 1, 1, c);
    }
  };
  function panner(x, y) {
    px(x, y, 34, 1, C.steelLo); px(x, y - 1, 1, 2, C.steelLo); px(x + 33, y - 1, 1, 2, C.steelLo);
    [[5, 4], [16, 5], [28, 3]].forEach(([dx, r]) => {
      const mx = x + dx, my = y + 4 + r;
      px(mx, y + 1, 1, 3, C.k);
      disk(mx, my, r + 1, C.k); disk(mx, my, r, C.steelLo); disk(mx - 1, my - 1, r - 2, C.steel);
      px(mx - 1, my - r + 1, 1, 1, C.steelHi);
    });
  }

  function kokk(x, y, pal) { sprite(KOKK, x, y, pal); }

  // Arm som rører i gryta: hylse fra skulder til hånd, så sleiv ned i gryta
  function roreArm(x0, y0, x1, y1) {
    const n = Math.max(1, x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + i, y = Math.round(y0 + (y1 - y0) * (i / n));
      px(x, y - 1, 1, 4, C.k); px(x, y, 1, 2, i < n - 1 ? C.white : PAL_A.s);
    }
    px(x1, y1 - 1, 2, 4, C.k); px(x1, y1, 2, 2, PAL_A.s);
    px(x1 + 1, y1 + 2, 1, 7, "#8a5a30");                       // sleivskaft
  }

  function hakkeArm(x, y, oppe) {
    const hand = oppe ? y + 3 : y + 6;
    px(x, y, 3, hand - y + 1, C.k); px(x + 1, y + 1, 1, hand - y - 1, C.white);
    px(x - 1, hand, 3, 3, C.k); px(x, hand + 1, 2, 1, PAL_B.s);
    // Kniv: blad peker mot venstre
    px(x - 6, hand + 1, 5, 1, C.steelHi); px(x - 6, hand + 2, 5, 1, C.steelLo); px(x - 1, hand + 1, 1, 2, "#3a2a20");
  }

  function gryte(x, y) {
    px(x - 1, y - 1, 20, 12, C.k);
    px(x, y, 18, 10, C.steel); px(x, y, 18, 1, C.steelHi); px(x + 14, y + 1, 4, 9, C.steelLo); px(x + 2, y + 2, 1, 6, C.steelHi);
    px(x - 3, y + 2, 3, 2, C.k); px(x + 18, y + 2, 3, 2, C.k);
    px(x + 1, y, 16, 1, "#e07a3a");                                   // gryterett i kanten
  }

  function flammer(x, y) {
    for (let i = 0; i < 14; i += 2) {
      const h = 1 + Math.floor(rnd(tick * 3 + i) * 3);
      px(x + i, y + 2 - h, 1, h, h > 2 ? C.butter : C.tomato);
      px(x + i + 1, y + 1, 1, 1, "#ffd78a");
    }
  }

  let damp = [];
  function dampTick(x, y) {
    if (tick % 2 === 0) damp.push({ x: x + Math.floor(rnd(tick) * 12), y, liv: 0 });
    damp = damp.filter(d => d.y > 2 && d.liv < 16);
    damp.forEach(d => {
      d.y -= 1; d.liv++;
      const dx = Math.round(Math.sin((d.liv + d.x) / 2.5));
      ctx.globalAlpha = Math.max(0, 0.6 - d.liv * 0.035);
      px(d.x + dx, d.y, d.liv > 6 ? 2 : 1, 1, "#e8f0f4");
      ctx.globalAlpha = 1;
    });
  }

  function benk() {
    px(0, 38, W, 1, C.woodHi); px(0, 39, W, 2, C.wood); px(0, 41, W, 1, C.woodLo);
    px(0, 42, W, 14, C.cab);
    for (let x = (cx % 22) - 22; x < W; x += 22) {
      px(x, 42, 1, 14, C.cabLine); px(x + 2, 44, 18, 1, C.cabLine); px(x + 2, 53, 18, 1, C.cabLine);
      px(x + 2, 44, 1, 10, C.cabLine); px(x + 19, 44, 1, 10, C.cabLine); px(x + 17, 48, 1, 2, C.butter);
    }
  }

  function gulv() {
    px(0, 56, W, H - 56, C.floor);
    for (let r = 0; r < 4; r++) {
      const y = 56 + r * 3; px(0, y, W, 1, C.floorLine);
      for (let x = (r * 13) % 26; x < W; x += 26) px(x, y, 1, 3, C.floorLine);
    }
    // «Bitt» kant ned mot den lyse delen
    for (let x = 0; x < W; x += 2) {
      const h = [0, 1, 0, 2, 1, 0, 0, 1, 2, 0][Math.floor(rnd(Math.floor(x / 2)) * 10)];
      if (h) px(x, H - h, 2, h, C.paper);
    }
    px(0, H - 1, W, 1, C.paper);
  }

  function boble(x, y, innhold, pal) {
    px(x, y, 11, 9, C.k); px(x + 1, y + 1, 9, 7, C.paper);
    px(x + 3, y + 9, 2, 1, C.k); px(x + 3, y + 10, 1, 1, C.k);
    sprite(innhold, x + 2, y + 1, pal);
  }

  function tegn() {
    ctx.clearRect(0, 0, W, H);
    vegg();
    vindu(cx - 86, 3);
    panner(cx - 58, 3);
    hylle(cx + 42, 6);

    // Kokk B hakker grønnsaker
    const bx = cx - 40;
    kokk(bx, 18, PAL_B);
    // Kokk A rører i gryta
    const ax = cx - 6;
    kokk(ax, 18, PAL_A);
    const ror = Math.floor(tick / 3) % 4;
    const potX = cx + 16;
    roreArm(ax + 12, 31, potX + [3, 6, 9, 6][ror], 26 + [0, 1, 0, 1][ror]);
    px(ax, 31, 2, 7, C.k); px(ax + 1, 32, 1, 5, C.white);            // venstre arm ned
    gryte(potX, 27);
    dampTick(potX + 3, 25);

    benk();
    // Komfyr på benken
    px(potX - 4, 37, 26, 2, C.stove); px(potX - 4, 37, 26, 1, "#3a3744");
    flammer(potX + 2, 35);
    // Skjærebrett, gulrøtter og hender på brettet
    px(bx - 6, 36, 20, 3, C.k); px(bx - 5, 36, 18, 2, "#d8a46a"); px(bx - 5, 37, 18, 1, "#b9844b");
    const biter = 1 + (Math.floor(tick / 4) % 6);
    for (let i = 0; i < biter; i++) px(bx - 4 + i * 2, 35, 1, 1, "#f08a2c");
    px(bx + 3, 35, 6, 1, "#f08a2c"); px(bx + 9, 34, 2, 1, C.basil);   // resten av gulroten
    px(bx + 1, 31, 2, 5, C.k); px(bx + 2, 32, 1, 3, C.white);         // venstre arm
    hakkeArm(bx + 11, 30, Math.floor(tick / 2) % 2 === 0);

    // Snakkebobler innimellom
    const t = tick % 72;
    if (t < 12) boble(ax + 1, 5, HJERTE, { r: C.tomato });
    else if (t >= 36 && t < 46) boble(bx + 2, 5, NOTE, { k: C.k });

    gulv();
  }

  function storrelse() {
    const bredde = cv.parentElement.clientWidth || 360;
    const skala = Math.min(4, Math.max(2, Math.floor(bredde / 150)));
    W = Math.ceil(bredde / skala); cx = Math.floor(W / 2);
    cv.width = W; cv.height = H;
    cv.style.width = W * skala + "px"; cv.style.height = H * skala + "px";
    tegn();
  }

  const rolig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  storrelse();
  addEventListener("resize", storrelse);
  if (!rolig) setInterval(() => { if (!document.hidden) { tick++; tegn(); } }, 160);
})();
