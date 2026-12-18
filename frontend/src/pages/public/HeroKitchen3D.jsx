import { useEffect, useRef } from "react";
import * as THREE from "three";

/*
 * Home hero background: three small clay-style chefs cooking on a counter
 * while they watch a BeChef lesson on a laptop.
 *
 * Props
 *  - stageRef: ref holding the story position, 0 → 5 (fractions blend between shots);
 *              the home page fills it from the page scroll
 *  - playing: false freezes all motion (the hero's pause button)
 *
 * Decorative only: the hero marks its background aria-hidden.
 */

const LESSON_STEPS = ["Welcome to the kitchen", "Chop the onions", "Cook the lamb", "Build the mansaf", "Serve it"];
const STAGE_COUNT = 6;

export default function HeroKitchen3D({ stageRef, playing = true }) {
  const canvasRef = useRef(null);
  const playingRef = useRef(playing);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas.parentElement;
    const hero = canvas.closest(".home-hero") ?? host;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const T = THREE;

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return undefined; // no WebGL: the hero's dark background stays
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 0.1, 100);
    const disposables = [];
    const keep = (o) => {
      disposables.push(o);
      return o;
    };

    /* ---------- lights: warm evening kitchen ---------- */
    const hemi = new T.HemisphereLight(0xffe7cf, 0x6b4a2f, 0.55);
    scene.add(hemi);
    const key = new T.DirectionalLight(0xffe2c2, 0.95);
    key.position.set(-4, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0005;
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 30 });
    scene.add(key);
    const rim = new T.DirectionalLight(0xffc48a, 0.45);
    rim.position.set(6, 4, -5);
    scene.add(rim);
    const lamp = new T.PointLight(0xff8a3d, 1.6, 10, 2);
    lamp.position.set(0.9, 2.6, 1.4);
    scene.add(lamp);

    /* ---------- materials ---------- */
    const clay = (c, r = 0.85) =>
      keep(new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: r, metalness: 0 }));
    const shiny = (c, r, m) =>
      keep(new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: r, metalness: m }));
    const M = {
      white: clay(0xfbf7f1), skin1: clay(0xf1b48a), skin2: clay(0xe2a072), skin3: clay(0xc98d63),
      dark: clay(0x2b2420), orange: clay(0xea580c), pants: clay(0x3b3f4a), pink: clay(0xf08f80),
      wood: clay(0xb47a48, 0.9), woodDark: clay(0x8a5a2e, 0.9), board: clay(0xe0b07c, 0.9),
      silver: shiny(0xd6dbe1, 0.35, 0.6), lap: shiny(0xc9ced6, 0.45, 0.35), lapDark: clay(0x1f2430, 0.6),
      red: clay(0xe2443a, 0.6), green: clay(0x4f9d46), onion: clay(0xf5e6c8, 0.7), rice: clay(0xf0cb62, 0.9),
      lamb: clay(0x8a4a24, 0.8), pot: shiny(0x4a4f5a, 0.4, 0.5), gold: shiny(0xf4b63f, 0.35, 0.4),
      glaze: clay(0xfdf6e3, 0.5), shrak: clay(0xe7c38c), soup: clay(0xe8b04a), pad: clay(0xb8bec8, 0.5),
    };
    const steamMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0 }));

    const mesh = (g, m, shadow = true) => {
      keep(g);
      const o = new T.Mesh(g, m);
      o.castShadow = shadow;
      o.receiveShadow = true;
      return o;
    };
    const sph = (r, m, s = 24) => mesh(new T.SphereGeometry(r, s, Math.round(s * 0.75)), m);
    const cyl = (rt, rb, h, m, s = 28) => mesh(new T.CylinderGeometry(rt, rb, h, s), m);
    const box = (x, y, z, m) => mesh(new T.BoxGeometry(x, y, z), m);
    const at = (o, x, y, z) => {
      o.position.set(x, y, z);
      return o;
    };

    /* ---------- counter ---------- */
    const counter = at(box(16, 0.6, 7, M.wood), 0, -0.3, 0.6);
    counter.castShadow = false;
    scene.add(counter);
    for (let i = -7; i <= 7; i += 1.6) {
      const s = at(box(0.025, 0.02, 7, M.woodDark), i, 0.002, 0.6);
      s.castShadow = false;
      s.scale.y = 0.2;
      scene.add(s);
    }

    /* ---------- back wall: shelf with jars, a plant, a hanging lamp ---------- */
    const wallMat = clay(0x4a3324, 0.95);
    const wall = at(mesh(new T.PlaneGeometry(40, 16), wallMat, false), 0, 6, -3.2);
    scene.add(wall);
    const tileMat = clay(0x5a3f2c, 0.9);
    for (let row = 0; row < 3; row++) {
      for (let col = -9; col <= 9; col++) {
        const tile = at(box(0.95, 0.45, 0.04, tileMat), col * 1.0 + (row % 2) * 0.5, 0.3 + row * 0.5, -3.17);
        tile.castShadow = false;
        scene.add(tile);
      }
    }
    const shelf = at(box(4.2, 0.12, 0.6, M.woodDark), -3.4, 3.1, -2.9);
    scene.add(shelf);
    [[-4.9, 0xd97706, 0.55], [-4.2, 0xf5e6c8, 0.7], [-3.5, 0x9a3412, 0.5], [-2.8, 0xfbf7f1, 0.62], [-2.1, 0x4f9d46, 0.45]].forEach(([x, c, h]) => {
      const jar = at(cyl(0.22, 0.22, h, clay(c, 0.5)), x, 3.16 + h / 2, -2.9);
      scene.add(jar);
      scene.add(at(cyl(0.24, 0.24, 0.08, M.woodDark), x, 3.2 + h, -2.9));
    });
    const plant = at(new T.Group(), 4.6, 0, -2.4);
    scene.add(plant);
    plant.add(at(cyl(0.38, 0.3, 0.6, clay(0xc2410c, 0.8)), 0, 0.3, 0));
    [[0, 1.0, 0, 0.42], [-0.3, 0.85, 0.1, 0.32], [0.32, 0.9, -0.05, 0.34], [0.05, 1.3, -0.1, 0.3], [-0.15, 1.2, 0.2, 0.26]]
      .forEach(([x, y, z, r]) => plant.add(at(sph(r, M.green, 16), x, y, z)));
    const pendant = at(new T.Group(), 0.9, 5.6, -0.8);
    scene.add(pendant);
    pendant.add(at(cyl(0.015, 0.015, 3, M.dark, 6), 0, 1.5, 0));
    pendant.add(at(mesh(new T.CylinderGeometry(0.22, 0.75, 0.6, 32, 1, true), keep(new T.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6, side: T.DoubleSide }))), 0, 0, 0));
    pendant.add(at(mesh(new T.SphereGeometry(0.16, 16, 12), keep(new T.MeshBasicMaterial({ color: 0xfff1d6 })), false), 0, -0.2, 0));
    const pendantLight = new T.PointLight(0xffc98f, 1.2, 9, 2);
    pendantLight.position.set(0.9, 5.2, -0.6);
    scene.add(pendantLight);

    /* ---------- chefs ---------- */
    function makeChef({ skin, scarf = M.orange, mustache = false }) {
      const g = new T.Group();
      const legs = [-0.16, 0.16].map((x) => {
        const hip = new T.Group();
        hip.position.set(x, 0.36, 0);
        g.add(hip);
        hip.add(at(cyl(0.11, 0.12, 0.32, M.pants), 0, -0.16, 0));
        const shoe = at(sph(0.15, M.dark), 0, -0.3, 0.06);
        shoe.scale.set(1, 0.55, 1.35);
        hip.add(shoe);
        return hip;
      });
      const torso = new T.Group();
      torso.position.y = 0.36;
      g.add(torso);
      const coat = at(sph(0.5, M.white, 32), 0, 0.42, 0);
      coat.scale.set(1, 1.08, 0.88);
      torso.add(coat);
      [[-0.09, 0.62], [0.09, 0.62], [-0.09, 0.42], [0.09, 0.42]].forEach(([x, y]) => torso.add(at(sph(0.035, M.dark, 10), x, y, 0.43)));
      const neck = at(mesh(new T.TorusGeometry(0.22, 0.07, 12, 28), scarf), 0, 0.86, 0.02);
      neck.rotation.x = Math.PI / 2;
      torso.add(neck);
      const knot = at(sph(0.09, scarf), 0, 0.8, 0.24);
      knot.scale.set(1, 1.3, 0.6);
      torso.add(knot);

      const head = new T.Group();
      head.position.set(0, 1.16, 0);
      torso.add(head);
      head.add(sph(0.36, skin, 32));
      head.add(at(sph(0.075, skin, 16), 0, -0.02, 0.35));
      const eyes = [-0.12, 0.12].map((x) => {
        const e = at(sph(0.045, M.dark, 12), x, 0.07, 0.31);
        head.add(e);
        return e;
      });
      [-0.2, 0.2].forEach((x) => {
        const c = at(sph(0.07, M.pink, 12), x, -0.06, 0.27);
        c.scale.set(1, 0.7, 0.5);
        head.add(c);
      });
      const smile = at(mesh(new T.TorusGeometry(0.08, 0.018, 8, 20, Math.PI), M.dark), 0, -0.1, 0.32);
      smile.rotation.z = Math.PI;
      head.add(smile);
      if (mustache) {
        [-1, 1].forEach((s) => {
          const m = at(sph(0.11, M.dark, 16), 0.09 * s, -0.08, 0.32);
          m.scale.set(1.25, 0.45, 0.5);
          m.rotation.z = -0.35 * s;
          head.add(m);
        });
      }
      const hat = new T.Group();
      hat.position.y = 0.3;
      head.add(hat);
      hat.add(at(cyl(0.3, 0.3, 0.2, M.white), 0, 0.06, 0));
      [[0, 0.36, 0, 0.26], [-0.18, 0.3, 0.05, 0.2], [0.18, 0.3, 0.05, 0.2], [0, 0.3, -0.16, 0.2], [0, 0.32, 0.16, 0.19], [-0.12, 0.44, -0.06, 0.18], [0.12, 0.44, -0.04, 0.17]]
        .forEach(([x, y, z, r]) => hat.add(at(sph(r, M.white, 18), x, y, z)));

      const arm = (side) => {
        const pv = new T.Group();
        pv.position.set(0.42 * side, 0.7, 0);
        torso.add(pv);
        pv.add(at(cyl(0.085, 0.075, 0.46, M.white, 16), 0, -0.22, 0));
        pv.add(at(sph(0.1, skin, 16), 0, -0.48, 0));
        pv.rotation.z = 0.25 * side;
        return { pv };
      };
      const parts = [];
      g.traverse((o) => {
        if (o.isMesh) parts.push(o);
      });
      return { g, torso, head, eyes, legs, L: arm(-1), R: arm(1), parts, jump: -9, spin: 0, blink: Math.random() * 4, phase: 0, walk: 0, yaw: 0, last: null };
    }

    const A = makeChef({ skin: M.skin1, mustache: true }); // chops
    const B = makeChef({ skin: M.skin2, scarf: M.red }); // stirs
    const C = makeChef({ skin: M.skin3 }); // points at the lesson
    [A, B, C].forEach((c) => {
      // arms are added after traverse, so collect parts again
      c.parts.length = 0;
      c.g.traverse((o) => o.isMesh && c.parts.push(o));
      scene.add(c.g);
    });
    A.g.scale.setScalar(0.95);
    C.g.scale.setScalar(0.85);

    const knife = new T.Group();
    knife.add(box(0.06, 0.16, 0.05, M.dark));
    knife.add(at(box(0.03, 0.42, 0.14, M.silver), 0, 0.28, 0.04));
    knife.position.set(0, -0.52, 0.05);
    knife.rotation.x = Math.PI;
    A.R.pv.add(knife);
    const spoon = new T.Group();
    spoon.add(at(cyl(0.025, 0.025, 0.9, M.woodDark, 10), 0, 0.3, 0));
    const bowl = at(sph(0.09, M.woodDark, 12), 0, -0.16, 0);
    bowl.scale.set(1, 0.5, 1.2);
    spoon.add(bowl);
    spoon.position.set(0, -0.55, 0.05);
    spoon.rotation.x = Math.PI;
    B.R.pv.add(spoon);

    /* ---------- cutting board ---------- */
    const boardG = at(new T.Group(), -2.35, 0, 1.75);
    scene.add(boardG);
    boardG.add(at(box(1.5, 0.1, 0.8, M.board), 0, 0.05, 0));
    const tom = at(sph(0.16, M.red), 0.45, 0.25, -0.1);
    boardG.add(tom);
    tom.add(at(sph(0.05, M.green, 8), 0, 0.15, 0));
    const slices = [];
    for (let i = 0; i < 5; i++) {
      const s = at(cyl(0.12, 0.12, 0.035, M.onion, 20), -0.45 + i * 0.13, 0.12, 0.05);
      s.rotation.z = 1.2;
      boardG.add(s);
      slices.push(s);
    }

    /* ---------- stove, pot, lid, steam ---------- */
    const stove = at(new T.Group(), -0.6, 0, 1.55);
    scene.add(stove);
    stove.add(at(cyl(0.55, 0.6, 0.12, M.lapDark), 0, 0.06, 0));
    const potMat = M.pot.clone();
    potMat.side = T.DoubleSide;
    keep(potMat);
    stove.add(at(mesh(new T.CylinderGeometry(0.42, 0.38, 0.5, 32, 1, true), potMat), 0, 0.38, 0));
    stove.add(at(cyl(0.38, 0.38, 0.02, M.pot), 0, 0.14, 0));
    stove.add(at(cyl(0.39, 0.39, 0.02, M.soup), 0, 0.5, 0));
    [-1, 1].forEach((s) => stove.add(at(box(0.18, 0.06, 0.08, M.pot), 0.5 * s, 0.52, 0)));
    const potLid = at(new T.Group(), 0, 0.65, 0);
    stove.add(potLid);
    const lidTop = sph(0.44, M.pot, 28);
    lidTop.scale.set(1, 0.18, 1);
    potLid.add(lidTop);
    potLid.add(at(sph(0.07, M.dark, 12), 0, 0.09, 0));
    const steam = [];
    for (let i = 0; i < 6; i++) {
      const mat = keep(steamMat.clone());
      const s = at(sph(0.1 + (i % 3) * 0.03, mat, 12), ((i % 3) - 1) * 0.15, 0.8, (i % 2) * 0.1);
      s.castShadow = false;
      stove.add(s);
      steam.push({ m: s, o: i / 6 });
    }

    /* ---------- laptop with a live lesson on screen ---------- */
    const lap = at(new T.Group(), 0.95, 0, -0.55);
    scene.add(lap);
    lap.add(at(box(2.7, 0.09, 1.75, M.lap), 0, 0.045, 0));
    lap.add(at(box(2.3, 0.01, 0.8, M.lapDark), 0, 0.095, -0.2));
    lap.add(at(box(0.8, 0.01, 0.45, M.pad), 0, 0.095, 0.55));
    const lid = new T.Group();
    lid.position.set(0, 0.09, -0.86);
    lid.rotation.x = -0.22;
    lap.add(lid);
    lid.add(at(box(2.7, 1.75, 0.07, M.lap), 0, 0.875, -0.03));
    lid.add(at(box(2.58, 1.63, 0.02, M.lapDark), 0, 0.875, 0.01));
    const sc = document.createElement("canvas");
    sc.width = 1280;
    sc.height = 800;
    const tex = keep(new T.CanvasTexture(sc));
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 8;
    const screenMat = keep(new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const screen = at(mesh(new T.PlaneGeometry(2.46, 1.54), screenMat, false), 0, 0.875, 0.025);
    lid.add(screen);
    const screenGlow = new T.PointLight(0xfff1e0, 0.6, 4, 2);
    screenGlow.position.set(0, 0.9, 0.6);
    lid.add(screenGlow);
    const SCREEN = new T.Vector3();

    /* ---------- mansaf tray ---------- */
    const tray = at(new T.Group(), 1.05, 0, 1.55);
    scene.add(tray);
    tray.add(at(cyl(1.05, 0.95, 0.08, M.silver, 48), 0, 0.04, 0));
    tray.add(at(cyl(1.0, 1.0, 0.03, M.shrak, 48), 0, 0.09, 0));
    const dome = at(sph(0.85, M.rice, 40), 0, 0.08, 0);
    dome.scale.set(1, 0.42, 1);
    tray.add(dome);
    const glaze = at(sph(0.6, M.glaze, 32), 0, 0.12, 0);
    glaze.scale.set(1, 0.5, 1);
    tray.add(glaze);
    const lamb = [];
    [[0, 0.42, 0], [-0.3, 0.36, 0.15], [0.3, 0.36, 0.1], [0.05, 0.36, -0.3], [-0.15, 0.32, 0.4], [0.32, 0.3, -0.25]].forEach(([x, y, z], k) => {
      const l = at(sph(0.17, M.lamb, 16), x, y, z);
      l.scale.set(1.2, 0.8, 1);
      l.rotation.y = k;
      tray.add(l);
      lamb.push(l);
    });
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 0.2 + (i % 5) * 0.12;
      const n = at(sph(0.035, i % 3 ? M.onion : M.green, 8), Math.cos(a) * r, 0.36 - r * 0.25, Math.sin(a) * r);
      n.scale.set(1.6, 0.6, 1);
      n.castShadow = false;
      tray.add(n);
    }
    tray.scale.setScalar(0.001);

    /* ---------- badge + confetti ---------- */
    const badge = at(new T.Group(), 0.95, 2.7, -0.3);
    scene.add(badge);
    const coin = mesh(new T.CylinderGeometry(0.42, 0.42, 0.08, 40), M.gold);
    coin.rotation.x = Math.PI / 2;
    badge.add(coin);
    const star = mesh(new T.CylinderGeometry(0.26, 0.26, 0.1, 5), M.white);
    star.rotation.x = Math.PI / 2;
    badge.add(star);
    [-1, 1].forEach((s) => {
      const rb = at(box(0.16, 0.5, 0.03, M.orange), 0.14 * s, -0.5, 0);
      rb.rotation.z = 0.25 * s;
      badge.add(rb);
    });
    badge.scale.setScalar(0.001);
    const confetti = [];
    const cMats = [M.orange, M.gold, M.white, M.red];
    for (let i = 0; i < 60; i++) {
      const c = box(0.08, 0.02, 0.12, cMats[i % 4]);
      c.castShadow = false;
      c.userData = { x: (Math.random() - 0.5) * 9, z: (Math.random() - 0.5) * 4 + 0.6, s: 0.6 + Math.random(), o: Math.random() * 6, r: Math.random() * 6 };
      c.visible = false;
      scene.add(c);
      confetti.push(c);
    }

    /* ---------- lesson screen ---------- */
    const ctx = sc.getContext("2d");
    const rr = (x, y, w, h, r) => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    };
    function drawMiniChef(cx, cy, s, armUp) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#2b2420";
      ctx.fillStyle = "#fbf7f1";
      rr(-60, 30, 120, 120, 50);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ea580c";
      ctx.beginPath();
      ctx.moveTo(-22, 34);
      ctx.lineTo(0, 58);
      ctx.lineTo(22, 34);
      ctx.fill();
      ctx.fillStyle = "#f1b48a";
      ctx.beginPath();
      ctx.arc(0, -10, 46, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2420";
      [-16, 16].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x, -16, 5, 0, 7);
        ctx.fill();
      });
      ctx.beginPath();
      ctx.ellipse(-14, 6, 16, 6, -0.3, 0, 7);
      ctx.ellipse(14, 6, 16, 6, 0.3, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#fbf7f1";
      [[-30, -70, 26], [0, -84, 32], [30, -70, 26]].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.stroke();
      });
      rr(-40, -58, 80, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.lineCap = "round";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(52, 60);
      ctx.quadraticCurveTo(90, 40 - armUp * 30, 86, -armUp * 40);
      ctx.stroke();
      ctx.restore();
    }
    let drawnStage = -1;
    function drawScreen(s) {
      if (s === drawnStage) return;
      drawnStage = s;
      const W = sc.width;
      const H = sc.height;
      const done = s >= STAGE_COUNT - 1;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff7ed";
      ctx.fillRect(0, 0, W, 86);
      ctx.fillStyle = "#ea580c";
      ctx.beginPath();
      ctx.arc(52, 43, 18, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 34px Inter, sans-serif";
      ctx.fillText("Be", 84, 55);
      ctx.fillStyle = "#ea580c";
      ctx.fillText("Chef", 126, 55);
      ctx.fillStyle = "#475569";
      ctx.font = "600 26px Inter, sans-serif";
      ctx.fillText("Lesson 4 · Mansaf at home", 250, 53);
      ctx.fillStyle = done ? "#1c1410" : "#ffedd5";
      rr(40, 116, 780, 520, 28);
      ctx.fill();
      if (!done) {
        ctx.fillStyle = "#fed7aa";
        rr(40, 470, 780, 166, 28);
        ctx.fill();
        drawMiniChef(430, 330, 1.35, s === 2 ? 0.2 : 1);
        if (s <= 1) {
          ctx.fillStyle = "rgba(194,65,12,.92)";
          ctx.beginPath();
          ctx.arc(430, 360, 78, 0, 7);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.moveTo(405, 318);
          ctx.lineTo(405, 402);
          ctx.lineTo(470, 360);
          ctx.fill();
        }
        ctx.fillStyle = "#0f172a";
        ctx.font = "700 30px Inter, sans-serif";
        ctx.fillText(`Step ${Math.max(1, s)} · ${LESSON_STEPS[Math.max(0, s - 1)]}`, 70, 600);
      } else {
        ctx.fillStyle = "#f4b63f";
        ctx.beginPath();
        ctx.arc(430, 330, 110, 0, 7);
        ctx.fill();
        ctx.fillStyle = "#fff7ed";
        ctx.beginPath();
        ctx.arc(430, 330, 80, 0, 7);
        ctx.fill();
        ctx.strokeStyle = "#c2410c";
        ctx.lineWidth = 18;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(392, 332);
        ctx.lineTo(420, 362);
        ctx.lineTo(472, 302);
        ctx.stroke();
        ctx.fillStyle = "#fdf6ee";
        ctx.font = "800 40px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Badge earned!", 430, 540);
        ctx.textAlign = "left";
      }
      ctx.fillStyle = "#fed7aa";
      rr(40, 664, 780, 14, 7);
      ctx.fill();
      ctx.fillStyle = "#ea580c";
      rr(40, 664, (780 * (s + 1)) / STAGE_COUNT, 14, 7);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 30px Inter, sans-serif";
      ctx.fillText("Steps", 870, 160);
      LESSON_STEPS.forEach((label, k) => {
        const y = 220 + k * 84;
        const on = k < s;
        const cur = k === s - 1 || (s === 0 && k === 0);
        ctx.fillStyle = cur ? "#fff7ed" : "#ffffff";
        rr(856, y - 44, 390, 68, 18);
        ctx.fill();
        ctx.fillStyle = on ? "#ea580c" : "#fed7aa";
        ctx.beginPath();
        ctx.arc(890, y - 10, 15, 0, 7);
        ctx.fill();
        if (on) {
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(882, y - 10);
          ctx.lineTo(888, y - 3);
          ctx.lineTo(899, y - 17);
          ctx.stroke();
        }
        ctx.fillStyle = cur ? "#c2410c" : "#334155";
        ctx.font = `${cur ? "700" : "500"} 25px Inter, sans-serif`;
        ctx.fillText(label, 918, y - 1);
      });
      tex.needsUpdate = true;
    }
    drawScreen(0);
    if (document.fonts) {
      document.fonts.ready.then(() => {
        const s = drawnStage;
        drawnStage = -1;
        drawScreen(s);
      });
    }

    /* ---------- camera shots (wide, so the centred headline keeps its space) ---------- */
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const SHOTS = [
      { p: V(0.2, 4.4, 10.2), t: V(0.1, 0.9, 0.3) }, // everyone, watching the lesson
      { p: V(1.6, 3.2, 7.6), t: V(0.9, 1.0, -0.2) }, // the laptop
      { p: V(-1.6, 3.4, 8.2), t: V(-1.6, 0.9, 1.0) }, // chopping
      { p: V(0.0, 3.4, 8.2), t: V(-0.4, 0.9, 0.9) }, // cooking
      { p: V(1.4, 4.2, 9.0), t: V(0.7, 0.8, 0.8) }, // the mansaf
      { p: V(0.3, 4.4, 10.6), t: V(0.3, 1.1, 0.3) }, // celebrating
    ];
    const ease = (x) => x * x * (3 - 2 * x);
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    const tmp = V(0, 0, 0);
    const camP = V(0, 0, 0);
    const camT = V(0, 0, 0);
    let progress = 0;
    let wide = true;

    function resize() {
      const W = host.clientWidth;
      const H = host.clientHeight;
      if (!W || !H) return;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      wide = W >= 900;
      camera.fov = wide ? 34 : 50;
      // wide: text sits on the left, so move the kitchen to the right;
      // phones: text sits on top, so move it down
      camera.setViewOffset(W, H, wide ? -W * 0.24 : 0, wide ? -H * 0.08 : -H * 0.17, W, H);
      camera.updateProjectionMatrix();
    }

    const yawTo = (chef, target) => {
      chef.g.getWorldPosition(tmp);
      return Math.atan2(target.x - tmp.x, target.z - tmp.z) - chef.g.rotation.y;
    };
    const lerpAng = (a, b, t) => {
      let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (d < -Math.PI) d += Math.PI * 2;
      return a + d * t;
    };

    /* ---------- pointer: chefs glance at the cursor, click one to make him jump ---------- */
    const ray = new T.Raycaster();
    const ndc = new T.Vector2();
    const lookPlane = new T.Plane(new T.Vector3(0, 0, 1), -2.2);
    const cursor = V(0, 1.4, 2.2);
    let cursorAt = 0;
    let cursorOn = 0;
    const toNdc = (e) => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
    };
    const onMove = (e) => {
      toNdc(e);
      ray.ray.intersectPlane(lookPlane, cursor);
      cursorAt = performance.now();
    };
    const onLeave = () => {
      cursorAt = 0;
    };
    const onClick = (e) => {
      if (e.target.closest("a, button")) return;
      toNdc(e);
      const hit = [A, B, C].find((c) => ray.intersectObjects(c.parts, false).length);
      if (hit) hit.jump = clock;
    };
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);
    hero.addEventListener("click", onClick);

    /* ---------- animation ---------- */
    let clock = 0; // seconds of animation time; stops while paused
    let last = performance.now();
    let raf = 0;
    let visible = true;

    function frame(now) {
      const still = reduce.matches;
      const advancing = playingRef.current && !still;
      const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      if (advancing) clock += dt;
      const tt = still ? 0 : clock;

      // walk-in first, then glide to the requested shot
      const scrolled = Math.min(STAGE_COUNT - 1, Math.max(0, stageRef?.current ?? 0));
      const target = advancing && clock < 2.8 && scrolled < 0.05 ? 0 : scrolled;
      progress = still ? target : progress + (target - progress) * Math.min(1, dt * 5);
      if (Math.abs(target - progress) < 0.002) progress = target;
      drawScreen(Math.round(progress));

      const w = (i) => clamp01(1 - Math.abs(progress - i));
      const i0 = Math.min(STAGE_COUNT - 2, Math.floor(progress));
      const f = ease(clamp01(progress - i0));
      camP.lerpVectors(SHOTS[i0].p, SHOTS[i0 + 1].p, f);
      camT.lerpVectors(SHOTS[i0].t, SHOTS[i0 + 1].t, f);
      // pull back so the whole crew fits beside (wide) or under (phones) the text
      camP.sub(camT).multiplyScalar(wide ? 1.22 : 1.75).add(camT);
      camera.position.copy(camP);
      camera.lookAt(camT);

      lid.updateMatrixWorld();
      screen.getWorldPosition(SCREEN);
      cursorOn += ((cursorAt && now - cursorAt < 2500 ? 1 : 0) - cursorOn) * 0.08;
      const glance = (c, yaw) => yaw * (1 - cursorOn) + yawTo(c, cursor) * 0.6 * cursorOn;
      const idle = (k) => Math.sin(tt * 2.2 + k) * 0.03;

      const walkTo = (c, keys, from, delay, baseYaw, hop) => {
        let x = keys[i0][0] + (keys[i0 + 1][0] - keys[i0][0]) * f;
        const z = keys[i0][1] + (keys[i0 + 1][1] - keys[i0][1]) * f;
        const e = still ? 1 : clamp01((clock - delay) / 2.6);
        x = from + (x - from) * (1 - (1 - e) * (1 - e));
        c.g.position.x = x;
        c.g.position.z = z;
        if (!c.last) c.last = { x, z };
        const dx = x - c.last.x;
        const dz = z - c.last.z;
        const dist = Math.hypot(dx, dz);
        c.last = { x, z };
        const want = still ? 0 : clamp01((dist / dt) * 0.9);
        c.walk += (want - c.walk) * (want > c.walk ? 0.3 : 0.08);
        c.phase += dist * 9;
        if (dist > 0.0005) c.yaw = lerpAng(c.yaw, Math.atan2(dx, dz), 0.25);
        // click jump with a spin, squash on landing
        const j = clock - c.jump;
        const jumping = j >= 0 && j < 0.9;
        const jh = jumping ? Math.sin((Math.PI * j) / 0.9) * 0.9 : 0;
        c.spin = jumping ? (j / 0.9) * Math.PI * 2 : 0;
        c.g.position.y = still ? 0 : hop + jh + Math.abs(Math.sin(c.phase)) * 0.06 * c.walk;
        const land = jumping ? 0 : Math.max(0, 0.12 - Math.abs(j - 0.96));
        const sq = still ? 1 : 1 - land * 1.6 + jh * 0.08;
        c.torso.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6);
        c.torso.rotation.x = 0.1 * c.walk;
        c.g.rotation.y = lerpAng(baseYaw, c.yaw, clamp01(c.walk * 1.6)) + c.spin;
        const sw = Math.sin(c.phase) * 0.7 * c.walk;
        c.legs[0].rotation.x = sw;
        c.legs[1].rotation.x = -sw;
        const blink = (tt + c.blink) % 3.6 < 0.12 ? 0.1 : 1;
        c.eyes.forEach((eye) => {
          eye.scale.y = blink;
        });
        return Math.sin(c.phase) * 0.6 * c.walk;
      };

      const chop = w(2);
      const cook = w(3);
      const cheer = w(5);
      const clap = w(4);
      const hopAll = (k) => (still ? 0 : Math.abs(Math.sin(tt * 5 + k)) * 0.35 * cheer);

      // A: walks to the board and chops
      const aSw = walkTo(A, [[-1.5, 0.5], [-1.2, 0.5], [-2.5, 0.9], [-2.5, 0.9], [-2.5, 0.9], [-1.5, 0.55]], -7, 0, 0.15, hopAll(0));
      A.torso.position.y = 0.36 + idle(0);
      A.head.rotation.y = glance(A, yawTo(A, SCREEN) * 0.55 * (1 - chop));
      A.head.rotation.x = 0.35 * chop - 0.12 * (1 - chop);
      A.R.pv.rotation.x = -1.1 * chop + (-0.6 + Math.sin(tt * 14) * 0.45) * chop - 2.6 * cheer + (chop < 0.3 && cheer < 0.3 ? aSw : 0);
      A.R.pv.rotation.z = 0.25 + 0.1 * chop;
      A.L.pv.rotation.x = -0.5 * chop - 2.6 * cheer - aSw;
      A.L.pv.rotation.z = -0.25 - 0.3 * cheer;
      knife.visible = cheer < 0.5;
      slices.forEach((s, k) => {
        const ph = (tt * 2.3 + k * 0.37) % 1;
        s.position.y = 0.12 + Math.max(0, Math.sin(ph * Math.PI)) * 0.45 * chop;
        s.rotation.x = ph * Math.PI * 2 * chop;
      });
      const tb = Math.abs(Math.sin(tt * 6.5));
      tom.position.y = 0.25 + tb * 0.28 * chop;
      tom.scale.set(1 + (1 - tb) * 0.18 * chop, 1 - (1 - tb) * 0.22 * chop, 1 + (1 - tb) * 0.18 * chop);

      // B: stays at the stove and stirs; claps for the mansaf
      const bSw = walkTo(B, [[-0.6, 0.55], [-0.6, 0.55], [-0.6, 0.55], [-0.6, 0.55], [-0.6, 0.55], [-0.35, 0.45]], -7.5, 0.5, -0.05, hopAll(1));
      B.torso.position.y = 0.36 + idle(1.3);
      B.head.rotation.y = glance(B, yawTo(B, SCREEN) * 0.55 * (1 - cook));
      B.head.rotation.x = 0.3 * cook - 0.1;
      const stir = clamp01(cook + chop * 0.3);
      B.R.pv.rotation.x = -1.2 * stir + Math.sin(tt * 4) * 0.25 * stir - 2.6 * cheer;
      B.R.pv.rotation.z = 0.25 + Math.cos(tt * 4) * 0.25 * stir;
      B.L.pv.rotation.x = -2.6 * cheer - 1.3 * clap - bSw;
      B.L.pv.rotation.z = -0.25 - 0.3 * cheer + (0.55 + Math.sin(tt * 14) * 0.25) * clap;
      if (clap > 0.2) {
        B.R.pv.rotation.x = -1.3 * clap;
        B.R.pv.rotation.z = -(0.55 + Math.sin(tt * 14) * 0.25) * clap;
      }
      spoon.visible = cheer < 0.5;
      const lh = Math.max(0, Math.sin(tt * 7)) * cook;
      potLid.position.y = 0.65 + lh * 0.35;
      potLid.rotation.z = Math.sin(tt * 7) * 0.25 * cook;
      steam.forEach((s) => {
        const k = (tt * 0.35 + s.o) % 1;
        s.m.position.y = 0.75 + k * 1.1;
        s.m.material.opacity = 0.32 * Math.sin(k * Math.PI) * clamp01(cook + w(4) + cheer);
        s.m.scale.setScalar(0.45 + k * 0.6);
      });

      // C: points at the lesson, carries the lamb to the tray, celebrates
      const point = clamp01(1 - progress / 1.5);
      const cSw = walkTo(C, [[2.85, 0.6], [2.6, 0.45], [2.85, 0.35], [2.6, 0.85], [2.25, 1.7], [2.3, 0.95]], 7.5, 0.25, -0.6, hopAll(2));
      C.torso.position.y = 0.36 + idle(2.1);
      C.head.rotation.y = glance(C, yawTo(C, SCREEN) * 0.4 * (1 - w(4)));
      C.head.rotation.x = -0.15 + 0.3 * w(4);
      C.R.pv.rotation.x = -1.5 * point - 0.9 * w(4) - 2.6 * cheer;
      C.R.pv.rotation.z = 0.25 + 0.5 * point + Math.sin(tt * 3) * 0.1 * point;
      C.L.pv.rotation.x = -0.9 * w(4) - 2.6 * cheer - cSw * (1 - w(4));
      C.L.pv.rotation.z = -0.25 - 0.3 * cheer;

      // mansaf grows in; lamb drops and bounces
      tray.scale.setScalar(Math.max(0.001, ease(clamp01(progress - 3.2))));
      lamb.forEach((l, k) => {
        const d = clamp01((progress - 3.3) * 3 - k * 0.12);
        l.visible = d > 0;
        const bounce = d < 1 ? Math.abs(Math.cos(d * Math.PI * 2.5)) * (1 - d) : 0;
        l.position.y = 0.3 + (k ? 0 : 0.12) + bounce * 1.2;
      });

      // badge + confetti for the celebration
      badge.scale.setScalar(Math.max(0.001, ease(clamp01((progress - 4.3) * 1.6))));
      badge.rotation.y = Math.sin(tt * 1.5) * 0.4;
      badge.position.y = 2.7 + Math.sin(tt * 2) * 0.06;
      confetti.forEach((c) => {
        const u = c.userData;
        c.visible = cheer > 0.3 && !still;
        if (!c.visible) return;
        c.position.set(u.x + Math.sin(tt + u.o) * 0.2, 4.5 - ((tt * u.s + u.o) % 5), u.z);
        c.rotation.set(tt * u.s * 3 + u.r, tt * 2 + u.r, u.r);
      });

      lamp.intensity = 1.6 + cheer * 1.2;
      renderer.render(scene, camera);
      if (visible) raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(host);
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      visible = false;
      io.disconnect();
      ro.disconnect();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      hero.removeEventListener("click", onClick);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [stageRef]);

  return <canvas ref={canvasRef} className="home-hero__scene" />;
}
