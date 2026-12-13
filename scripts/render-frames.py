import json, math, numpy as np
from pathlib import Path
from PIL import Image
meshes=json.loads(Path('scripts/geometry.json').read_text())
size=768
forward=np.array([0,-3.52,-5.4]);forward/=np.linalg.norm(forward)
right=np.array([1.,0,0]);up=np.cross(right,forward)
light=np.array([-3.,6,5]);light/=np.linalg.norm(light)
verts=[];colors=[]
for mesh in meshes:
    v=np.array(mesh['vertices']);v=np.c_[v,np.ones(len(v))]@np.array(mesh['matrix']).reshape(4,4)
    for ix in np.array(mesh['indices']).reshape(-1,3):
        verts.append(v[ix,:3]);c=mesh['color'];colors.append([(c>>16)&255,(c>>8)&255,c&255])
verts=np.array(verts);colors=np.array(colors,dtype=float)
for frame in range(72):
    a=math.radians(frame*5);R=np.array([[math.cos(a),0,math.sin(a)],[0,1,0],[-math.sin(a),0,math.cos(a)]])
    world=verts@R.T;rel=world-[0,.78,0]
    screen=np.stack([(rel@right/2.6+.5)*size,(.5-rel@up/2.6)*size],axis=-1);depth=rel@(-forward)
    normals=np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0]);lens=np.linalg.norm(normals,axis=1);normals/=np.maximum(lens[:,None],1e-9)
    shades=.60+.45*np.maximum(0,normals@light)
    buf=np.zeros((size,size,4),np.uint8);zbuf=np.full((size,size),-np.inf)
    for i,tri in enumerate(screen):
        if lens[i]<1e-8 or normals[i]@(-forward)<-1e-6:continue
        x0=max(0,int(np.floor(tri[:,0].min())));x1=min(size-1,int(np.ceil(tri[:,0].max())))
        y0=max(0,int(np.floor(tri[:,1].min())));y1=min(size-1,int(np.ceil(tri[:,1].max())))
        if x1<x0 or y1<y0:continue
        (ax,ay),(bx,by),(cx,cy)=tri;den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(den)<1e-6:continue
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1];xx=xx+.5;yy=yy+.5
        w0=((by-cy)*(xx-cx)+(cx-bx)*(yy-cy))/den;w1=((cy-ay)*(xx-cx)+(ax-cx)*(yy-cy))/den;w2=1-w0-w1
        z=w0*depth[i,0]+w1*depth[i,1]+w2*depth[i,2];zb=zbuf[y0:y1+1,x0:x1+1];mask=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)&(z>zb)
        zb[mask]=z[mask];view=buf[y0:y1+1,x0:x1+1];rgb=np.clip(colors[i]*shades[i],0,255).astype(np.uint8);view[mask]=[*rgb,255]
    Image.fromarray(buf).resize((512,512),Image.Resampling.LANCZOS).save(f'public/frames/warrior-{frame:02d}.png')
print('72 vistas PNG renderizadas, 512 × 512, con transparencia.')
