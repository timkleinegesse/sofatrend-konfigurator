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

def box(name, b, h, t, x0, z0, y0, bevel, woelbung, flach=(), keder_hoehe=None, verts_sub=True):
    """Quader b x t x h (cm) mit linker hinterer unterer Ecke bei (x0, y0, z0);
    y laeuft von y0 nach -t (vorne). bevel = Kantenradius cm, woelbung = Bauch cm.
    flach: Seiten ('links'/'rechts'/'unten'/'vorne'), an denen ein Nachbar anstoesst
    oder der Boden liegt: Flaeche bleibt eben (kaum Rundung, kein Bauch), damit die
    Koerper buendig schliessen. 'hinten': Rueckseite ohne Bauch, Rundung bleibt (Sitz
    unter dem Rueckenkoerper)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = (v.co.x + 0.5) * b
        v.co.y = -(v.co.y + 0.5) * t
        v.co.z = (v.co.z + 0.5) * h
    # erst Raster auf allen Flaechen (fuer die Woelbung), dann die Wuerfelkanten runden
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=4, use_grid_fill=True)
    eps = 1e-4
    def am_rand(v):
        return sum(1 for a, lo, hi in ((v.co.x, 0, b), (v.co.y, -t, 0), (v.co.z, 0, h)) if abs(a - lo) < eps or abs(a - hi) < eps)
    kanten = [e for e in bm.edges if am_rand(e.verts[0]) >= 2 and am_rand(e.verts[1]) >= 2
              and sum(1 for i in range(3) if abs(e.verts[0].co[i] - e.verts[1].co[i]) < eps) == 2]
    r = min(bevel, b / 2 - 0.1, h / 2 - 0.1, t / 2 - 0.1)
    def seite(e):
        xs = (e.verts[0].co.x, e.verts[1].co.x)
        if 'links' in flach and all(abs(x) < eps for x in xs): return True
        if 'rechts' in flach and all(abs(x - b) < eps for x in xs): return True
        if 'unten' in flach and all(abs(v.co.z) < eps for v in e.verts): return True
        if 'vorne' in flach and all(abs(v.co.y + t) < eps for v in e.verts): return True
        return False
    rund = [e for e in kanten if not seite(e)]
    eben = [e for e in kanten if seite(e)]
    bmesh.ops.bevel(bm, geom=rund, offset=r, segments=6, profile=0.5, affect='EDGES')
    if eben:
        eben = [e for e in eben if e.is_valid]
        bmesh.ops.bevel(bm, geom=eben, offset=min(0.4, r), segments=2, profile=0.5, affect='EDGES')
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    if woelbung:
        hx, hy, hz = b / 2, t / 2, h / 2
        for v in bm.verts:
            c = ((v.co.x - hx) / hx, (v.co.y + hy) / hy, (v.co.z - hz) / hz)
            n = v.normal.copy()
            k = max(range(3), key=lambda i: abs(n[i]))
            d = woelbung
            for i in range(3):
                if i != k:
                    d *= max(0.0, 1 - abs(c[i]) ** 2.5)
            if k == 0 and (('links' in flach and n.x < 0) or ('rechts' in flach and n.x > 0)):
                d = 0.0   # ebene Stossseite
            if (k == 2 and 'unten' in flach and n.z < 0) or (k == 1 and 'hinten' in flach and n.y > 0):
                d = 0.0
            if k == 1 and 'vorne' in flach and n.y < 0:
                d = 0.0
            v.co += n * d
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
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.location = (x0 * S, y0 * S, z0 * S)
    ob.scale = (S, S, S)
    for p in me.polygons:
        p.use_smooth = True
    return ob

def woelb(c, woelbung, k):
    """Bauch-Verschiebung wie in box(): Produkt ueber die beiden Tangentialachsen."""
    d = woelbung
    for i in range(3):
        if i != k:
            d *= max(0.0, 1 - abs(c[i]) ** 2.5)
    return d

def keder(name, b, t, h, x0, y0, z0, bevel, woelbung, naht=0, oben=False, dicke=0.4, flach=()):
    """Kedernaht als Schnur um den Koerper b x t x h (lokale Koordinaten wie box()).
    oben=False: waagrecht auf den Seitenflaechen bei lokaler Hoehe naht, folgt der Woelbung.
    oben=True: auf der gerundeten Oberkante (45-Grad-Punkt der Rundung)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = dicke * S
    cu.bevel_resolution = 2
    cu.resolution_u = 2
    sp = cu.splines.new('POLY')
    r = min(bevel, b / 2 - 0.1, h / 2 - 0.1, t / 2 - 0.1)
    hx, hy, hz = b / 2, t / 2, h / 2
    ins = r * (1 - math.sqrt(0.5)) if oben else 0.0   # Einzug auf der Oberkante
    zk = h - ins if oben else naht
    pts = []
    # Umriss: Rechteck (ins .. b-ins) x (-ins .. -(t-ins)) mit Eckradius r, dicht abgetastet
    rr = max(r - ins, 0.5)
    ecken = [(ins + rr, -(ins + rr), 90), (ins + rr, -(t - ins - rr), 180),
             (b - ins - rr, -(t - ins - rr), 270), (b - ins - rr, -(ins + rr), 0)]
    gerade = [(b - 2 * (ins + rr)), (t - 2 * (ins + rr))] * 2   # Laengen der geraden Stuecke nach jeder Ecke
    for (cx, cy, a0), laenge in zip(ecken, [gerade[1], gerade[0], gerade[1], gerade[0]]):
        for i in range(7):
            a = math.radians(a0 + i * 15)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        ax, ay = pts[-1]
        ea = math.radians(a0 + 90 + 90)   # Laufrichtung nach der Ecke
        n = max(2, int(laenge / 5))
        for i in range(1, n):
            pts.append((ax + math.cos(ea) * laenge * i / n, ay + math.sin(ea) * laenge * i / n))
    ausg = []
    for (x, y) in pts:
        c = ((x - hx) / hx, (y + hy) / hy, (zk - hz) / hz)
        if oben:
            nx, ny, nz = 0.0, 0.0, 1.0
            k = 2
            d = woelb(c, woelbung, k) * 0.5
            ausg.append((x, y, zk + d))
        else:
            # Flaechennormale: Seite, auf der der Punkt liegt
            if abs(y) < 1e-3 or abs(y + t) < 1e-3:
                k, n = 1, (0.0, 1.0 if y > -hy else -1.0, 0.0)
            elif abs(x) < 1e-3 or abs(x - b) < 1e-3:
                k, n = 0, (-1.0 if x < hx else 1.0, 0.0, 0.0)
            else:   # Eckbogen: Normale radial
                n = (c[0], c[1], 0.0)
                ln = math.hypot(n[0], n[1]) or 1
                n = (n[0] / ln, n[1] / ln, 0.0)
                k = 0 if abs(n[0]) >= abs(n[1]) else 1
            d = woelb(c, woelbung, k)
            if k == 0 and (('links' in flach and n[0] < 0) or ('rechts' in flach and n[0] > 0)):
                d = 0.0
            if k == 1 and (('vorne' in flach and n[1] < 0) or ('hinten' in flach and n[1] > 0)):
                d = 0.0
            ausg.append((x + n[0] * d, y + n[1] * d, zk))
    sp.points.add(len(ausg) - 1)
    for p, (x, y, zz) in zip(sp.points, ausg):
        p.co = (x * S, y * S, zz * S, 1)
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
        # Spitzecke: das naechste Element schliesst vorn an (die Reihe dreht nach vorn)
        sitz_flach.add('vorne')
        ruecken_flach.discard('rechts')
    # Sitzblock: ein Koerper, oben staerker gerundet
    box('sitz', sitzB - 0.2, sh, t - 0.4, armL + 0.1, 0, -0.2, 3.2, 1.4, flach=sitz_flach | {'hinten'})
    keder('keder_sitz', sitzB - 0.2, t - 0.4, sh, armL + 0.1, -0.2, 0, 3.2, 1.4, naht=sh - KEDER, flach=sitz_flach)
    # Rueckenkoerper: durchgehend vom Boden bis zur Oberkante (Rueckseite eine Flaeche,
    # wie in den Renders), RD cm dick, vorn deutlich gewoelbt. Unten eben, damit der
    # Sitzkoerper darin verschwindet.
    rx, rb = e['ruecken']
    box('ruecken', rb, h, RD, rx, 0, 0, 3.5, 2.4, flach=ruecken_flach | {'unten'})
    keder('keder_ruecken', rb, RD, h, rx, 0, 0, 3.5, 2.4, oben=True, flach=ruecken_flach)
    if e['ecke']:
        # zweiter Ruecken an der rechten Seite, hinten im Rueckenkoerper, vorn Stossseite
        box('ruecken_seite', RD, h, t - RD, b - RD, 0, -RD, 3.5, 2.4, flach={'hinten', 'vorne', 'unten'})
        keder('keder_ruecken_seite', RD, t - RD, h, b - RD, -RD, 0, 3.5, 2.4, oben=True, flach={'hinten', 'vorne'})
    # Armlehnen
    for seite, breite in (('links', armL), ('rechts', armR)):
        if not breite:
            continue
        x0 = 0 if seite == 'links' else b - breite
        box('arm_' + seite, breite, h, armT, x0, 0, 0, 4.0, 1.5)
        keder('keder_arm_' + seite, breite, armT, h, x0, 0, 0, 4.0, 1.5, oben=True)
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
