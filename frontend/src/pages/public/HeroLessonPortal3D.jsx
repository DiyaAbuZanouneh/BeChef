import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Hero background: a BeChef lesson "comes out of the screen".
 * A laptop plays the lesson, a small clay chef steps out of it, the
 * ingredients follow, he chops and cooks, and the mansaf comes out last.
 *
 * Props
 *  - stageRef: ref holding the scroll position of the story, 0 → 5.
 *              The home page fills it from the page scroll.
 *  - playing:  false pauses the opening and the idle motion.
 *
 * On load the chef pops out and lands on the table by himself (the intro);
 * after that, scrolling plays the rest of the lesson.
 */
const INTRO_END = 3.6; // story second where the chef stands on the table
const STORY_END = 13.6; // story second of the finale
const LAST_STAGE = 5;

export default function HeroLessonPortal3D({ stageRef, playing = true }) {
  const canvasRef = useRef(null);
  const playingRef = useRef(playing);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas.parentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const T = THREE;
    const FONT = getComputedStyle(document.body).fontFamily || "sans-serif";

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
    renderer.toneMappingExposure = 1.05;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 0.1, 100);

    /* seeded random */
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    /* lights: warm evening kitchen */
    scene.add(new T.HemisphereLight(0xffe9d2, 0x6b4a32, 0.6));
    const key = new T.DirectionalLight(0xfff1e0, 1.0); key.position.set(-4, 8, 6); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0005;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 1, far: 25 }); scene.add(key);
    const rim = new T.DirectionalLight(0xffc89a, 0.4); rim.position.set(5, 4, -4); scene.add(rim);
    const glow = new T.PointLight(0x9fd0ff, 0, 5, 2); glow.position.set(0, 1.0, -0.6); scene.add(glow);
    const lampL = new T.PointLight(0xff9a4d, 0.8, 8, 2); lampL.position.set(1.8, 3.2, 0.2); scene.add(lampL);

    const clay = (c, r = 0.85) => new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: r, metalness: 0 });
    const metal = (c, r, m) => { const x = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); x.color.convertSRGBToLinear(); return x; };
    const M = {
      white: clay(0xfbf7f1), skin: clay(0xf1b48a), dark: clay(0x2b2420), orange: clay(0xea580c), pants: clay(0x3b3f4a), pink: clay(0xf08f80),
      wood: clay(0xc08650, 0.9), woodDark: clay(0x9c6a3c, 0.9), board: clay(0xe0b07c, 0.9), wall: clay(0x5a3d29, 1), tile: clay(0x6b4a33, 1),
      silver: metal(0xd6dbe1, 0.35, 0.6), lap: metal(0xc9ced6, 0.45, 0.35), lapDark: clay(0x1f2430, 0.6), red: clay(0xe2443a, 0.6),
      green: clay(0x4f9d46), onion: clay(0xf5e6c8, 0.7), onionSkin: clay(0xd9a35b, 0.7), rice: clay(0xf0cb62, 0.9), lamb: clay(0x8a4a24, 0.8),
      pot: metal(0x4a4f5a, 0.4, 0.5), gold: metal(0xf4b63f, 0.35, 0.4), steam: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.5 }),
      lamp: clay(0xea580c, 0.6)
    };
    const mesh = (g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };
    const sph = (r, m, s = 24) => mesh(new T.SphereGeometry(r, s, Math.round(s * 0.75)), m);
    const cyl = (a, b, h, m, s = 28) => mesh(new T.CylinderGeometry(a, b, h, s), m);
    const box = (x, y, z, m) => mesh(new T.BoxGeometry(x, y, z), m);
    const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

    /* room */
    const counter = at(box(14, 0.6, 7, M.wood), 0, -0.3, 0.4); counter.castShadow = false; scene.add(counter);
    for (let i = -6.4; i <= 6.4; i += 1.6) { const s = at(box(0.025, 0.004, 7, M.woodDark), i, 0.002, 0.4); s.castShadow = false; scene.add(s); }
    const wall = at(mesh(new T.PlaneGeometry(30, 12), M.wall, false), 0, 4, -3); scene.add(wall);
    for (let r = 0; r < 4; r++) for (let c = -12; c <= 12; c++) {
      const t = at(box(0.78, 0.36, 0.05, M.tile), c * 0.82 + (r % 2) * 0.41, 0.22 + r * 0.4, -2.96); t.castShadow = false; scene.add(t);
    }
    const shelf = at(box(2.6, 0.08, 0.45, M.woodDark), -2.6, 2.7, -2.75); scene.add(shelf);
    [0xd97706, 0xfbf7f1, 0xc2410c, 0xf5f5f4, 0x4f9d46].forEach((c, i) => { const j = at(cyl(0.16, 0.16, 0.42, clay(c, 0.7)), -3.5 + i * 0.45, 2.95, -2.7); scene.add(j); j.add(at(cyl(0.17, 0.17, 0.06, M.woodDark), 0, 0.23, 0)); });
    const plantPot = at(cyl(0.3, 0.24, 0.5, M.orange), 3.4, 0.25, -1.9); scene.add(plantPot);
    [[0, 0.75, 0, 0.36], [-0.25, 0.6, 0.1, 0.26], [0.25, 0.62, 0, 0.27], [0, 0.98, 0, 0.24]].forEach(([x, y, z, r]) => plantPot.add(at(sph(r, M.green), x, y - 0.25, z)));
    const pend = new T.Group(); at(pend, 1.8, 3.6, 0.2); scene.add(pend);
    pend.add(at(cyl(0.01, 0.01, 2, M.dark, 6), 0, 1, 0));
    const shade = at(mesh(new T.ConeGeometry(0.55, 0.45, 32, 1, true), M.lamp), 0, 0, 0); shade.material.side = T.DoubleSide; pend.add(shade);

    /* laptop */
    const lap = new T.Group(); at(lap, 0, 0, -0.7); scene.add(lap);
    lap.add(at(box(2.7, 0.09, 1.75, M.lap), 0, 0.045, 0));
    lap.add(at(box(2.3, 0.01, 0.8, M.lapDark), 0, 0.095, -0.2));
    lap.add(at(box(0.8, 0.01, 0.45, clay(0xb8bec8, 0.5)), 0, 0.095, 0.55));
    const lid = new T.Group(); lid.position.set(0, 0.09, -0.86); lid.rotation.x = -0.2; lap.add(lid);
    lid.add(at(box(2.7, 1.75, 0.07, M.lap), 0, 0.875, -0.03));
    const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 640;
    const tex = new T.CanvasTexture(sc); tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
    const screen = new T.Mesh(new T.PlaneGeometry(2.5, 1.56), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    screen.position.set(0, 0.875, 0.012); lid.add(screen);
    // portal ring that glows when things come out
    const ring = new T.Mesh(new T.RingGeometry(0.2, 0.32, 48), new T.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: 0, toneMapped: false }));
    ring.position.set(-0.32, 0.86, 0.03); lid.add(ring);
    scene.updateMatrixWorld(true);
    const PORTAL = new T.Vector3(); ring.getWorldPosition(PORTAL);

    /* chef */
    function makeChef() {
      const g = new T.Group();
      const legs = [-0.16, 0.16].map((x) => {
        const hip = new T.Group(); hip.position.set(x, 0.36, 0); g.add(hip);
        hip.add(at(cyl(0.11, 0.12, 0.32, M.pants), 0, -0.16, 0));
        const shoe = at(sph(0.15, M.dark), 0, -0.3, 0.06); shoe.scale.set(1, 0.55, 1.35); hip.add(shoe); return hip;
      });
      const torso = new T.Group(); torso.position.y = 0.36; g.add(torso);
      const coat = at(sph(0.5, M.white, 32), 0, 0.42, 0); coat.scale.set(1, 1.08, 0.88); torso.add(coat);
      [[-0.09, 0.62], [0.09, 0.62], [-0.09, 0.42], [0.09, 0.42]].forEach(([x, y]) => torso.add(at(sph(0.035, M.dark, 10), x, y, 0.43)));
      const scf = at(mesh(new T.TorusGeometry(0.22, 0.07, 12, 28), M.orange), 0, 0.86, 0.02); scf.rotation.x = Math.PI / 2; torso.add(scf);
      const knot = at(sph(0.09, M.orange), 0, 0.8, 0.24); knot.scale.set(1, 1.3, 0.6); torso.add(knot);
      const head = new T.Group(); head.position.set(0, 1.16, 0); torso.add(head);
      head.add(sph(0.36, M.skin, 32)); head.add(at(sph(0.075, M.skin, 16), 0, -0.02, 0.35));
      const eyes = [-0.12, 0.12].map((x) => { const e = at(sph(0.045, M.dark, 12), x, 0.07, 0.31); head.add(e); return e; });
      [-0.2, 0.2].forEach((x) => { const c = at(sph(0.07, M.pink, 12), x, -0.06, 0.27); c.scale.set(1, 0.7, 0.5); head.add(c); });
      [-1, 1].forEach((s) => { const m = at(sph(0.11, M.dark, 16), 0.09 * s, -0.08, 0.32); m.scale.set(1.25, 0.45, 0.5); m.rotation.z = -0.35 * s; head.add(m); });
      const mouth = at(sph(0.06, clay(0x7a2e22), 12), 0, -0.17, 0.31); mouth.scale.set(1, 0.6, 0.4); head.add(mouth);
      const hat = new T.Group(); hat.position.y = 0.3; head.add(hat);
      hat.add(at(cyl(0.3, 0.3, 0.2, M.white), 0, 0.06, 0));
      [[0, 0.36, 0, 0.26], [-0.18, 0.3, 0.05, 0.2], [0.18, 0.3, 0.05, 0.2], [0, 0.3, -0.16, 0.2], [0, 0.32, 0.16, 0.19], [-0.12, 0.44, -0.06, 0.18], [0.12, 0.44, -0.04, 0.17]]
        .forEach(([x, y, z, r]) => hat.add(at(sph(r, M.white, 18), x, y, z)));
      const arm = (side) => {
        const pv = new T.Group(); pv.position.set(0.42 * side, 0.7, 0); torso.add(pv);
        pv.add(at(cyl(0.085, 0.075, 0.46, M.white, 16), 0, -0.22, 0));
        pv.add(at(sph(0.1, M.skin, 16), 0, -0.48, 0)); return pv;
      };
      return { g, torso, head, hat, eyes, legs, mouth, L: arm(-1), R: arm(1) };
    }
    const chef = makeChef(); scene.add(chef.g);
    const knife = new T.Group();
    knife.add(box(0.06, 0.16, 0.05, M.dark)); knife.add(at(box(0.03, 0.42, 0.14, M.silver), 0, 0.28, 0.04));
    knife.position.set(0, -0.52, 0.05); knife.rotation.x = Math.PI; chef.R.add(knife);

    /* board + ingredients */
    const board = at(box(1.4, 0.1, 0.75, M.board), -1.95, 0.05, 1.0); scene.add(board);
    const tomato = sph(0.17, M.red); tomato.add(at(sph(0.05, M.green, 8), 0, 0.16, 0)); scene.add(tomato);
    const onion = sph(0.19, M.onionSkin); onion.scale.set(1, 0.9, 1); onion.add(at(cyl(0.02, 0.04, 0.12, M.green, 8), 0, 0.2, 0)); scene.add(onion);
    const slices = []; for (let i = 0; i < 6; i++) { const s = cyl(0.13, 0.13, 0.035, M.onion, 20); s.rotation.z = 1.25; s.visible = false; scene.add(s); slices.push(s); }

    /* stove + pot */
    const stove = new T.Group(); at(stove, 1.95, 0, 0.75); scene.add(stove);
    stove.add(at(cyl(0.6, 0.65, 0.12, M.lapDark), 0, 0.06, 0));
    const flame = at(mesh(new T.TorusGeometry(0.32, 0.05, 8, 32), new T.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0, toneMapped: false }), false), 0, 0.13, 0);
    flame.rotation.x = Math.PI / 2; stove.add(flame);
    const pot = new T.Group(); scene.add(pot);
    const potBody = mesh(new T.CylinderGeometry(0.42, 0.38, 0.5, 32, 1, true), M.pot); potBody.material.side = T.DoubleSide; pot.add(at(potBody, 0, 0.25, 0));
    pot.add(at(cyl(0.38, 0.38, 0.02, M.pot), 0, 0.01, 0));
    pot.add(at(cyl(0.39, 0.39, 0.02, clay(0xe8b04a)), 0, 0.36, 0));
    [-1, 1].forEach((s) => pot.add(at(box(0.18, 0.06, 0.08, M.pot), 0.5 * s, 0.4, 0)));
    const steam = []; for (let i = 0; i < 6; i++) { const s = at(sph(0.1 + (i % 3) * 0.03, M.steam.clone(), 12), (i % 3 - 1) * 0.15, 0.6, (i % 2) * 0.1); s.castShadow = false; pot.add(s); steam.push(s); }
    const lambs = []; for (let i = 0; i < 3; i++) { const l = sph(0.15, M.lamb, 16); l.scale.set(1.2, 0.8, 1); scene.add(l); lambs.push(l); }

    /* mansaf tray */
    const tray = new T.Group(); scene.add(tray);
    tray.add(at(cyl(1.0, 0.9, 0.08, M.silver, 48), 0, 0.04, 0));
    tray.add(at(cyl(0.95, 0.95, 0.03, clay(0xe7c38c), 48), 0, 0.09, 0));
    const dome = at(sph(0.8, M.rice, 40), 0, 0.08, 0); dome.scale.set(1, 0.42, 1); tray.add(dome);
    const glaze = at(sph(0.56, clay(0xfdf6e3, 0.5), 32), 0, 0.12, 0); glaze.scale.set(1, 0.5, 1); tray.add(glaze);
    [[0, 0.42, 0], [-0.3, 0.36, 0.15], [0.3, 0.36, 0.1], [0.05, 0.36, -0.3], [-0.15, 0.32, 0.38], [0.3, 0.3, -0.22]]
      .forEach(([x, y, z], k) => { const l = at(sph(0.16, M.lamb, 16), x, y, z); l.scale.set(1.2, 0.8, 1); l.rotation.y = k; tray.add(l); });
    for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 0.2 + (i % 5) * 0.11; const n = at(sph(0.035, i % 3 ? M.onion : M.green, 8), Math.cos(a) * r, 0.35 - r * 0.25, Math.sin(a) * r); n.scale.set(1.6, 0.6, 1); n.castShadow = false; tray.add(n); }

    /* badge + confetti */
    const badge = new T.Group(); scene.add(badge);
    const coin = mesh(new T.CylinderGeometry(0.4, 0.4, 0.08, 40), M.gold); coin.rotation.x = Math.PI / 2; badge.add(coin);
    const star = mesh(new T.CylinderGeometry(0.24, 0.24, 0.1, 5), M.white); star.rotation.x = Math.PI / 2; badge.add(star);
    [-1, 1].forEach((s) => { const rb = at(box(0.16, 0.5, 0.03, M.orange), 0.14 * s, -0.48, 0); rb.rotation.z = 0.25 * s; badge.add(rb); });
    const confetti = []; const cm = [M.orange, M.gold, M.white, M.red];
    for (let i = 0; i < 80; i++) { const c = box(0.08, 0.02, 0.12, cm[i % 4]); c.castShadow = false; c.userData = { x: (rnd() - 0.5) * 8, z: (rnd() - 0.5) * 3 + 0.6, s: 0.6 + rnd(), o: rnd() * 5, r: rnd() * 6 }; scene.add(c); confetti.push(c); }

    /* ---------- helpers ---------- */
    const clamp01 = (x) => Math.min(1, Math.max(0, x));
    const ease = (x) => x * x * (3 - 2 * x);
    const span = (t, a, b) => clamp01((t - a) / (b - a));
    const back = (x) => { const c = 1.9; x = clamp01(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
    const V = (x, y, z) => new T.Vector3(x, y, z);
    function arc(from, to, k, h) { const p = from.clone().lerp(to, k); p.y += Math.sin(Math.PI * k) * h; return p; }
    // object flies out of the portal to a spot
    function flyOut(obj, t, t0, t1, to, h, size = 1, spin = 3) {
      if (t < t0) { obj.visible = false; return 0; }
      obj.visible = true; const k = span(t, t0, t1);
      obj.position.copy(arc(PORTAL, to, ease(k) * 0.15 + k * 0.85, h));
      const land = span(t, t1, t1 + 0.25);
      const squash = land > 0 && land < 1 ? Math.sin(land * Math.PI) * 0.25 : 0;
      obj.scale.set(size * (0.2 + 0.8 * back(k * 1.4)) * (1 + squash), size * (0.2 + 0.8 * back(k * 1.4)) * (1 - squash), size * (0.2 + 0.8 * back(k * 1.4)) * (1 + squash));
      if (k < 1) obj.rotation.set(k * spin, k * spin * 0.7, 0);
      return k;
    }

    /* chef path: [time, x, y, z, hop height of the move that ends here] */
    const path = [
      [2.9, 0, 0.12, -0.35, 0], [3.5, 0, 0.12, -0.35, 0],
      [4.1, -0.95, 0, 0.45, 0.7], [6.3, -0.95, 0, 0.45, 0],
      [6.9, -1.95, 0, 0.4, 0.5], [8.8, -1.95, 0, 0.4, 0],
      [9.6, -1.25, 0, 1.55, 0.55], [16, -1.25, 0, 1.55, 0]
    ];
    function chefAt(t) {
      for (let i = 1; i < path.length; i++) {
        const [t1, x1, y1, z1, h] = path[i], [t0, x0, y0, z0] = path[i - 1];
        if (t <= t1) { const k = span(t, t0, t1); return { p: arc(V(x0, y0, z0), V(x1, y1, z1), ease(k), h), moving: k > 0 && k < 1 && (x1 !== x0 || z1 !== z0), k, dir: Math.atan2(x1 - x0, z1 - z0) }; }
      }
      const l = path[path.length - 1]; return { p: V(l[1], l[2], l[3]), moving: false, k: 1, dir: 0 };
    }

    /* camera keys for the hero: [story time, position, look-at] */
    const cams = [
      [0, V(0, 1.6, 3.6), V(0, 1.0, -0.9)],
      [3.6, V(0, 2.1, 5.0), V(0, 0.7, -0.3)],
      [6.0, V(0.2, 2.5, 5.6), V(0, 0.5, 0.1)],
      [7.6, V(-1.0, 2.0, 4.4), V(-1.5, 0.45, 0.6)],
      [9.0, V(-0.8, 2.1, 4.6), V(-1.3, 0.45, 0.6)],
      [11.0, V(0, 2.5, 5.8), V(-0.2, 0.5, 0.8)],
      [13.6, V(0, 2.9, 6.8), V(0, 0.45, 0.4)]
    ];
    function camAt(t) {
      for (let i = 1; i < cams.length; i++) if (t <= cams[i][0]) {
        const k = ease(span(t, cams[i - 1][0], cams[i][0]));
        return [cams[i - 1][1].clone().lerp(cams[i][1], k), cams[i - 1][2].clone().lerp(cams[i][2], k)];
      }
      const l = cams[cams.length - 1]; return [l[1], l[2]];
    }

    /* screen drawing */
    const ctx = sc.getContext('2d');
    const STEPS = ['Welcome to the kitchen', 'Chop the onions', 'Cook the lamb', 'Build the mansaf', 'Serve it'];
    function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    function miniChef(cx, cy, s) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineWidth = 6; ctx.strokeStyle = '#2b2420';
      ctx.fillStyle = '#fbf7f1'; rr(-60, 30, 120, 120, 50); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.moveTo(-22, 34); ctx.lineTo(0, 58); ctx.lineTo(22, 34); ctx.fill();
      ctx.fillStyle = '#f1b48a'; ctx.beginPath(); ctx.arc(0, -10, 46, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b2420'; [-16, 16].forEach((x) => { ctx.beginPath(); ctx.arc(x, -16, 5, 0, 7); ctx.fill(); });
      ctx.beginPath(); ctx.ellipse(-14, 6, 16, 6, -0.3, 0, 7); ctx.ellipse(14, 6, 16, 6, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#fbf7f1'; [[-30, -70, 26], [0, -84, 32], [30, -70, 26]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); });
      rr(-40, -58, 80, 22, 6); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    function drawScreen(t) {
      const step = t < 4 ? 0 : t < 6.6 ? 1 : t < 9 ? 2 : t < 11.3 ? 3 : 4;
      const done = t > 12.4;
      ctx.fillStyle = '#fffaf3'; ctx.fillRect(0, 0, 1024, 640);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1024, 64);
      ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.arc(40, 32, 12, 0, 7); ctx.fill();
      ctx.font = '700 26px ' + FONT; ctx.fillStyle = '#1c1917'; ctx.fillText('Be', 62, 41); ctx.fillStyle = '#ea580c'; ctx.fillText('Chef', 94, 41);
      ctx.font = '500 20px ' + FONT; ctx.fillStyle = '#78716c'; ctx.fillText('Lesson 1 · Mansaf at home', 180, 40);
      // video area
      rr(28, 88, 600, 440, 22); ctx.fillStyle = done ? '#ecfdf5' : '#fde7d4'; ctx.fill();
      const out = span(t, 2.0, 2.8);
      if (done) {
        ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(328, 280, 78, 0, 7); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(290, 282); ctx.lineTo(318, 312); ctx.lineTo(370, 252); ctx.stroke();
        ctx.font = '800 34px ' + FONT; ctx.fillStyle = '#14532d'; ctx.textAlign = 'center'; ctx.fillText('Lesson complete!', 328, 420); ctx.textAlign = 'left';
      } else {
        if (out < 1) { ctx.globalAlpha = 1 - out; miniChef(328, 290, 1.25 + out * 0.6); ctx.globalAlpha = 1; }
        if (t > 2.0) { // swirl portal inside the video
          ctx.save(); ctx.translate(328, 300); ctx.rotate(t * 2); ctx.strokeStyle = 'rgba(234,88,12,.55)'; ctx.lineWidth = 10;
          for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, 50 + i * 34, i, i + 3.6); ctx.stroke(); }
          ctx.restore();
        } else { ctx.fillStyle = 'rgba(234,88,12,.92)'; ctx.beginPath(); ctx.arc(328, 300, 36, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(316, 282); ctx.lineTo(346, 300); ctx.lineTo(316, 318); ctx.fill(); }
        ctx.font = '600 20px ' + FONT; ctx.fillStyle = '#9a3412'; ctx.fillText('Step ' + (step + 1) + ' · ' + STEPS[step], 52, 506);
      }
      // steps list
      ctx.font = '700 22px ' + FONT; ctx.fillStyle = '#1c1917'; ctx.fillText('Steps', 660, 112);
      STEPS.forEach((s, i) => {
        const y = 150 + i * 62, cur = i === step && !done, ok = i < step || done;
        if (cur) { rr(650, y - 30, 350, 50, 12); ctx.fillStyle = '#ffedd5'; ctx.fill(); }
        ctx.fillStyle = ok ? '#16a34a' : cur ? '#ea580c' : '#e7e5e4'; ctx.beginPath(); ctx.arc(676, y - 5, 11, 0, 7); ctx.fill();
        ctx.font = (cur ? '700 ' : '500 ') + '19px ' + FONT; ctx.fillStyle = cur ? '#9a3412' : '#57534e'; ctx.fillText(s, 700, y + 1);
      });
      // progress
      const prog = done ? 1 : Math.min(0.95, t / 12.4);
      rr(28, 560, 972, 14, 7); ctx.fillStyle = '#f5f5f4'; ctx.fill();
      rr(28, 560, 972 * prog, 14, 7); ctx.fillStyle = '#ea580c'; ctx.fill();
      tex.needsUpdate = true;
    }


    /* ---------- size ---------- */
    let wide = true;
    function resize() {
      const W = host.clientWidth;
      const H = host.clientHeight;
      if (!W || !H) return;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      wide = W >= 900;
      camera.fov = wide ? 34 : 50;
      // wide: text on the left, so the kitchen moves right; phones: text on top
      camera.setViewOffset(W, H, wide ? -W * 0.24 : 0, wide ? -H * 0.06 : -H * 0.17, W, H);
      camera.updateProjectionMatrix();
    }

    /* ---------- one frame: t = story second, idle = running clock ---------- */
    function draw(t, idle) {
      drawScreen(t);
      const [cp, cl] = camAt(t);
      cp.sub(cl).multiplyScalar(wide ? 1.4 : 1.6).add(cl);
      camera.position.copy(cp);
      camera.lookAt(cl);

      const busy = Math.max(span(t, 1.9, 2.3) * (1 - span(t, 6.4, 6.9)), span(t, 9.6, 10.0) * (1 - span(t, 11.0, 11.4)));
      ring.material.opacity = busy * (0.55 + 0.25 * Math.sin(idle * 9));
      ring.scale.setScalar(1 + busy * (0.6 + 0.15 * Math.sin(idle * 6)));
      glow.intensity = busy * 1.6;

      const emerge = span(t, 2.0, 2.9);
      const ci = chefAt(t);
      let pos = ci.p;
      if (t < 2.9) pos = PORTAL.clone().lerp(V(0, 0.12, -0.35), ease(emerge)).add(V(0, Math.sin(emerge * Math.PI) * 0.2, 0));
      chef.g.visible = t >= 2.0;
      chef.g.position.copy(pos);
      chef.g.scale.setScalar(Math.max(0.001, 0.55 * back(emerge)));
      chef.g.rotation.y = ci.moving ? ci.dir * 0.5 : Math.sin(idle * 0.8) * 0.15;
      if (t < 2.9) chef.g.rotation.y = Math.sin(emerge * Math.PI) * 0.6;
      const air = ci.moving ? Math.sin(ci.k * Math.PI) : 0;
      chef.legs[0].rotation.x = -air * 0.6;
      chef.legs[1].rotation.x = air * 0.4;
      let la = 0.25, ra = -0.25, lx = 0, rx = 0;
      if (ci.moving || (t > 2 && t < 2.9)) { la = 0.9; ra = -0.9; }
      const cheer = Math.max(span(t, 4.4, 4.6) * (1 - span(t, 5.0, 5.2)), span(t, 5.6, 5.8) * (1 - span(t, 6.1, 6.3)));
      if (cheer > 0) { la = 0.25 + cheer * 2.3; ra = -0.25 - cheer * 2.3; }
      const chopping = t > 6.9 && t < 8.8;
      knife.visible = t > 6.7 && t < 9.4;
      if (chopping) { rx = -1.1 - Math.abs(Math.sin(idle * 9)) * 0.9; ra = -0.15; lx = -0.8; la = 0.1; }
      const party = span(t, 11.4, 11.7);
      if (t > 11.4) {
        chef.g.position.y += Math.abs(Math.sin(idle * 5.5)) * 0.2 * party;
        la = 0.25 + party * (2.6 - Math.abs(Math.sin(idle * 4)) * 0.6);
        ra = -0.25 - party * (2.6 - Math.abs(Math.sin(idle * 4 + 1)) * 0.6);
        chef.g.rotation.y = 0.35;
      }
      chef.L.rotation.set(lx, 0, la);
      chef.R.rotation.set(rx, 0, ra);
      chef.torso.rotation.x = chopping ? 0.18 : 0;
      chef.head.rotation.x = chopping ? 0.35 : t > 3.6 && t < 6.3 ? -0.15 : 0;
      chef.head.rotation.y = t > 3.9 && t < 6.3 ? Math.sin(t * 2.5) * 0.4 : 0;
      const blink = idle % 3.1 < 0.12 ? 0.15 : 1;
      chef.eyes.forEach((e) => (e.scale.y = blink));
      chef.mouth.scale.set(1, cheer > 0.5 || t > 11.4 ? 1.2 : 0.6, 0.4);
      chef.hat.scale.y = 1 + air * 0.15;

      flyOut(tomato, t, 3.9, 4.5, V(-1.45, 0.27, 1.05), 1.1, 1, 5);
      const onionK = flyOut(onion, t, 4.2, 4.85, V(-2.15, 0.28, 1.0), 1.3, 1, 4);
      const cut = span(t, 7.0, 8.7);
      const nSlices = Math.floor(cut * 6.99);
      if (onionK >= 1) {
        const left = 1 - cut;
        onion.scale.set(Math.max(0.001, left), 0.9 * Math.max(0.15, left), Math.max(0.001, left));
        onion.visible = left > 0.05;
        onion.position.x = -2.15 + cut * 0.35;
        onion.rotation.set(0, 0, 0);
      }
      slices.forEach((s, i) => {
        s.visible = i < nSlices;
        at(s, -2.45 + i * 0.12, 0.13, 1.02);
        const pop = span(t, 7.0 + (i + 1) * 0.28, 7.2 + (i + 1) * 0.28);
        s.position.y = 0.13 + Math.sin(pop * Math.PI) * 0.12;
      });

      const potK = flyOut(pot, t, 4.7, 5.4, V(1.95, 0.12, 0.75), 1.4, 1, 0.01);
      if (potK > 0 && potK < 1) pot.rotation.set(0, potK * 6, Math.sin(potK * 9) * 0.2);
      else pot.rotation.set(0, 0, 0);
      flame.material.opacity = span(t, 5.4, 5.7) * (0.75 + 0.2 * Math.sin(idle * 20));
      lambs.forEach((l, i) => {
        const t0 = 5.4 + i * 0.25;
        const k = flyOut(l, t, t0, t0 + 0.6, V(1.95 + (i - 1) * 0.12, 0.6, 0.75), 1.0, 1, 6);
        if (k >= 1) {
          l.visible = t < t0 + 0.75;
          l.position.y = 0.6 - span(t, t0 + 0.6, t0 + 0.75) * 0.25;
        }
      });
      steam.forEach((s, i) => {
        const on = span(t, 6.0, 6.6);
        const k = (idle * 0.45 + i / 6) % 1;
        s.visible = on > 0;
        s.position.y = 0.55 + k * 1.2;
        s.position.x = (i % 3 - 1) * 0.15 + Math.sin(k * 6 + i) * 0.08;
        s.scale.setScalar(0.5 + k * 1.3);
        s.material.opacity = on * 0.5 * (1 - k);
      });

      const trK = flyOut(tray, t, 9.8, 11.1, V(0.35, 0, 1.45), 1.6, 1, 0.01);
      tray.rotation.set(0, trK > 0 && trK < 1 ? trK * Math.PI * 2 : 0, 0);

      const bk = span(t, 12.5, 13.2);
      badge.visible = bk > 0;
      badge.scale.setScalar(Math.max(0.001, back(bk) * 0.9));
      badge.position.set(0, 2.05 + Math.sin(idle * 2) * 0.06, -1.1);
      badge.rotation.y = (1 - bk) * Math.PI * 3 + Math.sin(idle * 1.5) * 0.25;
      const showConfetti = t > 11.2;
      confetti.forEach((c) => {
        const d = c.userData;
        c.visible = showConfetti;
        if (!showConfetti) return;
        const k = idle + d.o;
        c.position.set(d.x + Math.sin(k * 2 + d.r) * 0.3, 4.6 - ((k * d.s * 1.1) % 5), d.z);
        c.rotation.set(k * 3 + d.r, k * 2, k * 4);
      });

      renderer.render(scene, camera);
    }

    /* ---------- loop ---------- */
    let raf = 0;
    let last = performance.now();
    let idle = 0;
    let intro = 0;
    let story = 0;
    let visible = true;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const still = reduce.matches;
      const moving = playingRef.current && !still;
      if (moving) idle += dt;
      intro = still ? INTRO_END : Math.min(INTRO_END, intro + (moving ? dt : 0));
      const scrolled = Math.min(1, Math.max(0, (stageRef?.current ?? 0) / LAST_STAGE));
      // the opening plays by itself; scrolling plays the rest of the lesson
      const target = intro < INTRO_END && scrolled < 0.02 ? intro : INTRO_END + scrolled * (STORY_END - INTRO_END);
      story = still || target <= INTRO_END ? target : story + (target - story) * Math.min(1, dt * 5);
      draw(story, idle);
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
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      tex.dispose();
      renderer.dispose();
    };
  }, [stageRef]);

  return <canvas ref={canvasRef} className="home-hero__scene" />;
}
