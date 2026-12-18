"""Erzeugt die Modena-Polsterkoerper als GLB je Elementtyp (ohne Fuesse und Rahmen).
Einheiten: Meter. Ursprung: linke hintere untere Ecke des Elements, x nach rechts,
Rueckseite bei y=0, Vorderseite bei y=-tiefe (glTF: +z), z nach oben."""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector

S = 0.01
KEDER = 5          # Kedernaht unter der Sitzoberkante (cm)
RD = 12            # Rueckendicke (cm); wird aus den Daten gesetzt (siehe main / setze_ruecken)

def setze_ruecken(dicke):
    global RD
    RD = dicke

def leeren():
    bpy.ops.wm.read_factory_settings(use_empty=True)

FUGE = 0.3         # Fugenfase an ebenen Stossseiten (cm): Elemente schliessen buendig, nur eine Naht bleibt
SEITEN = {(0, -1): 'links', (0, 1): 'rechts', (1, -1): 'vorne', (1, 1): 'hinten', (2, -1): 'unten', (2, 1): 'oben'}
EBENEN = {'links': (0, 'min'), 'rechts': (0, 'max'), 'vorne': (1, 'min'), 'hinten': (1, 'max'),
          'unten': (2, 'min'), 'oben': (2, 'max')}

def kantenradius(s1, s2, r, flach, kanten):
    """Radius der Kante zwischen den Seiten s1 und s2: Vorgabe aus kanten, sonst Fuge an
    ebenen Seiten, sonst die Rundung r."""
    paar = frozenset((s1, s2))
    if 'unten' in flach and 'unten' in paar:
        return 0.0   # Unterkante liegt auf dem Boden: scharf, damit die Vertikalkanten sauber auslaufen
    for k, rk in (kanten or {}).items():
        if frozenset(k) == paar:
            return min(rk, r)
    if s1 in flach or s2 in flach:
        return min(FUGE, r)
    return r

def woelb(c, woelbung, k, stetig=()):
    """Bauch-Verschiebung: Produkt ueber die beiden Tangentialachsen zur Normalenachse k.
    Zu einer Seite in stetig hin faellt die Woelbung nicht ab (Faktor 1), sonst 1-|c|^2.5."""
    d = woelbung
    for i in range(3):
        if i != k:
            if SEITEN[(i, 1 if c[i] >= 0 else -1)] not in stetig:
                d *= max(0.0, 1 - abs(c[i]) ** 2.5)
    return d

def verschiebung(c, n, woelbung, flach, stetig):
    """Verschiebungsvektor eines Punkts mit normierter Lage c (-1..1 je Achse) und Normale n:
    Anteile der Normale zu ebenen Seiten (flach) hin werden gestrichen, so dass ebene Seiten
    eben bleiben und nur verlaengert werden; Richtung ist die verbleibende Normale."""
    d = Vector((0.0, 0.0, 0.0))
    for i in range(3):
        if SEITEN[(i, 1 if n[i] > 0 else -1)] not in flach:
            d[i] = n[i]
    if d.length < 0.03:
        return Vector((0.0, 0.0, 0.0))
    d.normalize()
    k = max(range(3), key=lambda i: abs(d[i]))
    return d * woelb(c, woelbung, k, stetig)

def box(name, b, h, t, x0, z0, y0, bevel, woelbung, flach=(), keder_hoehe=None, verts_sub=True,
        stetig=None, kanten=None):
    """Quader b x t x h (cm) mit linker hinterer unterer Ecke bei (x0, y0, z0);
    y laeuft von y0 nach -t (vorne). bevel = Kantenradius cm, woelbung = Bauch cm.
    Seitennamen: links x=0, rechts x=b, vorne y=-t, hinten y=0, unten z=0, oben z=h.
    flach: Seiten, an denen ein Nachbar anstoesst oder der Boden liegt: Flaeche eben (kein
    Bauch), ihre Kanten bekommen statt der Rundung die Fugenfase FUGE ('unten': scharf).
    stetig (Default flach ohne 'unten'): Seiten, zu denen hin die Woelbung der Nachbarflaechen
    NICHT abfaellt, damit z. B. zwei Sitze hoehengleich am Stoss schliessen.
    kanten: Radius je Kante, Schluessel = Paar von Seitennamen, z. B. {('rechts','oben'): 2.0}."""
    flach = set(flach)
    stetig = set(stetig) if stetig is not None else flach - {'unten'}
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = (v.co.x + 0.5) * b
        v.co.y = -(v.co.y + 0.5) * t
        v.co.z = (v.co.z + 0.5) * h
    # erst Raster auf allen Flaechen (fuer die Woelbung), dann die Wuerfelkanten runden
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=4, use_grid_fill=True)
    eps = 1e-4
    grenzen = {0: (0.0, b), 1: (-t, 0.0), 2: (0.0, h)}
    def auf_seite(v, s):
        achse, lage = EBENEN[s]
        return abs(v.co[achse] - grenzen[achse][0 if lage == 'min' else 1]) < eps
    r = min(bevel, b / 2 - 0.1, h / 2 - 0.1, t / 2 - 0.1)
    # Kantenradien je Wuerfelkante (Paar von Seiten), als Bevel-Gewicht in einem Durchlauf
    bm.edges.ensure_lookup_table()
    gewicht = {}
    rmax = 0.0
    paare = [(a, c) for a in EBENEN for c in EBENEN if a < c and EBENEN[a][0] != EBENEN[c][0]]
    for s1, s2 in paare:
        rk = kantenradius(s1, s2, r, flach, kanten)
        rmax = max(rmax, rk)
        for e in bm.edges:
            if all(auf_seite(v, s1) and auf_seite(v, s2) for v in e.verts):
                gewicht[e.index] = rk
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    attr = me.attributes.new(name='bevel_weight_edge', type='FLOAT', domain='EDGE')
    for i, rk in gewicht.items():
        attr.data[i].value = rk / rmax
    mod = ob.modifiers.new('rundung', 'BEVEL')
    mod.affect = 'EDGES'
    mod.limit_method = 'WEIGHT'
    mod.width = rmax
    mod.segments = 6
    mod.profile = 0.5
    mod.use_clamp_overlap = False
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    bm.from_mesh(ob.evaluated_get(dg).data)
    ob.modifiers.remove(mod)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    if woelbung:
        hx, hy, hz = b / 2, t / 2, h / 2
        for v in bm.verts:
            c = ((v.co.x - hx) / hx, (v.co.y + hy) / hy, (v.co.z - hz) / hz)
            v.co += verschiebung(c, v.normal, woelbung, flach, stetig)
        bm.normal_update()
    # UV: Box-Projektion je Flaeche nach dominanter Normale, Einheit Meter
    # (1 UV-Einheit = 100 cm; der Viewer setzt die Wiederholung je Stoffmuster).
    uv = bm.loops.layers.uv.new('uv')
    for f in bm.faces:
        n = f.normal
        k = max(range(3), key=lambda i: abs(n[i]))
        a, b_ = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[k]
        for l in f.loops:
            co = l.vert.co
            l[uv].uv = (co[a] / 100.0, co[b_] / 100.0)
    bm.to_mesh(me)
    bm.free()
    ob.location = (x0 * S, y0 * S, z0 * S)
    ob.scale = (S, S, S)
    for p in me.polygons:
        p.use_smooth = True
    return ob

def keder(name, b, t, h, x0, y0, z0, bevel, woelbung, naht=0, oben=False, dicke=0.4, flach=(),
          stetig=None, kanten=None):
    """Kedernaht als Schnur um den Koerper b x t x h (lokale Koordinaten und Seitennamen wie box()).
    oben=False: waagrecht auf den Seitenflaechen bei lokaler Hoehe naht, folgt der Woelbung.
    oben=True: auf der gerundeten Oberkante (45-Grad-Punkt der jeweiligen Kantenrundung).
    flach/stetig/kanten wie bei box(): Eckradien und Woelbungsabfall stimmen mit dem Koerper ueberein."""
    flach = set(flach)
    stetig = set(stetig) if stetig is not None else flach - {'unten'}
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = dicke * S
    cu.bevel_resolution = 2
    cu.resolution_u = 2
    sp = cu.splines.new('POLY')
    r = min(bevel, b / 2 - 0.1, h / 2 - 0.1, t / 2 - 0.1)
    hx, hy, hz = b / 2, t / 2, h / 2
    rad = lambda s1, s2: kantenradius(s1, s2, r, flach, kanten)
    # Einzug je Seite auf der Oberkante (45-Grad-Punkt der Rundung dieser Oberkante); an einer
    # Stossseite mit Fuge laeuft die Naht 1 cm im Koerper (in der Fuge unsichtbar, kein Ueberstand)
    def einzug(s):
        if not oben:
            return 0.0
        rs = rad(s, 'oben')
        return rs * (1 - math.sqrt(0.5)) if rs > FUGE else 0.5
    ins = {s: einzug(s) for s in ('links', 'vorne', 'rechts', 'hinten')}
    normale = {'links': (-1.0, 0.0), 'rechts': (1.0, 0.0), 'vorne': (0.0, -1.0), 'hinten': (0.0, 1.0)}
    # Umlauf: Ecke (links,hinten) -> links -> (links,vorne) -> vorne -> (rechts,vorne) -> rechts -> (rechts,hinten) -> hinten
    ecken = [('links', 'hinten', 90), ('links', 'vorne', 180), ('rechts', 'vorne', 270), ('rechts', 'hinten', 0)]
    boegen = []   # je Ecke: Liste von (x, y, einzug, (nx, ny)) und die Seite des folgenden geraden Stuecks
    for ei, (sa, sb, a0) in enumerate(ecken):
        rr = max(rad(sa, sb) - max(ins[sa], ins[sb]), 0.3)
        cx = ins[sa] + rr if sa == 'links' else b - ins[sa] - rr
        cy = -(ins[sb] + rr) if sb == 'hinten' else -(t - ins[sb] - rr)
        pts = []
        for i in range(7):
            a = math.radians(a0 + i * 15)
            f = i / 6.0   # 0 = Seite sb, 1 = Seite sa
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), ins[sb] * (1 - f) + ins[sa] * f,
                        (math.cos(a), math.sin(a))))
        folgt = ({sa, sb} & set(ecken[(ei + 1) % 4][:2])).pop()   # gemeinsame Seite mit der naechsten Ecke
        boegen.append((pts, folgt))
    pts = []
    for i, (bogen, seite) in enumerate(boegen):
        pts.extend(bogen)
        naechster = boegen[(i + 1) % 4][0][0]
        ax, ay = bogen[-1][0], bogen[-1][1]
        laenge = math.hypot(naechster[0] - ax, naechster[1] - ay)
        n = max(2, int(laenge / 5))
        for j in range(1, n):
            pts.append((ax + (naechster[0] - ax) * j / n, ay + (naechster[1] - ay) * j / n, ins[seite], normale[seite]))
    ausg = []
    for (x, y, einzug, (nx, ny)) in pts:
        zk = h - einzug if oben else naht
        c = ((x - hx) / hx, (y + hy) / hy, (zk - hz) / hz)
        n = Vector((nx, ny, 1.0)).normalized() if oben else Vector((nx, ny, 0.0))
        p = Vector((x, y, zk)) + verschiebung(c, n, woelbung, flach, stetig)
        # Stueck entlang einer Stossseite (Fuge): im Koerper versenken, die Naht endet buendig in der Fuge
        if oben and (abs(nx) > 0.5 and SEITEN[(0, 1 if nx > 0 else -1)] in flach
                     or abs(ny) > 0.5 and SEITEN[(1, 1 if ny > 0 else -1)] in flach):
            p.z -= 1.2
        ausg.append(p)
    sp.points.add(len(ausg) - 1)
    for p, q in zip(sp.points, ausg):
        p.co = (q.x * S, q.y * S, q.z * S, 1)
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    ob.location = (x0 * S, y0 * S, z0 * S)
    return ob

def baue_element(e, praefix=''):
    """Baut die Polsterkoerper eines Elements in die aktuelle Szene (Ursprung links hinten
    unten, siehe Modulkopf) und liefert die erzeugten Objekte."""
    vorher = set(bpy.data.objects)
    b, t, h, sh = e['breite'], e['tiefe'], e['hoehe'], e['sitzhoehe']
    armL = e['armBreite'] if e['arm'] in ('links', 'beide') else 0
    armR = e['armBreite'] if e['arm'] in ('rechts', 'beide') else 0
    sitzB = b - armL - armR
    armT = e['armTiefe'] or t
    # Stossseiten: wo ein Nachbarelement oder eine Armlehne anliegt, bleibt die Seite eben
    # (Anschluss 'offen' oder 'eck'); Abschlussteil und Longchair-Ende bleiben rund.
    # Beim Longchair ragt der Sitz ueber die Armlehne hinaus, dort bleibt die Aussenseite rund.
    an = e['anschluss']
    stoss = {'offen', 'eck'}
    sitz_flach = set()
    if an['links'] in stoss or (armL and not e['longchair']): sitz_flach.add('links')
    if an['rechts'] in stoss or (armR and not e['longchair']): sitz_flach.add('rechts')
    ruecken_flach = set()
    if an['links'] in stoss or armL: ruecken_flach.add('links')
    if an['rechts'] in stoss or armR: ruecken_flach.add('rechts')
    if e['ecke']:
        # Spitzecke: das naechste Element schliesst vorn an (die Reihe dreht nach vorn);
        # der Hauptruecken endet eben in der Ecke, der Seitenruecken bildet die Aussenecke
        sitz_flach.add('vorne')
        ruecken_flach.add('rechts')
    # Sitzblock: ein Koerper, oben staerker gerundet; hinten und unten eben (unter dem
    # Ruecken bzw. auf dem Boden), Stossseiten eben mit Fuge, Woelbung laeuft bis zum Stoss durch
    sf = sitz_flach | {'hinten', 'unten'}
    if e['ecke']:
        # Spitzecke: der Sitz endet eben am Seitenruecken (der steht ueber die volle Tiefe bis zum Boden)
        sitzB = b - RD
        sf.add('rechts')
    lu = 0.1 if armL else 0.0            # Luft nur zur Armlehne; am Stoss schliessen die Sitze ohne Spalt
    ru = 0.1 if (armR or e['ecke']) else 0.0
    sw = sitzB - lu - ru
    box('sitz', sw, sh, t - 0.4, armL + lu, 0, -0.2, 3.2, 1.4, flach=sf)
    keder('keder_sitz', sw, t - 0.4, sh, armL + lu, -0.2, 0, 3.2, 1.4, naht=sh - KEDER, flach=sf)
    # Rueckenkoerper: durchgehend vom Boden bis zur Oberkante (Rueckseite eine Flaeche,
    # wie in den Renders), RD cm dick, vorn deutlich gewoelbt. Unten eben, damit der
    # Sitzkoerper darin verschwindet.
    rx, rb = e['ruecken']
    if e['ecke']:
        rb = rb - RD
    rf = ruecken_flach | {'unten'}
    rst = (rf - {'unten', 'rechts'}) if e['ecke'] else None
    box('ruecken', rb, h, RD, rx, 0, 0, 3.5, 2.0, flach=rf, stetig=rst)
    keder('keder_ruecken', rb, RD, h, rx, 0, 0, 3.5, 2.0, oben=True, flach=rf, stetig=rst)
    if e['ecke']:
        # Seitenruecken ueber die volle Tiefe an der rechten Seite: Innenseite (links) und
        # Vorderseite (Stoss zum naechsten Element) eben, Innen-Oberkante weich, Aussenecke rund.
        # Die vordere Innenkante bleibt Fuge: der Ruecken des naechsten Elements schliesst dort
        # mit ebener Innenflaeche an, eine Rundung ergaebe eine Kerbe am Stoss.
        sfl = {'links', 'unten', 'vorne'}
        sk = {('links', 'oben'): 2.0}
        # Woelbung faellt zur Innenseite (Ecke) und zur Vorderseite hin ab wie beim anschliessenden
        # Ruecken des naechsten Elements, damit beide Oberkanten am Stoss gleich hoch sind
        box('ruecken_seite', RD, h, t, b - RD, 0, 0, 3.5, 2.0, flach=sfl, stetig=set(), kanten=sk)
        keder('keder_ruecken_seite', RD, t, h, b - RD, 0, 0, 3.5, 2.0, oben=True, flach=sfl, stetig=set(), kanten=sk)
    # Armlehnen: Innenseite eben (Sitz und Ruecken stossen an), Innen-Oberkante und vordere
    # Innenkante weich, Aussenkanten rund, Unterkanten Fuge (gerade auf dem Boden)
    for seite, breite in (('links', armL), ('rechts', armR)):
        if not breite:
            continue
        x0 = 0 if seite == 'links' else b - breite
        innen = 'rechts' if seite == 'links' else 'links'
        af = {innen, 'unten'}
        ak = {(innen, 'oben'): 2.0, (innen, 'vorne'): 2.0}
        box('arm_' + seite, breite, h, armT, x0, 0, 0, 4.0, 2.0, flach=af, kanten=ak)
        keder('keder_arm_' + seite, breite, armT, h, x0, 0, 0, 4.0, 2.0, oben=True, flach=af, kanten=ak)
    neu = [o for o in bpy.data.objects if o not in vorher]
    for o in neu:
        o.name = praefix + o.name
    return neu

def element(code, e):
    leeren()
    baue_element(e)
    pfad = os.path.join(AUS, code + '.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=pfad, export_format='GLB', export_materials='NONE',
                              export_apply=True, export_yup=True, export_normals=True,
                              export_texcoords=True, export_animations=False, export_skins=False,
                              export_lights=False, export_cameras=False)
    print('ok', code, os.path.getsize(pfad) // 1024, 'KB')

def main():
    global DATEN, AUS
    DATEN = json.load(open(sys.argv[sys.argv.index('--') + 1]))
    AUS = sys.argv[sys.argv.index('--') + 2]
    setze_ruecken(DATEN['ruecken']['dicke'])
    for code, e in DATEN['elemente'].items():
        if e.get('modell') and e['modell'] != code:
            continue   # gleicher Koerper wie ein anderes Element (z. B. Abschlussteil ueber Eck)
        element(code, e)

if __name__ == '__main__':
    main()
