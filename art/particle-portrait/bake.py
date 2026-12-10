"""Bake the two surface-sample layers for this portrait with NumPy and Pillow.
The pixel coordinates below are calibrated to the accompanying turnaround and face.
"""
from pathlib import Path
import gzip, struct
import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
output = here.parents[1] / "public" / "particle-portrait"
rng=np.random.default_rng(22)
atlas=np.asarray(Image.open(here / "turnaround.png"))
photo=np.asarray(Image.open(here / "face.jpg").convert('RGB'))
N=1024
views=[atlas[:,i:i+512] for i in (0,512,1024)]
def bounds(view):
    rows=[]
    for row in view[:,:,3]:
        xx=np.where(row>135)[0]
        rows.append([xx.min(),xx.max()] if len(xx) else [np.nan,np.nan])
    a=np.array(rows)
    for col in a.T:
        good=np.isfinite(col)
        col[:]=np.interp(np.arange(N),np.where(good)[0],col[good])
    return a
front,side,back=map(bounds,views)
# Each horizontal section contains a head/torso, two sleeves and two trouser legs.
# Front and side outlines are independently registered at shoes, shoulders and crown.
parts=np.zeros((5,N,4))
def setpart(k,y,l,r,z0,z1):
    if r>l+1 and z1>z0+1: parts[k,y]=[(l+r)/2,(r-l)/2,(z1+z0)/2,(z1-z0)/2]
def interp(y,knots,values):return np.interp(y,knots,values)
for y in range(17,1005):
    l,r=front[y]; mid=(l+r)/2
    z0,z1=256-side[y,1],256-side[y,0]
    armwidth=interp(y,[210,222,265,325,388,460,530,548,567,597,627],[0,12,39,51,56,49,46,43,39,27,1])
    if y<571:
        trim=armwidth*interp(y,[235,320,383],[0,.70,.99]) if y>=211 else 0
        if y>=540:trim=interp(y,[540,570],[46,54])
        setpart(0,y,l+trim,r-trim,z0,z1)
    if 211<=y<=627:
        for k,sign in ((1,-1),(2,1)):
            edge=l if sign<0 else r
            cx=edge-sign*armwidth/2
            cz=(z0+z1)/2+interp(y,[211,330,520,627],[-8,-8,0,12])
            rz=min((z1-z0)/2,armwidth*.65)
            setpart(k,y,cx-armwidth/2,cx+armwidth/2,cz-rz,cz+rz)
    if y>=550:
        legL=interp(y,[550,575,607,625,640],[194,194,193,194,195]) if y<640 else l
        legR=interp(y,[550,575,607,625,640],[399,400,402,396,395]) if y<640 else r
        row=views[0][y,:,3]
        center=int((legL+legR)/2)
        def inner(a,b):
            hits=np.flatnonzero(row[a:b]>140)
            return (a+hits[0],a+hits[-1]) if len(hits) else (a,b)
        gapL=inner(int(legL),center+1)[1];gapR=inner(center,int(legR)+1)[0]
        if y<603:
            overlap=interp(y,[550,580,603],[14,8,0])
            gapL=center+overlap;gapR=center-overlap
        for k,a,b in ((3,legL,gapL),(4,gapR,legR)):
            setpart(k,y,a,b,z0,z1)

# Smooth the measured row outlines before differentiating them into surface normals.
kernel=np.exp(-.5*(np.arange(-5,6)/1.9)**2);kernel/=kernel.sum()
for part in parts:
    valid=np.where(part[:,1]>0)[0]
    for channel in part.T:
        channel[valid]=np.convolve(np.pad(channel[valid],5,mode="edge"),kernel,mode="valid")

def section(k,y):
    q=np.clip(y,0,N-1.001);i=q.astype(int);t=(q-i)[:,None]
    return parts[k,i]*(1-t)+parts[k,i+1]*t
def evalpos(k,y,theta):
    cx,rx,cz,rz=section(k,y).T
    co,si=np.cos(theta),np.sin(theta)
    expo=.92 if k else .85
    uu=np.sign(co)*np.abs(co)**expo
    x=cx+rx*uu
    z=cz+rz*np.sign(si)*np.abs(si)**expo
    if k==0:
        # Local relief across the face. The midline follows the photographed profile.
        face=np.exp(-((y-105)/44)**4)*np.maximum(0,si)**2
        dx=(x-295)
        nose=15*np.exp(-(dx/9)**2-((y-106)/17)**2)
        eyes=-5*np.exp(-((np.abs(dx)-18)/9)**2-((y-91)/5)**2)
        cheeks=3*np.exp(-((np.abs(dx)-24)/13)**2-((y-109)/11)**2)
        z+=face*(nose+eyes+cheeks-8)
    return np.stack((x-295,510-y,z),axis=1)

allpos=[];allnorm=[];allcolor=[]
def sample(view,x,y):
    ix=np.clip(np.rint(x).astype(int),0,view.shape[1]-1)
    iy=np.clip(np.rint(y).astype(int),0,view.shape[0]-1)
    return view[iy,ix].astype(float)
for k in range(5):
    rows=np.where((parts[k,:,1]>0)&(np.roll(parts[k,:,1],-1)>0))[0]
    radius=parts[k,rows,1];depth=parts[k,rows,3]
    density=np.where(rows<172,4.8,np.where((rows>535)&(rows<628)&(k in (1,2)),2.2,1.0))
    n=np.ceil(density*1.6*np.pi*(3*(radius+depth)-np.sqrt((3*radius+depth)*(radius+3*depth)))).astype(int)
    yy=np.repeat(rows,n)+rng.random(n.sum())
    step=np.repeat(n,n)
    theta=2*np.pi*(np.arange(len(yy))-np.repeat(np.cumsum(n)-n,n)+rng.random(len(yy)))/step
    pos=evalpos(k,yy,theta)
    dt=evalpos(k,yy,theta+.004)-evalpos(k,yy,theta-.004)
    dy=evalpos(k,yy+1.8,theta)-evalpos(k,yy-1.8,theta)
    normal=np.cross(dt,dy)
    normal/=np.maximum(1e-7,np.linalg.norm(normal,axis=1,keepdims=True))
    x=pos[:,0]+295;z=pos[:,2];iy=yy.astype(int)
    keep=np.ones(len(yy),dtype=bool)
    for j in range(5):
        if k==j:continue
        cx,rx,cz,rz=section(j,yy).T
        dist=(abs(x-cx)/np.maximum(rx,1))**2.2+(abs(z-cz)/np.maximum(rz,1))**2.2
        keep&=(rx==0)|(dist>.99)
    f=sample(views[0],x,yy)
    bx=back[iy,1]-(x-front[iy,0])*(back[iy,1]-back[iy,0])/np.maximum(1,front[iy,1]-front[iy,0])
    b=sample(views[2],bx,yy);s=sample(views[1],256-z,yy)
    px=240+(x-295)*1.53
    py=np.interp(yy,[16,56,91,107,130,158],[59,112,176,205,236,288])
    authentic=sample(photo,px,py)
    blend=np.clip((1-np.abs(x-295)/48)*4,0,1)*np.clip((yy-20)/12,0,1)*np.clip((159-yy)/15,0,1)
    f[:,:3]+=(authentic-f[:,:3])*blend[:,None]
    nx,ny,nz=normal.T
    wf=(np.maximum(nz,0)**2+.10*(nz>=0))*f[:,3]/255
    wb=(np.maximum(-nz,0)**2+.10*(nz<0))*b[:,3]/255
    ws=(np.abs(nx)**4*.70+.015)*s[:,3]/255
    # In the side photograph the hanging hand covers the hip. Keep its
    # color on the hand rather than projecting fingers onto the trousers.
    if k>=3 or k==0:
        occluded=(yy>350)&(s[:,0]>s[:,2]*1.20)&(s[:,0]>s[:,1]*1.09)
        ws[occluded]=0
        wf[occluded]+=.15*f[occluded,3]/255
        wb[occluded]+=.15*b[occluded,3]/255
    w=wf+wb+ws
    rgb=(f[:,:3]*wf[:,None]+b[:,:3]*wb[:,None]+s[:,:3]*ws[:,None])/np.maximum(.01,w[:,None])
    allpos.append(pos[keep]);allnorm.append(normal[keep]);allcolor.append(rgb[keep])
pos=np.concatenate(allpos);norm=np.concatenate(allnorm);rgb=np.concatenate(allcolor)
num=384000
indices=rng.choice(len(pos),num,replace=False)
# Keep spatial neighbors together for compression; the runtime distributes the mobile subset evenly.
indices=indices[np.lexsort((pos[indices,0]//3,pos[indices,1]//3))]
pos=pos[indices];norm=norm[indices];rgb=rgb[indices]
# Give the shell a shallow granular volume: newly exposed grains retain the underlying material.
depth=rng.exponential(.7,num).clip(0,3.5)
pos-=norm*depth[:,None]
# Interleave fine spatial neighbors, then delta-code each byte channel independently.
# The renderer reconstructs the original records before uploading them to the GPU.
base = np.arange(num) % 3 == 0
for name, mask in [("base", base), ("detail", ~base)]:
    points = pos[mask]
    coords = np.rint(points - points.min(axis=0)).astype("u4")
    keys = np.zeros(len(points), dtype="u4")
    for bit in range(10):
        for axis in range(3):
            keys |= ((coords[:,axis] >> bit) & 1) << (3*bit + axis)
    order = np.argsort(keys, kind="stable")
    records = np.empty((len(points), 12), dtype="u1")
    records[:,:6] = np.rint(points[order]*16).astype("<i2").view("u1").reshape(-1,6)
    records[:,6:9] = np.rint(norm[mask][order]*127).astype("i1").view("u1")
    records[:,9:] = np.rint(rgb[mask][order]).clip(0,255).astype("u1")
    channels = np.diff(records.T, axis=1, prepend=np.zeros((12,1),dtype="u1"))
    header = b"PP02" + struct.pack("<I", len(points))
    (output / (name + ".bin.gz")).write_bytes(gzip.compress(header + channels.tobytes(), mtime=0))
