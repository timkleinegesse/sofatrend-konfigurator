/* ==========================================================================
   sofatrend - Planer: 3D-Szene (three.js, lokal gebuendelt).
   Elemente entstehen parametrisch aus gerundeten Quadern anhand der Masse in
   assets/data/planer.js. Spaeter koennen hier GLB-Modelle je Element
   eingehaengt werden; die Schnittstelle bleibt: setze(anordnung, zustand,
   daten, stoffBildUrl).

   erzeugeSzene(container, opts) -> { setze, blick, setzeMasse, dispose, canvas }
   Masse in cm, Szene in Metern (S = 0.01).
   ========================================================================== */

import * as T from './vendor/three.min.js';

const S = 0.01;
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];   /* Laufrichtung je Drehung (siehe planer-modell.js) */
const KEDER = 5;           /* Abstand der Kedernaht zur Sitzoberkante (Sitzpolster darueber) */
const FUSS_RAND = 10;      /* Fuesse von der Aussenkante nach innen */
const MUSTER_CM = 18;      /* Breite in cm, die ein Musterfoto auf dem Stoff abdeckt */

/* Studio: warmes Off-White wie die Website, Boden geht im Nebel in den Hintergrund ueber */
/* Studio-Buehne: neutraler Grauverlauf, oben hell, unten mittelgrau. Neutral (R=G=B),
   damit die Stofffarbe keinen Farbstich bekommt; unten dunkler, damit auch helle
   Stoffe eine Kante haben und der Schatten den Koerper auf den Boden stellt. */
const RAUM = { oben: '#ececec', unten: '#c6c6c6', schatten: 0.3 };

function verlaufTextur() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, RAUM.oben);
  g.addColorStop(1, RAUM.unten);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  return tex;
}

export function webglVerfuegbar() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

export function erzeugeSzene(container, opts = {}) {
  if (!webglVerfuegbar()) {
    return null;
  }
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  /* Neutrales Tonemapping (Khronos PBR Neutral): Stofffarben bleiben farbtreu,
     ACES Filmic wuerde Saettigung und Helligkeit verschieben */
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.className = 'pl-canvas';
  container.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = verlaufTextur();
  /* Studio-Umgebung fuer weiche Reflexe und Fuellicht */
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();

  const camera = new T.PerspectiveCamera(30, 4 / 3, 0.1, 40);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 0.7;
  controls.maxDistance = 10;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.target.set(0, 0.35, 0);

  /* Boden: reiner Schattenfaenger, der Verlauf scheint durch (kein Horizont) */
  const boden = new T.Mesh(new T.PlaneGeometry(40, 40),
    new T.ShadowMaterial({ opacity: RAUM.schatten }));
  boden.rotation.x = -Math.PI / 2;
  boden.receiveShadow = true;
  scene.add(boden);

  /* Licht: weiches Tageslicht von vorne links, Himmel/Boden-Aufhellung */
  /* Neutralweisses Licht: keine Farbverfaelschung des Stoffs */
  scene.add(new T.HemisphereLight(0xffffff, 0xd9d9d9, 0.7));
  const sonne = new T.DirectionalLight(0xffffff, 1.5);
  sonne.position.set(-3.5, 5.5, 4.5);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048);
  sonne.shadow.radius = 10;
  sonne.shadow.bias = -0.0004;
  sonne.shadow.normalBias = 0.02;
  const sc = sonne.shadow.camera;
  sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.near = 1; sc.far = 20;
  scene.add(sonne);
  const fuell = new T.DirectionalLight(0xffffff, 0.35);
  fuell.position.set(4, 3, -2);
  scene.add(fuell);

  const sofa = new T.Group();
  scene.add(sofa);

  /* Masslinien (Abmessungen) als duenne Quader + HTML-Beschriftungen,
     die je Bild auf die Flaeche projiziert werden */
  const masse = new T.Group();
  masse.visible = false;
  scene.add(masse);
  const labelEbene = document.createElement('div');
  labelEbene.className = 'pl-labels';
  labelEbene.setAttribute('aria-hidden', 'true');
  container.appendChild(labelEbene);
  let labels = [];   /* { el, pos: Vector3 } */
  const massMat = new T.MeshBasicMaterial({ color: 0x1d1913 });

  function massLinie(a, b) {
    const d = new T.Vector3().subVectors(b, a);
    const l = d.length();
    const g = new T.BoxGeometry(l, 0.006, 0.006);
    const m = new T.Mesh(g, massMat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.rotation.y = -Math.atan2(d.z, d.x);
    masse.add(m);
    /* Endmarken */
    [a, b].forEach(p => {
      const e = new T.Mesh(new T.BoxGeometry(0.006, 0.006, 0.09), massMat);
      e.position.copy(p);
      e.rotation.y = -Math.atan2(d.z, d.x);
      masse.add(e);
    });
  }
  function massLabel(text, pos, klein) {
    const el = document.createElement('span');
    el.className = 'pl-label' + (klein ? ' pl-label--klein' : '');
    el.textContent = text;
    labelEbene.appendChild(el);
    labels.push({ el, pos });
  }
  function masseLeeren() {
    while (masse.children.length) {
      const c = masse.children[0];
      if (c.geometry) c.geometry.dispose();
      masse.remove(c);
    }
    labels.forEach(l => l.el.remove());
    labels = [];
  }
  function labelsSetzen() {
    if (!masse.visible || !labels.length) { labelEbene.hidden = true; return; }
    labelEbene.hidden = false;
    const w = container.clientWidth, h = container.clientHeight;
    const v = new T.Vector3();
    labels.forEach(l => {
      v.copy(l.pos).project(camera);
      const sichtbar = v.z < 1;
      l.el.style.display = sichtbar ? '' : 'none';
      /* Bewegung per Transformation statt left/top: vermeidet in Safari stehenbleibende
         Rahmenreste (Geisterstriche) beim Drehen. Zentrierung bleibt ueber translate(-50%,-50%). */
      const x = Math.round((v.x + 1) / 2 * w), y = Math.round((1 - v.y) / 2 * h);
      l.el.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -50%)';
    });
  }
  /* Punkt in lokalen Element-cm (x nach rechts, z nach vorn) -> Szene (m, Mitte der Garnitur) */
  function weltPunkt(teil, anordnung, lx, lz, y) {
    const d = DIR[teil.drehung], r = DIR[(teil.drehung + 1) % 4];
    const wx = teil.x + d[0] * lx + r[0] * lz, wz = teil.z + d[1] * lx + r[1] * lz;
    return new T.Vector3((wx - anordnung.gesamtBreite / 2) * S, y, (wz - anordnung.gesamtTiefe / 2) * S);
  }
  function masseBauen(anordnung) {
    masseLeeren();
    const b = anordnung.gesamtBreite, t = anordnung.gesamtTiefe, h = anordnung.gesamtHoehe || 0;
    if (!b) return;
    const y = 0.012, nah = 0.09, fern = 0.3;
    const x0 = -b / 2 * S, x1 = b / 2 * S, z0 = -t / 2 * S, z1 = t / 2 * S;
    const mehrere = anordnung.teile.length > 1;
    /* Elementbreiten dicht am Moebel, entlang der Vorderkante jedes Elements
       (bei gedrehten Elementen entsprechend an deren Seite) */
    if (mehrere) {
      anordnung.teile.forEach(teil => {
        const a = weltPunkt(teil, anordnung, 0, teil.tiefe + nah / S, y);
        const e = weltPunkt(teil, anordnung, teil.breite, teil.tiefe + nah / S, y);
        massLinie(a, e);
        massLabel(teil.breite, a.clone().add(e).multiplyScalar(0.5), true);
      });
    }
    /* Gesamtbreite weiter vorne */
    const zb = z1 + (mehrere ? fern : nah);
    massLinie(new T.Vector3(x0, y, zb), new T.Vector3(x1, y, zb));
    massLabel(b + ' cm', new T.Vector3(0, y, zb));
    /* Gesamttiefe rechts */
    massLinie(new T.Vector3(x1 + nah * 1.6, y, z0), new T.Vector3(x1 + nah * 1.6, y, z1));
    massLabel(t + ' cm', new T.Vector3(x1 + nah * 1.6, y, 0));
    /* Gesamthoehe: senkrecht links neben dem Moebel, an der vorderen Ecke */
    if (h) {
      const hx = x0 - nah * 1.2, hz = z1 + nah;
      massLinieSenkrecht(new T.Vector3(hx, 0, hz), h * S);
      massLabel(h + ' cm', new T.Vector3(hx, h * S / 2, hz));
    }
  }
  function massLinieSenkrecht(a, laenge) {
    const m = new T.Mesh(new T.BoxGeometry(0.006, laenge, 0.006), massMat);
    m.position.copy(a); m.position.y += laenge / 2;
    masse.add(m);
    [0, laenge].forEach(dy => {
      const e = new T.Mesh(new T.BoxGeometry(0.09, 0.006, 0.006), massMat);
      e.position.copy(a); e.position.y += dy;
      e.rotation.y = -Math.PI / 4;
      masse.add(e);
    });
  }
  function setzeMasse(an) {
    masse.visible = !!an;
    labelsSetzen();
    anfordern();
  }

  /* Texturen */
  const loader = new T.TextureLoader();
  const texturen = new Map();
  let aktuelleTextur = null;
  let ladeToken = 0;

  /* Mittelfarbe des Musterfotos (fuer Keder und Glanz). Nur drawImage und
     getImageData, das kann jeder Browser, auch Safari ohne Canvas-Filter.
     Die Musterfotos selbst sind offline begradigt und kachelbar gemacht. */
  function mittelfarbe(img) {
    try {
      const n = 16;
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, n, n);
      const d = ctx.getImageData(0, 0, n, n).data;
      const m = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; }
      return m.map(v => v / (n * n));
    } catch (e) { return null; }
  }

  function ladeStoff(url) {
    if (texturen.has(url)) return Promise.resolve(texturen.get(url));
    return new Promise(resolve => {
      loader.load(url, tex => {
        tex.userData.mittel = mittelfarbe(tex.image);
        tex.needsUpdate = true;
        tex.wrapS = tex.wrapT = T.RepeatWrapping;   /* Fotos sind offline nahtlos kachelbar gemacht */
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        texturen.set(url, tex);
        resolve(tex);
      }, undefined, () => resolve(null));
    });
  }

  function stoffMaterial(tex, breiteCm, hoeheCm) {
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0,
      sheen: 0.35, sheenRoughness: 0.7, sheenColor: new T.Color(0xfff6ea), envMapIntensity: 0.8 });
    if (tex) {
      /* Glanz in der Stofffarbe, sonst werden dunkle Stoffe grau */
      const mittel = tex.userData && tex.userData.mittel;
      if (mittel) m.sheenColor.setRGB(mittel[0] / 255, mittel[1] / 255, mittel[2] / 255, T.SRGBColorSpace).multiplyScalar(1.3);
      else m.sheen = 0;   /* ohne bekannte Stofffarbe kein Glanz: weisser Glanz wuerde dunkle Stoffe aufhellen */
      const t = tex.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.max(1, breiteCm / MUSTER_CM), Math.max(1, hoeheCm / MUSTER_CM));
      m.map = t;
      m.bumpMap = t;
      m.bumpScale = 0.002;
    } else {
      m.color.set(0xb9b1a6);
    }
    return m;
  }

  /* Polsterkoerper aus Blender (assets/modelle/<modell>/<kuerzel>.glb), je Typ einmal geladen */
  const gltfLoader = new T.GLTFLoader();
  const modelle = new Map();        /* key -> Promise */
  const modelleFertig = new Map();  /* key -> geladene Szene oder null, sobald bekannt */
  function ladeModell(modellSlug, kuerzel) {
    const key = modellSlug + '/' + kuerzel;
    if (!modelle.has(key)) {
      modelle.set(key, new Promise(resolve => {
        gltfLoader.load(opts.modellPfad + modellSlug + '/' + kuerzel + '.glb',
          g => { modelleFertig.set(key, g.scene); resolve(g.scene); },
          undefined,
          () => { modelleFertig.set(key, null); resolve(null); });
      }));
    }
    return modelle.get(key);
  }

  /* Element aus GLB: Stoff auf die Polsterkoerper, Keder etwas dunkler, Fuesse parametrisch */
  function baueElementGlb(vorlage, e, z, modell, tex) {
    const g = baueUnterbau(e, z, modell);
    const unten = modell.fuss.hoehe;
    /* Keder ohne Muster in der Mittelfarbe des Stoffs, etwas heller (faengt Licht) */
    const kederMat = stoffMaterial(tex, 100, 100);
    kederMat.map = null;
    kederMat.bumpMap = null;
    const mittel = tex && tex.userData && tex.userData.mittel;
    if (mittel) kederMat.color.setRGB(mittel[0] / 255, mittel[1] / 255, mittel[2] / 255, T.SRGBColorSpace).multiplyScalar(1.08);
    else { kederMat.map = tex ? tex.clone() : null; if (kederMat.map) { kederMat.map.repeat.set(2, 2); kederMat.map.needsUpdate = true; } }   /* Notfall: Keder im Stoffmuster statt in einer Fremdfarbe */
    vorlage.traverse(o => {
      if (!o.isMesh) return;
      const mesh = new T.Mesh(o.geometry, null);
      mesh.userData.geteilt = true;
      if (o.name.startsWith('keder')) {
        mesh.material = kederMat;
      } else {
        /* UV der Blender-Koerper: 1 Einheit = 100 cm (Box-Projektion) */
        mesh.material = stoffMaterial(tex, 100, 100);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.copy(o.position);
      mesh.quaternion.copy(o.quaternion);
      mesh.scale.copy(o.scale);
      mesh.position.y += unten * S;
      g.add(mesh);
    });
    return g;
  }

  function quader(b, h, t, radius, mat) {
    const g = new T.RoundedBoxGeometry(b * S, h * S, t * S, 4, Math.min(radius, b / 2, h / 2, t / 2) * S);
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /* Polsterkoerper: gerundeter Quader, dessen Flaechen sich wie ein gefuelltes
     Kissen nach aussen woelben (woelbung in cm, Kanten bleiben an Ort). */
  function polster(b, h, t, radius, woelbung, mat) {
    const g = new T.RoundedBoxGeometry(b * S, h * S, t * S, 6, Math.min(radius, b / 2, h / 2, t / 2) * S);
    const p = g.attributes.position, n = g.attributes.normal;
    const halb = [b * S / 2, h * S / 2, t * S / 2];
    for (let i = 0; i < p.count; i++) {
      const c = [p.getX(i) / halb[0], p.getY(i) / halb[1], p.getZ(i) / halb[2]];
      const nn = [n.getX(i), n.getY(i), n.getZ(i)];
      let k = 0;
      for (let j = 1; j < 3; j++) if (Math.abs(nn[j]) > Math.abs(nn[k])) k = j;
      let d = woelbung * S;
      for (let j = 0; j < 3; j++) if (j !== k) d *= Math.max(0, 1 - Math.pow(Math.abs(c[j]), 2.5));
      p.setXYZ(i, p.getX(i) + nn[0] * d, p.getY(i) + nn[1] * d, p.getZ(i) + nn[2] * d);
    }
    glaetten(g);
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /* Normalen ueber zusammenfallende Punkte mitteln (Geometrie ist nicht indiziert) */
  function glaetten(g) {
    const p = g.attributes.position, n = g.attributes.normal;
    const summe = new Map(), schluessel = new Array(p.count);
    const key = i => Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), cb = new T.Vector3(), ab = new T.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      cb.subVectors(c, b); ab.subVectors(a, b); cb.cross(ab);
      for (let j = 0; j < 3; j++) {
        const k = key(i + j);
        schluessel[i + j] = k;
        const s = summe.get(k) || new T.Vector3();
        s.add(cb);
        summe.set(k, s);
      }
    }
    const v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.copy(summe.get(schluessel[i])).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    n.needsUpdate = true;
  }

  /* Ein Element: Ursprung links-hinten-unten (x rechts, z nach vorne).
     Modena nach den Renders: ein durchgehender Sitzblock mit Kedernaht knapp
     unter der Oberkante, darauf hinten eine niedrige, duenne Rueckenplatte,
     seitlich eine dicke Armlehne in Rueckenhoehe bis zum Boden. Beim
     Longchair reicht die Armlehne nur ueber die normale Tiefe. */
  /* Fuesse: kleine schwarze Metallfuesse (fuer GLB- und parametrische Koerper gleich) */
  function baueUnterbau(e, z, modell) {
    const g = new T.Group();
    const fuss = modell.fuss;
    const fh = fuss.hoehe;
    const armL = e.arm === 'links' || e.arm === 'beide' ? e.armBreite : 0;
    const armR = e.arm === 'rechts' || e.arm === 'beide' ? e.armBreite : 0;
    const mit = (mesh, x, y, zz) => { mesh.position.set(x * S, y * S, zz * S); g.add(mesh); return mesh; };

    const fussMat = new T.MeshStandardMaterial({ color: fuss.farbe, roughness: 0.6, metalness: 0.2 });
    const fr = 2.2;
    /* hinten unter den Aussenecken, vorne unter dem Sitzblock (beim Longchair endet die Armlehne vorher) */
    const armT = e.armTiefe || e.tiefe;
    const vorneL = armL && armT < e.tiefe ? armL + FUSS_RAND : FUSS_RAND;
    const vorneR = armR && armT < e.tiefe ? e.breite - armR - FUSS_RAND : e.breite - FUSS_RAND;
    const ecken = [[FUSS_RAND, FUSS_RAND], [e.breite - FUSS_RAND, FUSS_RAND], [vorneL, e.tiefe - FUSS_RAND], [vorneR, e.tiefe - FUSS_RAND]];
    if (e.breite > 150) ecken.push([e.breite / 2, FUSS_RAND], [e.breite / 2, e.tiefe - FUSS_RAND]);
    ecken.forEach(([fx, fz]) => {
      const f = new T.Mesh(new T.CylinderGeometry(fr * S, fr * S, fh * S, 16), fussMat);
      f.castShadow = true;
      mit(f, fx, fh / 2, fz);
    });
    return g;
  }

  /* Parametrischer Ersatz, falls kein GLB geladen werden kann */
  function baueElement(e, z, modell, tex) {
    const g = baueUnterbau(e, z, modell);
    const fh = modell.fuss.hoehe;
    const unten = fh;
    const sitzOben = fh + e.sitzhoehe;
    const armL = e.arm === 'links' || e.arm === 'beide' ? e.armBreite : 0;
    const armR = e.arm === 'rechts' || e.arm === 'beide' ? e.armBreite : 0;
    const sitzB = e.breite - armL - armR;
    const rd = modell.ruecken.dicke;
    const armT = e.armTiefe || e.tiefe;
    const mit = (mesh, x, y, zz) => { mesh.position.set(x * S, y * S, zz * S); g.add(mesh); return mesh; };

    /* Sitzblock: Unterteil bis zur Kedernaht, darauf das Sitzpolster mit leichtem Ueberstand */
    const blockH = sitzOben - KEDER - unten;
    mit(polster(sitzB - 0.6, blockH, e.tiefe - 0.6, 3, 0.8, stoffMaterial(tex, sitzB, blockH)),
        armL + sitzB / 2, unten + blockH / 2, e.tiefe / 2);
    const polsterH = KEDER + 2;
    mit(polster(sitzB + 1, polsterH, e.tiefe + 1, 3.5, 2.6, stoffMaterial(tex, sitzB, e.tiefe)),
        armL + sitzB / 2, sitzOben - polsterH / 2 + 1, e.tiefe / 2);
    /* Kedernaht: schmale Kante im Stoffton, etwas abgedunkelt, unter dem Polster */
    const kederMat = stoffMaterial(tex, 100, 100);
    kederMat.map = null; kederMat.bumpMap = null;
    const mittel = tex && tex.userData && tex.userData.mittel;
    if (mittel) kederMat.color.setRGB(mittel[0] / 255, mittel[1] / 255, mittel[2] / 255, T.SRGBColorSpace).multiplyScalar(1.08);
    else { kederMat.map = tex ? tex.clone() : null; if (kederMat.map) { kederMat.map.repeat.set(2, 2); kederMat.map.needsUpdate = true; } }   /* Notfall: Keder im Stoffmuster statt in einer Fremdfarbe */
    const naht = (b, t, x, zz) => mit(new T.Mesh(new T.BoxGeometry(b * S, 1.2 * S, t * S), kederMat), x, sitzOben - KEDER - 0.3, zz);
    naht(sitzB + 1.2, 1.2, armL + sitzB / 2, 0);
    naht(sitzB + 1.2, 1.2, armL + sitzB / 2, e.tiefe);
    naht(1.2, e.tiefe + 1.2, armL - 0.1, e.tiefe / 2);
    naht(1.2, e.tiefe + 1.2, armL + sitzB + 0.1, e.tiefe / 2);

    /* Rueckenplatte: niedrig, duenn, hinten buendig, seitlich eingerueckt */
    const [rx, rb] = e.ruecken;
    const rueckH = fh + e.hoehe - sitzOben + 2;
    mit(polster(rb, rueckH, rd, 4, 2.2, stoffMaterial(tex, rb, rueckH)),
        rx + rb / 2, sitzOben - 2 + rueckH / 2, rd / 2);
    /* Spitzecke: zweiter Ruecken an der rechten Seite */
    if (e.ecke) mit(polster(rd, rueckH, e.tiefe - rd, 4, 2.2, stoffMaterial(tex, e.tiefe, rueckH)),
                    e.breite - rd / 2, sitzOben - 2 + rueckH / 2, rd + (e.tiefe - rd) / 2);

    /* Armlehne: in Rueckenhoehe, bis zum Boden, beim Longchair nur auf der normalen Tiefe */
    const armH = fh + e.hoehe - unten;
    if (armL) mit(polster(armL, armH, armT, 5, 2.2, stoffMaterial(tex, armT, armH)), armL / 2, unten + armH / 2, armT / 2);
    if (armR) mit(polster(armR, armH, armT, 5, 2.2, stoffMaterial(tex, armT, armH)), e.breite - armR / 2, unten + armH / 2, armT / 2);

    return g;
  }

  function leeren(obj) {
    obj.traverse(o => {
      if (o.geometry && !o.userData.geteilt) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    while (obj.children.length) obj.remove(obj.children[0]);
  }

  let letzte = null;

  let bauToken = 0;
  /* Baut sofort mit dem, was da ist (parametrische Koerper fuer noch nicht
     geladene GLBs), und noch einmal, sobald alle GLBs geladen sind. So ist
     beim ersten Aufruf nie eine leere Buehne zu sehen. */
  function baue(anordnung, z, daten, tex) {
    const token = ++bauToken;
    const keys = anordnung.teile.map(teil => z.modell + '/' + (teil.element.modell || teil.kuerzel));
    const alleDa = keys.every(k => modelleFertig.has(k));
    if (!alleDa) {
      aufbauen(anordnung, z, daten, tex, keys.map(k => modelleFertig.get(k) || null));
      Promise.all(anordnung.teile.map(teil => ladeModell(z.modell, teil.element.modell || teil.kuerzel))).then(vorlagen => {
        if (token !== bauToken) return;
        aufbauen(anordnung, z, daten, tex, vorlagen);
      });
      return;
    }
    aufbauen(anordnung, z, daten, tex, keys.map(k => modelleFertig.get(k)));
  }

  function aufbauen(anordnung, z, daten, tex, vorlagen) {
    const modell = daten[z.modell];
    {
      leeren(sofa);
      const b = anordnung.gesamtBreite;
      const t = anordnung.gesamtTiefe;
      anordnung.teile.forEach((teil, i) => {
        const g = vorlagen[i] ? baueElementGlb(vorlagen[i], teil.element, z, modell, tex)
                              : baueElement(teil.element, z, modell, tex);
        /* Ursprung des Elements (linke hintere Ecke) und Drehung um 90 Grad je Richtungswechsel */
        g.position.set((teil.x - b / 2) * S, 0, (teil.z - t / 2) * S);
        g.rotation.y = -Math.PI / 2 * teil.drehung;
        sofa.add(g);
      });
      masseBauen(anordnung);
      zielHoehe = Math.min(0.45, 0.25 + b * S * 0.05);
      if (aktuellerBlick === 'nah') blick('nah', false);
      else controls.target.set(0, zielHoehe, 0);
      anfordern();
    }
  }

  function setze(anordnung, z, daten, stoffBildUrl) {
    letzte = { anordnung, z, daten };
    const token = ++ladeToken;
    const sofort = texturen.get(stoffBildUrl);
    if (sofort !== undefined) {
      aktuelleTextur = sofort;
      baue(anordnung, z, daten, sofort);
      return;
    }
    /* Geometrie sofort (mit alter/keiner Textur), Stoff nachladen */
    baue(anordnung, z, daten, aktuelleTextur);
    ladeStoff(stoffBildUrl).then(tex => {
      if (token !== ladeToken || !letzte) return;
      aktuelleTextur = tex;
      baue(letzte.anordnung, letzte.z, letzte.daten, tex);
    });
  }

  /* Blickwinkel */
  let zielHoehe = 0.35;
  let aktuellerBlick = 'perspektive';
  function blick(name, sanft) {
    aktuellerBlick = name;
    if (name === 'nah') {
      /* Nahansicht: vordere linke Ecke der Reihe, Stoff und Naht aus etwa einem Meter */
      const gb = letzte ? letzte.anordnung.gesamtBreite * S : 2.5;
      const gt = letzte ? letzte.anordnung.gesamtTiefe * S : 1.05;
      const ziel = new T.Vector3(-gb / 2 + 0.42, 0.45, gt / 2 - 0.38);
      const p = ziel.clone().add(new T.Vector3(0.62, 0.58, 1.12));
      controls.target.copy(ziel);
      kameraFahren(p, sanft);
      return;
    }
    controls.target.set(0, zielHoehe, 0);
    /* Abstand nach Breite und Tiefe der Reihe, damit auch tiefe Ecken ins Bild passen */
    const b = letzte ? Math.max(letzte.anordnung.gesamtBreite, letzte.anordnung.gesamtTiefe * 1.6) * S : 3;
    /* schmale Bilder (Tablet, Hochformat) brauchen mehr Abstand */
    const d = Math.max(2.4, b * 1.35 + 1.0) * abstandsFaktor();
    const ziel = controls.target;
    let p;
    if (name === 'front') p = new T.Vector3(0, 0.9, d);
    else if (name === 'oben') p = new T.Vector3(0.001, d * 1.1, 0.4);
    else p = new T.Vector3(d * 0.72, d * 0.42, d * 0.78);
    p.add(new T.Vector3(ziel.x, 0, ziel.z));
    kameraFahren(p, sanft);
  }

  function kameraFahren(p, sanft) {
    if (!sanft || !opts.animation) {
      camera.position.copy(p);
      controls.update();
      anfordern();
      return;
    }
    const start = camera.position.clone();
    const t0 = performance.now();
    const dauer = 550;
    function schritt(now) {
      const k = Math.min(1, (now - t0) / dauer);
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(start, p, e);
      controls.update();
      renderer.render(scene, camera);
      labelsSetzen();
      if (k < 1) requestAnimationFrame(schritt);
    }
    requestAnimationFrame(schritt);
  }

  /* Rendern nur bei Bedarf */
  let laeuft = false;
  function anfordern() {
    if (laeuft) return;
    laeuft = true;
    requestAnimationFrame(schleife);
  }
  function schleife() {
    const bewegt = controls.update();
    renderer.render(scene, camera);
    labelsSetzen();
    if (bewegt) requestAnimationFrame(schleife); else laeuft = false;
  }
  controls.addEventListener('change', anfordern);
  controls.addEventListener('start', anfordern);

  /* Abstandsfaktor fuer schmale Bilder; bei Drehung des Geraets wird der Abstand
     nachgezogen, ohne den gewaehlten Blickwinkel zu verlieren */
  const abstandsFaktor = () => Math.max(1, (4 / 3) / camera.aspect);
  let letzterFaktor = 1;
  function groesse() {
    const w = container.clientWidth || 800;
    const h = container.clientHeight || Math.round(w * 0.75);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    const f = abstandsFaktor();
    if (Math.abs(f - letzterFaktor) > 0.01) {
      camera.position.sub(controls.target).multiplyScalar(f / letzterFaktor).add(controls.target);
      controls.update();
    }
    letzterFaktor = f;
    anfordern();
  }
  const ro = new ResizeObserver(groesse);
  ro.observe(container);
  groesse();
  blick('perspektive', false);

  function dispose() {
    ro.disconnect();
    controls.dispose();
    leeren(sofa);
    texturen.forEach(t => t.dispose());
    masseLeeren();
    labelEbene.remove();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return { setze, blick, setzeMasse, dispose, canvas: renderer.domElement };
}
