"""Nachbearbeitung der Freisteller aus render.py (normales Python mit Pillow, nicht Blender).

  python3 nachbearbeitung.py QUELLE ZIEL

Je PNG (transparent, Bodenschatten im Alphakanal) entstehen:
  ZIEL/<...>.png  Freisteller mit transparentem Hintergrund, schwacher Fernschatten entfernt
  ZIEL/<...>.jpg  auf reinem Weiss, sRGB, Qualitaet 92, ohne Farbunterabtastung
Draufsichten bekommen Masslinien (Gesamtbreite, Gesamttiefe, Elementbreiten) aus der
draufsicht-<Vorschlag>.json, die render.py daneben ablegt."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

SCHRIFTEN = ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',          # Linux
             'C:/Windows/Fonts/arial.ttf',                                # Windows
             '/System/Library/Fonts/Supplemental/Arial.ttf',              # macOS
             '/Library/Fonts/Arial.ttf']
SCHRIFT = next((f for f in SCHRIFTEN if os.path.exists(f)), None)
SCHATTEN_SCHWELLE = 0.06    # Alphawerte darunter = Umgebungsschatten in der Ferne, wird entfernt
SCHATTEN_STAERKE = 0.85     # Bodenschatten insgesamt etwas abschwaechen


def alpha_bereinigen(im):
    r, g, b, a = im.split()
    lut = []
    for i in range(256):
        v = i / 255
        v = 0 if v < SCHATTEN_SCHWELLE else (v - SCHATTEN_SCHWELLE) / (1 - SCHATTEN_SCHWELLE)
        v = v if v >= 0.98 else v * SCHATTEN_STAERKE
        lut.append(round(min(1, v) * 255))
    return Image.merge('RGBA', (r, g, b, a.point(lut)))


def auf_weiss(im):
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    return bg.convert('RGB')


def masslinien(im, meta):
    """Masslinien in die Draufsicht: Bildmitte = Mitte der Grundflaeche, px_je_cm bekannt."""
    d = ImageDraw.Draw(im)
    W, Hh = im.size
    k = meta['px_je_cm']
    B, T = meta['breite'], meta['tiefe']
    fs = max(18, int(W * 0.022))
    font = ImageFont.truetype(SCHRIFT, fs) if SCHRIFT else ImageFont.load_default(size=fs)
    lw = max(2, W // 1300)
    farbe = (40, 40, 40)
    def px(xcm, zcm):
        return (W / 2 + (xcm - B / 2) * k, Hh / 2 + (zcm - T / 2) * k)
    def linie(p, q, text, lage):
        d.line([p, q], fill=farbe, width=lw)
        # Endstriche
        if lage in ('unten', 'oben'):
            for x, y in (p, q):
                d.line([(x, y - fs * 0.5), (x, y + fs * 0.5)], fill=farbe, width=lw)
        else:
            for x, y in (p, q):
                d.line([(x - fs * 0.5, y), (x + fs * 0.5, y)], fill=farbe, width=lw)
        tb = d.textbbox((0, 0), text, font=font)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        if lage == 'unten':
            pos = (mx - tw / 2, my + fs * 0.6)
        elif lage == 'oben':
            pos = (mx - tw / 2, my - fs * 0.6 - th)
        else:
            pos = (mx + fs * 0.6, my - th / 2)
        d.rectangle([pos[0] - 4, pos[1] - 4, pos[0] + tw + 4, pos[1] + th + 4], fill=(255, 255, 255))
        d.text(pos, text, fill=farbe, font=font)
    ab = fs * 1.6   # Abstand der Masslinie von der Garnitur
    # Gesamtbreite unter der Garnitur, Gesamttiefe rechts daneben
    linie((px(0, T)[0], px(0, T)[1] + ab), (px(B, T)[0], px(B, T)[1] + ab), '%d cm' % B, 'unten')
    linie((px(B, 0)[0] + ab, px(B, 0)[1]), (px(B, T)[0] + ab, px(B, T)[1]), '%d cm' % T, 'rechts')
    # Elementbreiten des hinteren Schenkels (Drehung 0) oberhalb
    for t in meta['teile']:
        if t['drehung'] == 0:
            x0, x1 = t['x'], t['x'] + t['breite']
            linie((px(x0, 0)[0], px(x0, 0)[1] - ab), (px(x1, 0)[0], px(x1, 0)[1] - ab), '%d' % t['breite'], 'oben')
        elif t['drehung'] == 1:   # nach vorn laufend, rechts: Tiefe (=Breite des Elements) links daneben
            z0, z1 = t['z'], t['z'] + t['breite']
            linie((px(t['x'] - t['tiefe'], z0)[0] - ab, px(0, z0)[1]), (px(t['x'] - t['tiefe'], z1)[0] - ab, px(0, z1)[1]), '%d' % t['breite'], 'links')
        elif t['drehung'] == 3:   # nach hinten laufend, links
            z0, z1 = t['z'] - t['breite'], t['z']
            linie((px(t['x'] + t['tiefe'], z0)[0] + ab * 0.6, px(0, z0)[1]), (px(t['x'] + t['tiefe'], z1)[0] + ab * 0.6, px(0, z1)[1]), '%d' % t['breite'], 'rechts')
    return im


def main():
    quelle, ziel = sys.argv[1], sys.argv[2]
    n = 0
    for ordner, _, dateien in os.walk(quelle):
        metas = {}
        for f in dateien:
            if f.startswith('draufsicht-') and f.endswith('.json'):
                metas.update(json.load(open(os.path.join(ordner, f))))
        for f in sorted(dateien):
            if not f.endswith('.png'):
                continue
            rel = os.path.relpath(ordner, quelle)
            out = os.path.join(ziel, rel)
            os.makedirs(out, exist_ok=True)
            quelle_pfad = os.path.join(ordner, f)
            ziel_jpg = os.path.join(out, f[:-4] + '.jpg')
            if os.path.exists(ziel_jpg) and os.path.getmtime(ziel_jpg) >= os.path.getmtime(quelle_pfad):
                continue   # schon nachbearbeitet
            im = Image.open(quelle_pfad).convert('RGBA')
            if 'stoffmuster' in f:
                rgb = im.convert('RGB')
                rgb.save(os.path.join(out, f), optimize=True)
            else:
                im = alpha_bereinigen(im)
                im.save(os.path.join(out, f), optimize=True)
                rgb = auf_weiss(im)
                if 'draufsicht' in f and 'draufsicht' in metas:
                    masslinien(rgb, metas['draufsicht'])
            rgb.save(ziel_jpg, quality=92, subsampling=0, optimize=True)
            n += 1
    print('nachbearbeitet', n)


if __name__ == '__main__':
    main()
