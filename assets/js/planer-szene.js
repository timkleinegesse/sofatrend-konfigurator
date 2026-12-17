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
const KISSEN = 14;         /* Sitzkissen-Dicke */
const RUECKEN_TIEFE = 22;  /* Rueckenblock */
const RUECKENKISSEN = 10;  /* loses Rueckenkissen vor dem Block */
const MUSTER_CM = 18;      /* Breite in cm, die ein Musterfoto auf dem Stoff abdeckt */

const RAUM = {
  wand: 0xddd4c7, boden: 0xd6bf9f, teppich: 0xece5da
};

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
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.domElement.className = 'pl-canvas';
  container.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color(RAUM.wand);

  const camera = new T.PerspectiveCamera(30, 4 / 3, 0.1, 40);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 10;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.target.set(0, 0.35, 0);

  /* Raum */
  const boden = new T.Mesh(new T.PlaneGeometry(30, 30),
    new T.MeshStandardMaterial({ color: RAUM.boden, roughness: 0.9 }));
  boden.rotation.x = -Math.PI / 2;
  boden.receiveShadow = true;
  scene.add(boden);

  const teppich = new T.Mesh(new T.PlaneGeometry(1, 1),
    new T.MeshStandardMaterial({ color: RAUM.teppich, roughness: 1 }));
  teppich.rotation.x = -Math.PI / 2;
  teppich.position.y = 0.004;
  teppich.receiveShadow = true;
  scene.add(teppich);

  const wand = new T.Mesh(new T.PlaneGeometry(30, 8),
    new T.MeshStandardMaterial({ color: RAUM.wand, roughness: 1 }));
  wand.position.set(0, 4, -1.6);
  wand.receiveShadow = true;
  scene.add(wand);

  /* Licht: weiches Tageslicht von vorne links, Himmel/Boden-Aufhellung */
  scene.add(new T.HemisphereLight(0xfff6ea, 0xd2c0a6, 1.45));
  const sonne = new T.DirectionalLight(0xfff4e6, 2.0);
  sonne.position.set(-3.5, 5.5, 4.5);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048);
  sonne.shadow.radius = 6;
  sonne.shadow.bias = -0.0004;
  sonne.shadow.normalBias = 0.02;
  const sc = sonne.shadow.camera;
  sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.near = 1; sc.far = 20;
  scene.add(sonne);
  const fuell = new T.DirectionalLight(0xe8f0ff, 0.5);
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
      l.el.style.left = ((v.x + 1) / 2 * w) + 'px';
      l.el.style.top = ((1 - v.y) / 2 * h) + 'px';
    });
  }
  function masseBauen(anordnung) {
    masseLeeren();
    const b = anordnung.gesamtBreite, t = anordnung.gesamtTiefe;
    if (!b) return;
    const y = 0.012, nah = 0.09, fern = 0.3;
    const x0 = -b / 2 * S, x1 = b / 2 * S, z0 = -t / 2 * S, z1 = t / 2 * S;
    const mehrere = anordnung.teile.length > 1;
    /* Elementbreiten dicht am Moebel */
    if (mehrere) {
      anordnung.teile.forEach(teil => {
        const xa = (teil.x - b / 2) * S, xb = (teil.x + teil.breite - b / 2) * S;
        massLinie(new T.Vector3(xa, y, z1 + nah), new T.Vector3(xb, y, z1 + nah));
        massLabel(teil.breite, new T.Vector3((xa + xb) / 2, y, z1 + nah), true);
      });
    }
    /* Gesamtbreite weiter vorne */
    const zb = z1 + (mehrere ? fern : nah);
    massLinie(new T.Vector3(x0, y, zb), new T.Vector3(x1, y, zb));
    massLabel(b + ' cm', new T.Vector3(0, y, zb));
    /* Gesamttiefe rechts */
    massLinie(new T.Vector3(x1 + nah * 1.6, y, z0), new T.Vector3(x1 + nah * 1.6, y, z1));
    massLabel(t + ' cm', new T.Vector3(x1 + nah * 1.6, y, 0));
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

  /* Musterfotos haben einen Helligkeitsverlauf (Ausleuchtung beim Fotografieren).
     Damit die Kachelung nicht als Raster sichtbar wird, wird der Verlauf
     (Tiefpass ueber ein stark verkleinertes Bild) herausgerechnet. */
  function egalisieren(img) {
    try {
      const n = Math.min(512, img.naturalWidth || img.width);
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, n, n);
      /* Tiefpass: Bild 3x3 gekachelt und stark weichgezeichnet, Mitte verwenden */
      const big = document.createElement('canvas');
      big.width = big.height = n * 3;
      const bctx = big.getContext('2d', { willReadFrequently: true });
      if (!('filter' in bctx)) return img;
      bctx.filter = 'blur(' + Math.round(n / 5) + 'px)';
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) bctx.drawImage(c, x * n, y * n, n, n);
      const a = ctx.getImageData(0, 0, n, n);
      const b = bctx.getImageData(n, n, n, n).data;
      const d = a.data;
      let m = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) { m[0] += b[i]; m[1] += b[i + 1]; m[2] += b[i + 2]; }
      const px = d.length / 4;
      m = m.map(v => v / px);
      for (let i = 0; i < d.length; i += 4) {
        for (let k = 0; k < 3; k++) {
          const low = Math.max(8, b[i + k]);
          d[i + k] = Math.min(255, d[i + k] * (m[k] / low));
        }
      }
      ctx.putImageData(a, 0, 0);
      return c;
    } catch (e) { return img; }
  }

  function ladeStoff(url) {
    if (texturen.has(url)) return Promise.resolve(texturen.get(url));
    return new Promise(resolve => {
      loader.load(url, tex => {
        tex.image = egalisieren(tex.image);
        tex.needsUpdate = true;
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        texturen.set(url, tex);
        resolve(tex);
      }, undefined, () => resolve(null));
    });
  }

  function stoffMaterial(tex, breiteCm, hoeheCm) {
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
    if (tex) {
      const t = tex.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.max(1, breiteCm / MUSTER_CM), Math.max(1, hoeheCm / MUSTER_CM));
      m.map = t;
    } else {
      m.color.set(0xb9b1a6);
    }
    return m;
  }

  function quader(b, h, t, radius, mat) {
    const g = new T.RoundedBoxGeometry(b * S, h * S, t * S, 4, Math.min(radius, b / 2, h / 2, t / 2) * S);
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /* Ein Element: Ursprung links-hinten-unten (x rechts, z nach vorne) */
  function baueElement(e, z, modell, tex) {
    const g = new T.Group();
    const fuss = modell.fuesse.find(f => f.slug === z.fuss) || modell.fuesse[0];
    const fh = fuss.hoehe;
    const rh = z.rahmen ? modell.rahmen.hoehe : 0;
    const korpusOben = fh + e.sitzhoehe - KISSEN;
    const armL = e.armlehne === 'links' ? e.armBreite : 0;
    const armR = e.armlehne === 'rechts' ? e.armBreite : 0;
    const sitzB = e.breite - armL - armR;
    const sitzT = e.tiefe - RUECKEN_TIEFE;

    const mit = (mesh, x, y, zz) => { mesh.position.set(x * S, y * S, zz * S); g.add(mesh); return mesh; };

    /* Fuesse */
    const fussMat = new T.MeshStandardMaterial({ color: fuss.farbe, roughness: 0.5, metalness: fuss.form === 'zylinder' ? 0.6 : 0.1 });
    const fr = fuss.form === 'zylinder' ? 2.2 : 3;
    [[8, 8], [e.breite - 8, 8], [8, e.tiefe - 8], [e.breite - 8, e.tiefe - 8]].forEach(([fx, fz]) => {
      const f = new T.Mesh(new T.CylinderGeometry(fr * S, fr * S, fh * S, 16), fussMat);
      f.castShadow = true;
      mit(f, fx, fh / 2, fz);
    });

    /* Sichtholzrahmen (Sockel) */
    if (rh) {
      const holz = new T.MeshStandardMaterial({ color: modell.rahmen.farbe, roughness: 0.55, metalness: 0 });
      mit(quader(e.breite, rh, e.tiefe, 0.6, holz), e.breite / 2, fh + rh / 2, e.tiefe / 2);
    }

    /* Korpus */
    const korpusH = korpusOben - fh - rh;
    mit(quader(e.breite - 1, korpusH, e.tiefe - 1, 2.5, stoffMaterial(tex, e.breite, korpusH)),
        e.breite / 2, fh + rh + korpusH / 2, e.tiefe / 2);

    /* Armlehnen: volle Hoehe, volle Tiefe */
    const armH = fh + e.hoehe - (fh + rh);
    if (armL) mit(quader(armL, armH, e.tiefe - 1, 3.5, stoffMaterial(tex, e.tiefe, armH)), armL / 2, fh + rh + armH / 2, e.tiefe / 2);
    if (armR) mit(quader(armR, armH, e.tiefe - 1, 3.5, stoffMaterial(tex, e.tiefe, armH)), e.breite - armR / 2, fh + rh + armH / 2, e.tiefe / 2);

    /* Rueckenblock */
    const rueckH = fh + e.hoehe - korpusOben;
    mit(quader(sitzB - 0.5, rueckH, RUECKEN_TIEFE - 1, 3.5, stoffMaterial(tex, sitzB, rueckH)),
        armL + sitzB / 2, korpusOben + rueckH / 2, RUECKEN_TIEFE / 2);

    /* Sitzkissen */
    mit(quader(sitzB - 1.5, KISSEN, sitzT - 1.5, 5, stoffMaterial(tex, sitzB, sitzT)),
        armL + sitzB / 2, korpusOben + KISSEN / 2, RUECKEN_TIEFE + sitzT / 2);

    /* Rueckenkissen, leicht geneigt */
    const rkH = rueckH - KISSEN + 4;
    const rk = quader(sitzB - 6, rkH, RUECKENKISSEN, 4.5, stoffMaterial(tex, sitzB, rkH));
    rk.rotation.x = 0.1;
    mit(rk, armL + sitzB / 2, korpusOben + KISSEN + rkH / 2 - 1, RUECKEN_TIEFE + RUECKENKISSEN / 2 + 1);

    return g;
  }

  function leeren(obj) {
    obj.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    while (obj.children.length) obj.remove(obj.children[0]);
  }

  let letzte = null;

  function baue(anordnung, z, daten, tex) {
    leeren(sofa);
    const modell = daten[z.modell];
    const b = anordnung.gesamtBreite;
    const t = anordnung.gesamtTiefe;
    anordnung.teile.forEach(teil => {
      const g = baueElement(teil.element, z, modell, tex);
      g.position.set((teil.x - b / 2) * S, 0, (-t / 2) * S);
      sofa.add(g);
    });
    masseBauen(anordnung);
    const tb = Math.max(1.6, (b + 90) * S);
    const tt = Math.max(1.4, (t + 110) * S);
    teppich.scale.set(tb, tt, 1);
    teppich.position.z = 0.15;
    controls.target.set(0, Math.min(0.45, 0.25 + b * S * 0.05), 0);
    anfordern();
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
  function blick(name, sanft) {
    const b = letzte ? letzte.anordnung.gesamtBreite * S : 3;
    const d = Math.max(3.4, b * 1.25 + 1.4);
    const ziel = controls.target;
    let p;
    if (name === 'front') p = new T.Vector3(0, 0.9, d);
    else if (name === 'oben') p = new T.Vector3(0.001, d * 1.1, 0.4);
    else p = new T.Vector3(d * 0.72, d * 0.42, d * 0.78);
    p.add(new T.Vector3(ziel.x, 0, ziel.z));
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

  function groesse() {
    const w = container.clientWidth || 800;
    const h = container.clientHeight || Math.round(w * 0.75);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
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
