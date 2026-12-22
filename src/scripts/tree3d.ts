// 「真空技術の木」3D版。
// モデルとアニメーション（つぼみ・じょうろ・幹・枝・葉・木の実のひな形）は Blender でつくったもの
// （tools/tree3d/build_tree.py → public/models/vacuum-tree.glb）。
// ここでは、それを読みこんで再生し、木の実をデータどおりに並べて、回転やタップを受けつける。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

interface FruitData {
  name: string;
  href: string | null;
}
interface BranchData {
  name: string;
  field: string | null;
  fruits: FruitData[];
}
interface TreeData {
  model: string;
  sounds: string;
  pressure: string;
  branches: BranchData[];
}

// 演出のタイミング（秒）。Blender 側のフレーム（24fps）とそろえてある
const T_WATER = 28 / 24; // 水をかけはじめる
const T_WATER_LEN = 36 / 24;
const T_ZOOM = 72 / 24; // 木が伸びはじめ、カメラが引きはじめる
const T_ZOOM_LEN = 3.4;
const T_CLIP_END = 156 / 24;
const T_LABELS = 6.0;
const T_POP = 6.4; // 実がなりはじめる
const POP_GAP = 0.11;

const BUD_VIEW = { pos: new THREE.Vector3(2.6, 1.8, 4.0), target: new THREE.Vector3(0.3, 0.9, 0) };
const TREE_VIEW = { pos: new THREE.Vector3(13.6, 10.6, 17.2), target: new THREE.Vector3(0, 6.6, 0) };

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function startTree3d(root: HTMLElement) {
  const data: TreeData = JSON.parse(root.dataset.tree!);
  const host = root.querySelector<HTMLDivElement>('.stage3d')!;
  const hint = root.querySelector<HTMLElement>('.hint3d')!;
  const help = root.querySelector<HTMLElement>('.help3d')!;
  const skipBtn = root.querySelector<HTMLButtonElement>('.skip3d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 描画の準備 ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';

  const labels = new CSS2DRenderer();
  labels.domElement.style.position = 'absolute';
  labels.domElement.style.inset = '0';
  labels.domElement.style.pointerEvents = 'none';
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.copy(BUD_VIEW.pos);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a60, 1.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sun.position.set(2.5, 20, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  scene.add(sun);
  // 地面はつくらず、影だけをページの背景に落とす
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.09 }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(BUD_VIEW.target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 6;
  controls.maxDistance = 40;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.5;
  controls.rotateSpeed = 0.7;
  controls.autoRotateSpeed = 0.8;
  controls.enabled = false;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    help.classList.add('gone');
  });

  let viewScale = 1;
  const treePos = () => TREE_VIEW.pos.clone().sub(TREE_VIEW.target).multiplyScalar(viewScale).add(TREE_VIEW.target);
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // 縦長の画面（スマホ）では、木全体が入るように遠くから見る
    const a = w / h;
    viewScale = a < 1.05 ? Math.min(1.8, 0.98 / a) : 1;
    controls.maxDistance = 40 * viewScale;
  };
  new ResizeObserver(resize).observe(host);
  resize();

  // ---- 効果音（public/sounds/ に water.mp3・pon.mp3 があれば使い、なければつくる） ----
  let ctx: AudioContext | null = null;
  const buffers: Record<string, AudioBuffer | null> = {};
  const loadSound = async (name: string) => {
    try {
      const r = await fetch(`${data.sounds}${name}.mp3`);
      if (!r.ok) throw 0;
      buffers[name] = await ctx!.decodeAudioData(await r.arrayBuffer());
    } catch {
      buffers[name] = null;
    }
  };
  const playFile = (name: string, rate = 1, vol = 1) => {
    const buf = buffers[name];
    if (!ctx || !buf) return false;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    g.gain.value = vol;
    src.connect(g).connect(ctx.destination);
    src.start();
    return true;
  };
  const pon = (k: number) => {
    const rate = 0.9 + ((k * 7) % 5) * 0.06;
    if (playFile('pon', rate, 0.8) || !ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(420 * rate, t);
    o.frequency.exponentialRampToValueAtTime(900 * rate, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.18);
  };
  const water = (sec: number) => {
    if (playFile('water', 1, 0.9) || !ctx) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 900));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2400;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.25);
    g.gain.setValueAtTime(0.18, t + sec - 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t);
  };

  // ---- 状態 ----
  type Stage = 'loading' | 'bud' | 'play' | 'done';
  let stage: Stage = 'loading';
  let t0 = 0; // 再生を始めた時刻
  let mixer: THREE.AnimationMixer | null = null;
  let actions: THREE.AnimationAction[] = [];
  let bud: THREE.Object3D | null = null;
  let trunk: THREE.Object3D | null = null;
  const fruits: {
    obj: THREE.Object3D;
    twig: THREE.Object3D;
    label: CSS2DObject;
    data: FruitData;
    popAt: number;
    popped: boolean;
    base: THREE.Quaternion;
  }[] = [];
  const otherLabels: CSS2DObject[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9, flatShading: true });
  const hitGeo = new THREE.SphereGeometry(0.62, 8, 6);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  let swayStart = -1;
  let popCount = 0;

  const makeLabel = (text: string, cls: string, href: string | null, pos: THREE.Vector3) => {
    const el = document.createElement(href ? 'a' : 'span');
    el.className = `lbl3d ${cls}`;
    el.textContent = text;
    if (href) (el as HTMLAnchorElement).href = href;
    el.style.opacity = '0';
    const o = new CSS2DObject(el);
    o.position.copy(pos);
    scene.add(o);
    return o;
  };

  // ---- モデルを読む ----
  new GLTFLoader().load(data.model, (gltf) => {
    const model = gltf.scene;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    scene.add(model);
    bud = model.getObjectByName('Bud') ?? null;
    trunk = model.getObjectByName('Trunk') ?? null;

    mixer = new THREE.AnimationMixer(model);
    // Blender の動き（オブジェクトごとに1本ずつ）をまとめて同時に再生する
    actions = gltf.animations.map((clip) => {
      const a = mixer!.clipAction(clip);
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.play();
      return a;
    });
    mixer.setTime(0);
    actions.forEach((a) => (a.paused = true));

    // 木の実を並べる：Blender が書き出した枝の中心線（Tip0〜11 の path）にそって、枝の下にぶら下げる
    const ripeTpl = model.getObjectByName('FruitRipe')!;
    const soonTpl = model.getObjectByName('FruitUnripe')!;
    ripeTpl.visible = soonTpl.visible = false;
    let k = 0;
    data.branches.forEach((b, i) => {
      const tip = model.getObjectByName(`Tip${i}`);
      if (!tip) return;
      // Blender（Z が上）→ three.js（Y が上）
      const path: THREE.Vector3[] = ((tip.userData.path as number[][]) ?? []).map(([x, y, z]) => new THREE.Vector3(x, z, -y));
      if (!path.length) return;
      const tipPos = tip.getWorldPosition(new THREE.Vector3());
      const d = tip.userData.dir as number[];
      const dir = new THREE.Vector3(d[0], 0, -d[1]).normalize();
      const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
      const m = b.fruits.length;
      b.fruits.forEach((f, j) => {
        // 枝にそって根元側から先へ。左右の位置（列）と高さ（段）は枝ごとにばらして、
        // 正面から見ても横から見ても、実と名札が重ならないようにする
        const t = 0.15 + 0.85 * ((j + 0.5) / m);
        const at = path[Math.min(path.length - 1, Math.round(t * (path.length - 1)))].clone();
        const col = (j * 3 + i) % m; // 左右の並び順
        const x = (col - (m - 1) / 2) * 1.15 + rnd() * 0.2;
        const drop = 0.2 + (col % 3) * 0.75 + rnd() * 0.15;
        const hangAt = at.clone().addScaledVector(side, x).add(new THREE.Vector3(0, -drop, 0));
        // 小枝（枝から実の柄まで）
        const len = at.distanceTo(hangAt);
        const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, len, 5), twigMat);
        twig.position.copy(at).add(hangAt).multiplyScalar(0.5);
        twig.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hangAt.clone().sub(at).normalize());
        twig.castShadow = true;
        twig.scale.setScalar(0.0001);
        model.add(twig);
        const hang = new THREE.Group();
        hang.position.copy(hangAt);
        hang.rotation.y = j * 1.3 + i;
        model.add(hang);
        const obj = (f.href ? ripeTpl : soonTpl).clone();
        obj.visible = true;
        obj.position.set(0, 0, 0);
        obj.rotation.set(0, 0, 0);
        obj.scale.setScalar(0.0001);
        obj.userData.fruit = fruits.length;
        // タップしやすいように、見えない大きめの当たり判定をつける
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.set(0, -0.75, 0);
        obj.add(hit);
        hang.add(obj);
        const label = makeLabel(f.name, f.href ? 'fruit' : 'fruit soon', f.href, hangAt.clone().add(new THREE.Vector3(0, -1.45, 0)));
        fruits.push({ obj, twig, label, data: f, popAt: T_POP + k * POP_GAP, popped: false, base: obj.quaternion.clone() });
        k++;
      });
      const bl = makeLabel(b.name, b.field ? 'branch linked' : 'branch', b.field, tipPos.clone().add(new THREE.Vector3(0, 1.75, 0)));
      otherLabels.push(bl);
    });
    otherLabels.push(makeLabel('幹：圧力の世界 →', 'trunk', data.pressure, new THREE.Vector3(0, 2.6, 0)));

    stage = 'bud';
    if (reduced) finish();
  });

  // ---- 流れ ----
  const start = () => {
    if (stage !== 'bud') return;
    stage = 'play';
    hint.classList.add('gone');
    ctx = ctx ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    ctx.resume();
    loadSound('water');
    loadSound('pon');
    actions.forEach((a) => (a.paused = false));
    t0 = performance.now() / 1000;
    setTimeout(() => stage === 'play' && water(T_WATER_LEN + 0.2), T_WATER * 1000);
  };

  const setLabelsVisible = (on: boolean) => {
    otherLabels.forEach((l) => (l.element.style.opacity = on ? '1' : '0'));
  };

  function finish() {
    if (stage === 'done') return;
    stage = 'done';
    hint.classList.add('gone');
    if (mixer) {
      actions.forEach((a) => (a.paused = false));
      mixer.setTime(T_CLIP_END + 0.1);
    }
    camera.position.copy(treePos());
    controls.target.copy(TREE_VIEW.target);
    fruits.forEach((f) => {
      f.popped = true;
      f.obj.scale.setScalar(1);
      f.twig.scale.setScalar(1);
    });
    setLabelsVisible(true);
    skipBtn.hidden = true;
    controls.enabled = true;
    controls.autoRotate = !reduced;
    help.hidden = false;
    swayStart = performance.now() / 1000;
    setTimeout(() => help.classList.add('gone'), 6000);
  }

  // ---- 入力：つぼみ、木の実のタップ ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down: { x: number; y: number } | null = null;
  const pick = (ev: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(
      fruits.map((f) => f.obj).concat(trunk ? [trunk] : []),
      true,
    );
    if (!hits.length) return null;
    let o: THREE.Object3D | null = hits[0].object;
    while (o && o.userData.fruit === undefined && o !== trunk) o = o.parent;
    return o;
  };
  renderer.domElement.addEventListener('pointerdown', (ev) => (down = { x: ev.clientX, y: ev.clientY }));
  renderer.domElement.addEventListener('pointerup', (ev) => {
    if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 8) return;
    down = null;
    if (stage === 'bud') return start(); // つぼみの段階は、どこをタップしても水やり
    if (stage !== 'done') return; // 実がそろうまでは押せない
    const o = pick(ev);
    if (!o) return;
    if (o === trunk) {
      location.href = data.pressure;
      return;
    }
    const f = fruits[o.userData.fruit];
    if (f.data.href) location.href = f.data.href;
    else {
      // 準備中の実は、名前を少し強調するだけ
      f.label.element.textContent = `${f.data.name}（準備中）`;
      setTimeout(() => (f.label.element.textContent = f.data.name), 1800);
    }
  });
  renderer.domElement.addEventListener('pointermove', (ev) => {
    if (stage !== 'done') {
      renderer.domElement.style.cursor = stage === 'bud' ? 'pointer' : 'default';
      return;
    }
    const o = pick(ev);
    renderer.domElement.style.cursor = o && (o === trunk || fruits[o.userData.fruit]?.data.href) ? 'pointer' : 'grab';
  });
  skipBtn.addEventListener('click', () => {
    if (stage === 'loading') return;
    finish();
  });

  // ---- 毎フレーム ----
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const flat = new THREE.Vector3();
  const swayQ = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const now = performance.now() / 1000;

    if (stage === 'bud' && bud) {
      // つぼみが「押してね」と、ゆっくりふくらむ
      bud.scale.setScalar(1 + 0.06 * Math.sin(now * 3.6));
    }

    if (stage === 'play' && mixer) {
      const t = now - t0;
      mixer.update(dt);
      // カメラ：つぼみのアップから、木全体へ引いていく
      const p = ease((t - T_ZOOM) / T_ZOOM_LEN);
      camera.position.lerpVectors(BUD_VIEW.pos, treePos(), p);
      controls.target.lerpVectors(BUD_VIEW.target, TREE_VIEW.target, p);
      if (t > T_LABELS) setLabelsVisible(true);
      // 実が次々に
      fruits.forEach((f, k) => {
        if (!f.popped && t >= f.popAt) {
          f.popped = true;
          pon(k);
        }
      });
      if (fruits.length && t > fruits[fruits.length - 1].popAt + 0.5) finish();
      else if (!fruits.length && t > T_CLIP_END) finish();
    }

    // 実がポンと出る大きさ（はずむ）
    if (stage === 'play') {
      const t = now - t0;
      fruits.forEach((f) => {
        if (!f.popped) return;
        const u = Math.min(1, (t - f.popAt) / 0.35);
        const s = u < 0.6 ? (u / 0.6) * 1.3 : 1.3 - 0.3 * ((u - 0.6) / 0.4);
        f.obj.scale.setScalar(Math.max(0.0001, s));
        f.twig.scale.setScalar(Math.max(0.0001, Math.min(1, u * 2)));
        f.label.element.style.opacity = u > 0.5 ? '1' : '0';
      });
    }

    // そろったら、ひと揺れ
    if (stage === 'done' && swayStart > 0) {
      const u = (now - swayStart) / 0.9;
      fruits.forEach((f, k) => {
        const a = u >= 1 ? 0 : Math.sin(u * Math.PI * 3) * (1 - u) * 0.35 * (k % 2 ? 1 : -1);
        swayQ.setFromAxisAngle(zAxis, a);
        f.obj.quaternion.copy(f.base).multiply(swayQ);
      });
      if (u >= 1) swayStart = -1;
    }

    if (stage === 'done') controls.update();
    else camera.lookAt(controls.target);

    // 木の向こう側に回った名札は薄くして、押せないようにする
    camera.getWorldDirection(camDir);
    const showAll = stage === 'done' || stage === 'play';
    const fade = (o: CSS2DObject, popped: boolean, limit = 0.15) => {
      if (!showAll || !popped) return;
      tmp.set(o.position.x, 0, o.position.z);
      flat.set(camDir.x, 0, camDir.z).normalize();
      const facing = tmp.lengthSq() < 0.5 ? 1 : -tmp.normalize().dot(flat);
      const back = facing < limit;
      o.element.style.opacity = back ? '0' : '1';
      o.element.classList.toggle('live', stage === 'done' && !back && !!(o.element as HTMLAnchorElement).href);
    };
    fruits.forEach((f) => fade(f.label, f.popped && (stage === 'done' || f.obj.scale.x > 0.6), 0.2));
    if (stage === 'done' || (stage === 'play' && now - t0 > T_LABELS)) otherLabels.forEach((l) => fade(l, true));

    // 名札どうしが重なったら、手前のものだけ残す（木の実の名札を優先）
    if (showAll) {
      const r = renderer.domElement.getBoundingClientRect();
      const boxes: number[][] = [];
      const items = fruits.map((f) => f.label).concat(otherLabels)
        .map((o, n) => ({ o, n }))
        .filter(({ o }) => o.element.style.opacity === '1')
        .map(({ o, n }) => ({ o, n, z: tmp.copy(o.position).project(camera).z, x: (tmp.x + 1) * r.width / 2, y: (1 - tmp.y) * r.height / 2 }))
        .sort((a, b) => a.n < fruits.length === b.n < fruits.length ? a.z - b.z : a.n < fruits.length ? -1 : 1);
      // 重なるときは、上下に少しずらして空いている場所をさがす。どこにも入らなければ隠す
      const shifts = [0, 1, -1, 2, -2];
      for (const it of items) {
        const el = it.o.element;
        const w = (el.offsetWidth || 60) / 2 + 3, h = (el.offsetHeight || 20) / 2 + 2;
        let placed = false;
        for (const sh of it.n < fruits.length ? shifts : [0]) {
          const dy = sh * (h * 2 + 1);
          const bx = [it.x - w, it.y + dy - h, it.x + w, it.y + dy + h];
          if (!boxes.some((q) => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) {
            boxes.push(bx);
            el.style.marginTop = `${dy}px`;
            placed = true;
            break;
          }
        }
        if (!placed) {
          el.style.opacity = '0';
          el.classList.remove('live');
        }
      }
    }

    renderer.render(scene, camera);
    labels.render(scene, camera);
  });
}
