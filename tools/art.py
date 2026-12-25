"""Draws the share card, the raster icons and the hero picture used when WebGL is missing.
Same ink rules as js/ink.js, written again in numpy. Reads img/eyes.webp.

    pip install numpy pillow fonttools brotli
    python tools/art.py
"""
import os, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
R=str(Path(__file__).resolve().parent.parent)
photo=Image.open(R+'/img/eyes.webp').convert('L')
BARS=['#e7e7e4','#ffd60a','#12c8dc','#1dbb54','#ea2ba2','#f4401f','#1c30dc']
hexrgb=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def ruled(x,P,c): d=np.abs(np.mod(x/P,1)-.5)*2; a=1.4/P; return 1-smooth(c-a,c+a,d)
def dots(x,y,P,c):
    fx=np.mod(x/P,1)-.5; fy=np.mod(y/P,1)-.5; d=np.hypot(fx,fy)*1.4142; a=1.5/P; r=c**.55*1.05
    return (1-smooth(r-a,r+a,d))*(c>=.004)
def tone(X,Y,fit):
    x0,y0,w,h=fit; t=np.asarray(photo,float)/255; H,W=t.shape
    u=(X-x0)/w*W; v=(Y-y0)/h*H; ok=(u>0)&(u<W-1)&(v>0)&(v<H-1)
    out=np.ones(X.shape); ui=np.clip(u,0,W-2); vi=np.clip(v,0,H-2); i=ui.astype(int); j=vi.astype(int); fu=ui-i; fv=vi-j
    s=(t[j,i]*(1-fu)+t[j,i+1]*fu)*(1-fv)+(t[j+1,i]*(1-fu)+t[j+1,i+1]*fu)*fv
    out[ok]=s[ok]; return out
def ink(W,H,P,fit,bar=None):
    Y,X=np.mgrid[0:H,0:W].astype(float); dark=1-tone(X,Y,fit); c=.055+(1.14-.055)*dark
    b=(X/(W/7)).astype(int).clip(0,6) if bar is None else np.full(X.shape,bar)
    ex,ey=fit[0]+fit[2]*.6796,fit[1]+fit[3]*.4614; q=.70711; dk=np.maximum(dark,.018)
    L=[ruled(X,P,c),dots((X-Y)*q,(X+Y)*q,P*1.12,dk),ruled(Y,P,c),ruled((X+Y)*q,P,c),ruled(np.hypot(X-ex,Y-ey),P,c),dots(X,Y,P*1.12,dk),np.maximum(ruled((X-Y)*q,P,c),ruled((X+Y)*q,P,-.3+1.3*dark))]
    return np.choose(b,L),b
def ttf(src,wdth=None,wght=700,size=40):
    f=TTFont(R+'/fonts/'+src); f.flavor=None; b=io.BytesIO(); f.save(b); b.seek(0)
    F=ImageFont.truetype(b,size); F.set_variation_by_axes([wdth,wght] if wdth else [wght]); return F
# share card, drawn at 2x
W,H=2400,1260; top=790
pw=W*.68/.875; ph=pw*photo.height/photo.width; fit=(W*.5-pw*.5009, top*.475-ph*.505, pw, ph)
k,b=ink(W,top,15,fit); col=np.stack([hexrgb(h) for h in BARS])[b]
im=np.zeros((H,W,3)); im[:top]=col*(1-k[...,None])+10*k[...,None]*0
im[top:]=hexrgb('#0a0a0b')
rev=['#1c30dc','#000000','#ea2ba2','#000000','#12c8dc','#000000','#e7e7e4']
for i,h in enumerate(rev): im[top:top+46,int(i*W/7):int((i+1)*W/7)]=hexrgb(h)
im=Image.fromarray(im.clip(0,255).astype('uint8')); d=ImageDraw.Draw(im)
size=288; w=None
lo,hi=50,150
for _ in range(22):
    m=(lo+hi)/2; F=ttf('anybody.woff2',m,900,size); L=d.textbbox((0,0),'DEREK ROBERTSON',font=F)
    if L[2]-L[0]>W-80: hi=m
    else: lo=m
F=ttf('anybody.woff2',lo,900,size); L=d.textbbox((0,0),'DEREK ROBERTSON',font=F)
d.text((40-L[0],top+46+44-L[1]),'DEREK ROBERTSON',font=F,fill='#fff')
G=ttf('hyperlegible.woff2',None,500,58); d.text((42,H-108),'Software engineer. Spokane, Washington.',font=G,fill='#e7e7e4')
im.resize((1200,630),Image.LANCZOS).quantize(96,dither=Image.Dither.NONE).save(R+'/img/card.png',optimize=True); print('card',os.path.getsize(R+'/img/card.png'))
# fallback ink: transparent PNG-in-WebP, one ruled screen
W2=1600; H2=round(W2*photo.height/photo.width); k,_=ink(W2,H2,8.5,(0,0,W2,H2),bar=3); a=(np.clip(k,0,1)*255).astype('uint8'); a[tone(*np.mgrid[0:H2,0:W2][::-1].astype(float),(0,0,W2,H2))>.985]=0
f=Image.merge('RGBA',[Image.new('L',(W2,H2),0)]*3+[Image.fromarray(a)]); f.save(R+'/img/eyes-ink.webp',lossless=False,quality=30,alpha_quality=40,method=6); print('fallback',os.path.getsize(R+'/img/eyes-ink.webp'))
# raster icons from the same drawing
def icon(n):
    s=8*n; im=Image.new('RGB',(s,s)); d=ImageDraw.Draw(im); u=s/70
    for i,h in enumerate(BARS): d.rectangle([i*10*u,0,(i+1)*10*u,s],fill=h)
    ko='#0a0a0b'; w=7*u
    for x in (9,38):
        d.rounded_rectangle([(x-3.5)*u,21.5*u,(x+23+3.5)*u,48.5*u],radius=12*u,fill=ko,corners=(False,False,True,True))
        band=im.crop((0,0,s,s))
    base=Image.new('RGB',(s,s)); bd=ImageDraw.Draw(base)
    for i,h in enumerate(BARS): bd.rectangle([i*10*u,0,(i+1)*10*u,s],fill=h)
    m=Image.new('L',(s,s),0); md=ImageDraw.Draw(m)
    for x in (9,38): md.rounded_rectangle([(x+3.5)*u,28.5*u,(x+19.5)*u,41.5*u],radius=7*u,fill=255,corners=(False,False,True,True))
    im.paste(base,mask=m); d=ImageDraw.Draw(im); d.rectangle([0,23*u,9*u,31*u],fill=ko); d.rectangle([61*u,23*u,s,31*u],fill=ko); d.rectangle([31*u,26.5*u,39*u,33.5*u],fill=ko)
    return im.resize((n,n),Image.LANCZOS)
icon(180).save(R+'/img/apple-touch-icon.png',optimize=True); icon(48).save(R+'/favicon.ico',sizes=[(16,16),(32,32),(48,48)])
