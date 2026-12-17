"""Macht die grossen Musterfotos der Website (assets/img/stoffe/*-gross.webp) nahtlos kachelbar.
Aufruf: python3 tools/stoffe-kachelbar.py <quelle> <ziel>   (Quelle: Website-Repo, Ziel: assets/img/stoffe)
Braucht Pillow und numpy."""
import glob, os, sys, numpy as np
from PIL import Image, ImageFilter
quelle=sys.argv[1]; ziel=sys.argv[2]
def kachelbar(im):
    w,h=im.size; s=min(w,h)
    im=im.crop(((w-s)//2,(h-s)//2,(w-s)//2+s,(h-s)//2+s))
    if s>1024: im=im.resize((1024,1024), Image.LANCZOS); s=1024
    a=np.asarray(im.convert('RGB')).astype(np.float32)
    # Ausleuchtung begradigen: Tiefpass herausdividieren, Mittel behalten
    blur=np.asarray(im.convert('RGB').filter(ImageFilter.GaussianBlur(s/6))).astype(np.float32)
    m=a.reshape(-1,3).mean(0)
    a=np.clip(a*(m/np.maximum(blur,8)),0,255)
    # Schnittbreite/-hoehe so waehlen, dass die Kachelnaht am besten passt (z. B. ganze Cordrippen)
    lo=int(s*0.9)
    g=a.mean(2)
    ex=[np.abs(g[:,W]-g[:,0]).mean() for W in range(lo,s)]; W=lo+int(np.argmin(ex))
    ey=[np.abs(g[H,:]-g[0,:]).mean() for H in range(lo,s)]; H=lo+int(np.argmin(ey))
    a=a[:H,:W]
    # Restnaht weich ueberblenden (Bild um die Haelfte versetzt, schmales Band)
    def ramp(n):
        b=n//2; band=max(8,int(n*0.05)); r=np.ones(n,dtype=np.float32); r[b-band:b+band]=np.abs(np.linspace(-1,1,2*band)); return r
    r=np.roll(np.roll(a,H//2,0),W//2,1)
    wgt=np.minimum(ramp(H)[:,None],ramp(W)[None,:])[:,:,None]
    out=r*wgt+a*(1-wgt)
    return Image.fromarray(out.astype(np.uint8)).resize((s,s), Image.LANCZOS)
n=0; tot=0
for f in sorted(glob.glob(os.path.join(quelle,'*-gross.webp'))):
    im=kachelbar(Image.open(f))
    out=os.path.join(ziel,os.path.basename(f)); im.save(out,'WEBP',quality=80,method=6); n+=1; tot+=os.path.getsize(out)
print(n,'Dateien',tot//1024,'KB')
