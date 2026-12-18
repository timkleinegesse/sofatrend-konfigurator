"""Freisteller der Modena-Werksvorschlaege mit Stofftextur (Cycles, weisser Hintergrund).

Aufruf (im Blender-Python der venv, siehe README):
  python render.py -- anordnung.json STOFFBILDER AUSGABE [Optionen]

anordnung.json  : Elementpositionen je Vorschlag (tools/blender/anordnung.mjs)
STOFFBILDER     : Ordner mit den kachelbaren Musterfotos (assets/img/stoffe)
AUSGABE         : Zielordner; je Vorschlag ein Unterordner, Dateien als PNG mit
                  transparentem Hintergrund (Bodenschatten im Alphakanal)

Optionen: --vorschlaege 1,2A  --stoffe glory-beige-05,...  --ansichten dreiviertel-links,...
          --groesse 4000  --samples 128  --details (Nahaufnahmen, nur fuer den ersten Vorschlag)
          --muster (Stoffmuster flach, je Stoff einmal)  --geraet GPU (Grafikkarte statt CPU)

Die Nahaufnahmen und das Stoffmuster sind von der Garnitur unabhaengig und werden
nur einmal je Stoff gerendert. Massstab der Musterfotos: MUSTER_CM je Kachel (wie im
Konfigurator, planer-szene.js)."""
import bpy, json, math, os, sys, importlib.util
from mathutils import Vector, Matrix

HIER = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('modena', os.path.join(HIER, 'modena.py'))
modena = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modena)
S = modena.S

MUSTER_CM = 18          # Stoffbreite, die ein Musterfoto abdeckt (Annahme wie im Konfigurator)
FUSS_RAND = 10          # Fuesse von der Aussenkante nach innen (wie planer-szene.js)
FUSS_RADIUS = 2.2
RAND = 0.08             # Bildrand um die Garnitur (Anteil der Bildbreite)
LICHT = 2.2             # Gesamtfaktor fuer die Lichtstaerke (kalibriert: Sofa im Bild ~ Helligkeit des Musterfotos)

# Ansichten der Garnitur: Azimut (0 = von vorn, negativ = von links), Hoehenwinkel, Seitenverhaeltnis
ANSICHTEN = {
    'dreiviertel-links':  dict(az=-34, el=14, ratio=(4, 3)),
    'frontal':            dict(az=0, el=11, ratio=(4, 3)),
    'dreiviertel-rechts': dict(az=34, el=14, ratio=(4, 3)),
    'draufsicht':         dict(oben=True, ratio=(4, 3)),
    'rueckansicht':       dict(az=180, el=12, ratio=(4, 3)),
}
NUMMER = {'dreiviertel-links': '01', 'frontal': '02', 'dreiviertel-rechts': '03', 'draufsicht': '04', 'rueckansicht': '05',
          'detail-arm-fuss': '06', 'detail-sitz-ruecken': '07', 'detail-arm-seite': '08', 'detail-stoff': '09', 'stoffmuster': '10'}


def argumente():
    a = sys.argv[sys.argv.index('--') + 1:]
    opt = {'vorschlaege': None, 'stoffe': None, 'ansichten': None, 'groesse': 4000, 'samples': 128,
           'details': False, 'muster': False, 'probe': False, 'geraet': 'CPU'}
    pos = []
    i = 0
    while i < len(a):
        if a[i].startswith('--'):
            k = a[i][2:]
            if k in ('details', 'muster', 'probe'):
                opt[k] = True
            else:
                opt[k] = a[i + 1]
                i += 1
        else:
            pos.append(a[i])
        i += 1
    for k in ('vorschlaege', 'stoffe', 'ansichten'):
        if opt[k]:
            opt[k] = opt[k].split(',')
    opt['groesse'] = int(opt['groesse'])
    opt['samples'] = int(opt['samples'])
    return pos, opt


# ---------------------------------------------------------------- Szene

GERAET = 'CPU'


def grafik_aktivieren():
    """Alle verfuegbaren Grafikkarten fuer Cycles freischalten (OPTIX > CUDA > HIP > METAL > ONEAPI)."""
    prefs = bpy.context.preferences.addons.get('cycles')
    if not prefs:
        return
    cp = prefs.preferences
    for typ in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try:
            cp.compute_device_type = typ
        except TypeError:
            continue
        cp.get_devices()
        if any(d.type != 'CPU' for d in cp.devices):
            for d in cp.devices:
                d.use = True
            print('Cycles-Geraet:', typ, [d.name for d in cp.devices if d.type != 'CPU'])
            return
    print('Keine Grafikkarte fuer Cycles gefunden, rendere auf der CPU')


def szene_neu(samples, transparent=True):
    modena.leeren()
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = GERAET
    if GERAET == 'GPU':
        grafik_aktivieren()
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transmission_bounces = 0
    sc.cycles.volume_bounces = 0
    sc.cycles.use_light_tree = True
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.render.image_settings.compression = 50
    # Standard statt AgX: Stofffarben bleiben wie im Musterfoto, Weiss bleibt Weiss
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('welt')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = 0.3
    return sc


def licht(name, ort, ziel, groesse, energie, farbe=(1, 1, 1)):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y = groesse
    d.energy = energie
    d.color = farbe
    o = bpy.data.objects.new(name, d)
    bpy.context.collection.objects.link(o)
    o.location = ort
    richte(o, ziel)
    return o


def richte(o, ziel):
    d = Vector(ziel) - o.location
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def studio(b, t, h):
    """Weiches Studiolicht: grosses Hauptlicht vorn links oben, Aufheller rechts, Kante von hinten."""
    z = (0, 0, h * S * 0.4)
    licht('haupt', (-b * S * 0.9 - 1.5, -t * S - 2.5, 3.2), z, (3.0, 2.2), 110 * LICHT, (1, 0.985, 0.96))
    licht('aufheller', (b * S * 0.9 + 2.0, -t * S - 1.5, 1.8), z, (2.5, 2.0), 40 * LICHT, (0.97, 0.98, 1))
    licht('kante', (0.5, t * S + 2.5, 2.6), z, (2.5, 1.0), 35 * LICHT)
    # Bodenplatte faengt nur den Schatten (transparenter Hintergrund)
    me = bpy.data.meshes.new('boden')
    r = 12.0
    me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('boden', me)
    bpy.context.collection.objects.link(o)
    o.is_shadow_catcher = True


# ---------------------------------------------------------------- Material

def mittelfarbe(img):
    px = img.pixels[:]
    n = len(px) // 4
    schritt = max(1, n // 4000)
    r = g = b = 0.0
    k = 0
    for i in range(0, n, schritt):
        r += px[4 * i]; g += px[4 * i + 1]; b += px[4 * i + 2]; k += 1
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r / k), lin(g / k), lin(b / k))


def stoff_material(bild_pfad, name):
    img = bpy.data.images.load(bild_pfad)
    img.colorspace_settings.name = 'sRGB'
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes['Principled BSDF']
    co = nodes.new('ShaderNodeTexCoord')
    mp = nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / (MUSTER_CM * S),) * 3
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.projection = 'BOX'
    tex.projection_blend = 0.3
    tex.extension = 'REPEAT'
    links.new(co.outputs['Object'], mp.inputs['Vector'])
    links.new(mp.outputs['Vector'], tex.inputs['Vector'])
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    # Relief aus der Helligkeit des Musterfotos (Boucle-Noppen)
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35
    bump.inputs['Distance'].default_value = 0.0012
    links.new(tex.outputs['Color'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mf = mittelfarbe(img)
    bsdf.inputs['Roughness'].default_value = 0.88
    bsdf.inputs['Specular IOR Level'].default_value = 0.25
    bsdf.inputs['Sheen Weight'].default_value = 0.35
    bsdf.inputs['Sheen Roughness'].default_value = 0.55
    bsdf.inputs['Sheen Tint'].default_value = (min(1, mf[0] * 1.15), min(1, mf[1] * 1.15), min(1, mf[2] * 1.15), 1)
    # Keder: gleicher Stoff (bei der Modena im Bezugsstoff), kleinerer Massstab und etwas dunkler
    k = m.copy()
    k.name = name + '_keder'
    kn = k.node_tree.nodes
    kmp = [n for n in kn if n.type == 'MAPPING'][0]
    kmp.inputs['Scale'].default_value = (2 / (MUSTER_CM * S),) * 3
    mix = kn.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    mix.inputs[7].default_value = (0.8, 0.8, 0.8, 1)
    ktex = [n for n in kn if n.type == 'TEX_IMAGE'][0]
    kb = kn['Principled BSDF']
    k.node_tree.links.new(ktex.outputs['Color'], mix.inputs[6])
    k.node_tree.links.new(mix.outputs[2], kb.inputs['Base Color'])
    kb.inputs['Sheen Weight'].default_value = 0.2
    return m, k


def fuss_material(farbe_hex):
    m = bpy.data.materials.new('fuss')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    h = farbe_hex.lstrip('#')
    rgb = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    b.inputs['Base Color'].default_value = (rgb[0] ** 2.2, rgb[1] ** 2.2, rgb[2] ** 2.2, 1)
    b.inputs['Roughness'].default_value = 0.45
    b.inputs['Specular IOR Level'].default_value = 0.5
    return m


# ---------------------------------------------------------------- Garnitur

def fuesse(e, fh, mat, eltern):
    """Fuesse wie in planer-szene.js: hinten unter den Aussenecken, vorn unter dem Sitzblock."""
    armL = e['armBreite'] if e['arm'] in ('links', 'beide') else 0
    armR = e['armBreite'] if e['arm'] in ('rechts', 'beide') else 0
    b, t = e['breite'], e['tiefe']
    armT = e['armTiefe'] or t
    vorneL = armL + FUSS_RAND if armL and armT < t else FUSS_RAND
    vorneR = b - armR - FUSS_RAND if armR and armT < t else b - FUSS_RAND
    ecken = [(FUSS_RAND, FUSS_RAND), (b - FUSS_RAND, FUSS_RAND), (vorneL, t - FUSS_RAND), (vorneR, t - FUSS_RAND)]
    if b > 150:
        ecken += [(b / 2, FUSS_RAND), (b / 2, t - FUSS_RAND)]
    for i, (x, z) in enumerate(ecken):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=FUSS_RADIUS * S, depth=fh * S,
                                            location=(x * S, -z * S, -fh * S / 2))
        o = bpy.context.object
        o.name = 'fuss_%d' % i
        o.data.materials.append(mat)
        o.parent = eltern
        for p in o.data.polygons:
            p.use_smooth = True


def garnitur(v, modell, stoff_mat, keder_mat, fuss_mat):
    """Baut einen Vorschlag um den Ursprung (Mitte der Grundflaeche, Fussboden z=0)."""
    B, T = v['gesamtBreite'], v['gesamtTiefe']
    fh = modell['fuss']['hoehe']
    for i, teil in enumerate(v['teile']):
        e = teil['element']
        anker = bpy.data.objects.new('element_%d' % i, None)
        bpy.context.collection.objects.link(anker)
        anker.location = ((teil['x'] - B / 2) * S, -(teil['z'] - T / 2) * S, fh * S)
        anker.rotation_euler = (0, 0, -math.pi / 2 * teil['drehung'])
        for o in modena.baue_element(e, praefix='%d_' % i):
            o.parent = anker
            o.data.materials.append(keder_mat if o.type == 'CURVE' else stoff_mat)
            if o.type == 'MESH':
                # Netz liegt in cm mit Objektskalierung S: Skalierung ins Netz, damit die
                # Objektkoordinaten (Texturmassstab) in Metern sind
                o.data.transform(Matrix.Diagonal((o.scale[0], o.scale[1], o.scale[2], 1)))
                o.scale = (1, 1, 1)
                for p in o.data.polygons:
                    p.use_smooth = True
        fuesse(e, fh, fuss_mat, anker)
    return B, T, v['gesamtHoehe']


# ---------------------------------------------------------------- Kamera

def kamera(name, brennweite=50, ortho=None):
    c = bpy.data.cameras.new(name)
    c.lens = brennweite
    c.sensor_width = 36
    if ortho:
        c.type = 'ORTHO'
        c.ortho_scale = ortho
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def ecken_koerper():
    """Eckpunkte der Huellquader aller Polsterkoerper und Fuesse (Weltkoordinaten)."""
    bpy.context.view_layer.update()
    pts = []
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE') and o.name != 'boden':
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    return pts


def kamera_passend(cam, ziel, az, el, B, T, H):
    """Setzt die Kamera in Richtung (az, el) um das Ziel und waehlt den Abstand so,
    dass die Garnitur mit Rand RAND ins Bild passt (Bildmitte = Mitte der Garnitur)."""
    from bpy_extras.object_utils import world_to_camera_view as w2c
    sc = bpy.context.scene
    a, e = math.radians(az), math.radians(el)
    richtung = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    dist = 6.0
    pts = ecken_koerper()
    for _ in range(14):
        cam.location = Vector(ziel) + richtung * dist
        richte(cam, ziel)
        bpy.context.view_layer.update()
        uv = [w2c(sc, cam, p) for p in pts]
        us, vs = [p.x for p in uv], [p.y for p in uv]
        # Mitte der Garnitur im Bild zentrieren, dann Ausdehnung pruefen
        cu, cv = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
        br, hr = max(us) - min(us), max(vs) - min(vs)
        faktor = max(br, hr) / (1 - 2 * RAND)
        dist *= faktor ** 0.9 if abs(faktor - 1) > 0.01 else 1
        if abs(cu - 0.5) > 0.002 or abs(cv - 0.5) > 0.002:
            # Verschiebung in der Bildebene: Ziel entlang der Kameraachsen nachfuehren
            rechts = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
            oben = cam.matrix_world.to_3x3() @ Vector((0, 1, 0))
            breite_welt = dist * 2 * math.tan(cam.data.angle_x / 2)
            hoehe_welt = breite_welt * sc.render.resolution_y / sc.render.resolution_x
            ziel = Vector(ziel) + rechts * (cu - 0.5) * breite_welt + oben * (cv - 0.5) * hoehe_welt
    return cam


def aufloesung(sc, groesse, ratio):
    sc.render.resolution_x = groesse
    sc.render.resolution_y = int(round(groesse * ratio[1] / ratio[0]))
    sc.render.resolution_percentage = 100


def rendern(pfad):
    """Rendert in die Datei; eine vorhandene Datei wird uebersprungen (Wiederaufnahme)."""
    import time
    if os.path.exists(pfad):
        print('vorhanden', os.path.basename(pfad), flush=True)
        return
    sc = bpy.context.scene
    sc.render.filepath = pfad
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('render %.0f s' % (time.time() - t), flush=True)


# ---------------------------------------------------------------- Programme

def garnitur_ansichten(daten, vname, stoffe, ansichten, opt, stoffordner, aus):
    v = daten['vorschlaege'][vname]
    for stoff in stoffe:
        sc = szene_neu(opt['samples'])
        mat, keder = stoff_material(os.path.join(stoffordner, stoff + '-gross.webp'), stoff)
        fm = fuss_material(daten['modell']['fuss']['farbe'])
        B, T, H = garnitur(v, daten['modell'], mat, keder, fm)
        studio(B, T, H)
        meta = {}
        for name in ansichten:
            a = ANSICHTEN[name]
            aufloesung(sc, opt['groesse'], a['ratio'])
            for o in [o for o in bpy.data.objects if o.type == 'CAMERA']:
                bpy.data.objects.remove(o)
            boden = bpy.data.objects.get('boden')
            boden.hide_render = bool(a.get('oben'))   # Draufsicht ohne Bodenschatten (reiner Freisteller)
            if a.get('oben'):
                # Orthografisch senkrecht von oben; Massstab wird fuer die Massbeschriftung notiert
                breite_m = max(B * S, T * S * a['ratio'][0] / a['ratio'][1]) / (1 - 2 * RAND)
                cam = kamera('cam', ortho=breite_m)
                cam.location = (0, 0, 6)
                cam.rotation_euler = (0, 0, 0)
                meta[name] = {'px_je_cm': sc.render.resolution_x / (breite_m / S), 'breite': B, 'tiefe': T,
                              'teile': [{'kuerzel': t['kuerzel'], 'x': t['x'], 'z': t['z'], 'drehung': t['drehung'],
                                         'breite': t['breite'], 'tiefe': t['tiefe']} for t in v['teile']]}
            else:
                cam = kamera('cam', 50)
                kamera_passend(cam, (0, 0, H * S * 0.42), a['az'], a['el'], B, T, H)
            datei = '25002-%s-%s-%s-%s.png' % (vname, stoff, NUMMER[name], name)
            rendern(os.path.join(aus, vname, datei))
            print('fertig', vname, stoff, name, flush=True)
        if meta:
            with open(os.path.join(aus, vname, 'draufsicht-%s.json' % vname), 'w') as f:
                json.dump(meta, f)


def details(daten, stoffe, opt, stoffordner, aus):
    """Nahaufnahmen am Zweisitzer (Vorschlag 1): Armlehne mit Fuss, Sitz/Ruecken, Armlehne seitlich, Stoff."""
    v = daten['vorschlaege']['1']
    for stoff in stoffe:
        sc = szene_neu(opt['samples'])
        mat, keder = stoff_material(os.path.join(stoffordner, stoff + '-gross.webp'), stoff)
        fm = fuss_material(daten['modell']['fuss']['farbe'])
        B, T, H = garnitur(v, daten['modell'], mat, keder, fm)
        studio(B, T, H)
        fh = daten['modell']['fuss']['hoehe']
        e0 = v['teile'][0]['element']
        arm = e0['armBreite']
        sh = e0['sitzhoehe'] + fh
        xl, yv, yh = -B / 2, -T / 2, T / 2          # linke Aussenkante, Vorderkante, Hinterkante (cm)
        RD = daten['modell']['ruecken']['dicke']
        H2 = H + fh
        aufnahmen = {
            # Armlehne aussen mit Fuss: von vorn links, leicht von oben, untere Ecke der Armlehne
            'detail-arm-fuss':     dict(ziel=(xl + 8, yv + 10, 16), ort=(xl - 92, yv - 136, 52), lens=60),
            # Uebergang Sitz/Ruecken neben der Armlehne, von vorn oben
            'detail-sitz-ruecken': dict(ziel=(xl + arm + 12, yh - RD - 10, sh + 8), ort=(xl + arm + 74, yh - RD - 118, sh + 92), lens=60),
            # Armlehne seitlich mit Rueckenlehne, von links vorn oben
            'detail-arm-seite':    dict(ziel=(xl + 14, yh - 45, H2 - 12), ort=(xl - 152, yh - 131, H2 + 64), lens=60),
            # Stoff im Streiflicht: Vorderkante des Sitzes mit Keder, nah
            'detail-stoff':        dict(ziel=(xl + arm + 55, yv + 3, sh - 2), ort=(xl + arm + 25, yv - 33, sh + 35), lens=85),
        }
        for name, a in aufnahmen.items():
            aufloesung(sc, opt['groesse'], (1, 1))
            for o in [o for o in bpy.data.objects if o.type == 'CAMERA']:
                bpy.data.objects.remove(o)
            cam = kamera('cam', a['lens'])
            cam.location = Vector(a['ort']) * S
            richte(cam, Vector(a['ziel']) * S)
            streif = None
            if name == 'detail-stoff':
                # Streiflicht von links, flach ueber die Sitzflaeche: zeigt die Noppen
                streif = licht('streif', ((xl + arm - 70) * S, (yv + 6) * S, (sh + 12) * S),
                               ((xl + arm + 55) * S, (yv + 3) * S, sh * S), (0.3, 0.8), 10 * LICHT)
            datei = '25002-detail-%s-%s-%s.png' % (stoff, NUMMER[name], name)
            rendern(os.path.join(aus, 'details', datei))
            if streif:
                bpy.data.objects.remove(streif)
            print('fertig detail', stoff, name, flush=True)


def stoffmuster(stoffe, opt, stoffordner, aus):
    """Stoffmuster flach: 36 x 36 cm Ausschnitt mit Streiflicht, senkrecht von oben."""
    for stoff in stoffe:
        sc = szene_neu(opt['samples'], transparent=False)
        mat, _ = stoff_material(os.path.join(stoffordner, stoff + '-gross.webp'), stoff)
        bpy.ops.mesh.primitive_plane_add(size=1.0)
        o = bpy.context.object
        o.data.materials.append(mat)
        licht('haupt', (-0.9, -0.5, 0.6), (0, 0, 0), (1.2, 1.2), 8 * LICHT)
        licht('aufheller', (0.8, 0.6, 0.9), (0, 0, 0), (1.5, 1.5), 4 * LICHT)
        aufloesung(sc, opt['groesse'], (1, 1))
        cam = kamera('cam', ortho=0.36)
        cam.location = (0, 0, 2)
        cam.rotation_euler = (0, 0, 0)
        rendern(os.path.join(aus, 'muster', '25002-muster-%s-10-stoffmuster.png' % stoff))
        print('fertig muster', stoff, flush=True)


def main():
    pos, opt = argumente()
    global GERAET
    GERAET = opt['geraet'].upper()
    daten = json.load(open(pos[0]))
    stoffordner, aus = pos[1], pos[2]
    stoffe = opt['stoffe'] or ['glory-natural-01']
    if opt['probe']:
        opt['groesse'], opt['samples'] = 1200, 48
    if opt['muster']:
        stoffmuster(stoffe, opt, stoffordner, aus)
    if opt['details']:
        details(daten, stoffe, opt, stoffordner, aus)
    for vname in (opt['vorschlaege'] or []):
        garnitur_ansichten(daten, vname, stoffe, opt['ansichten'] or list(ANSICHTEN), opt, stoffordner, aus)


if __name__ == '__main__':
    main()
