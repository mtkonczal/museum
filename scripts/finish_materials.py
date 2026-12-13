"""Build tileable metric PBR layers, including form ties and slab bevel normals."""
from pathlib import Path
import numpy as np
from PIL import Image
src=Path('.bakes/pbr')
out=Path('public/atrium')
out.mkdir(exist_ok=True)
N=2048
def layer(name,channel):
    im=Image.open(src/f'{name}-{channel}.jpg')
    return np.asarray(im.convert('L' if channel=='Roughness' else 'RGB'),dtype=np.float32)
def save(key,channel,a):
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    if channel=='rough':im=im.resize((1024,1024),Image.Resampling.LANCZOS)
    im.save(out/f'{key}-{channel}.jpg',quality=94 if channel=='normal' else 91,subsampling=0,optimize=True)
def texture(key,nx,ny,base,variation,seed):
    rng=np.random.default_rng(seed)
    albedo=layer(key,'Color')
    normal=layer(key,'NormalGL')/127.5-1
    rough=layer(key,'Roughness')
    # Deterministic offset cuts prevent consecutive boards sharing a grain line.
    x,y=np.meshgrid(np.arange(N,dtype='int32'),np.arange(N,dtype='int32'))
    w,h=N//nx,N//ny
    tile=(y//h)*nx+x//w
    offsets=rng.integers(N,size=(ny*nx,2))
    u=(x+offsets[tile,0])%N
    v=(y+offsets[tile,1])%N
    color=np.array(base,dtype='f')+(albedo[v,u]-np.mean(albedo,axis=(0,1)))*variation
    normal=normal[v,u]
    rough=rough[v,u]
    color+=rng.normal(0,4,ny*nx)[tile,None]
    dist=np.minimum(np.minimum(x%w,w-x%w),np.minimum(y%h,h-y%h)).astype('f')
    joint=np.exp(-(dist/1.16)**2)
    edge=1.6*joint
    color-=joint[:,:,None]*[58,55,52]
    if key=='cement':
        # 1.2 by 2.4 metre panels, two columns of tie recesses.
        radius=np.hypot((x%256)-128,(y%256)-128)
        dip=np.clip((6.9-radius)/2,0,1)
        edge+=3.2*dip
        color-=(dip*83+np.exp(-(radius/10)**2)*14)[:,:,None]
        pores=(rng.random((N,N))<.008)*rng.uniform(8,63,(N,N))
        color-=pores[:,:,None]
        rough=rough*.88
    if key=='floor':
        rough=np.clip(65+rough*.86+((color[:,:,1]-190)*.6),53,131)
    normal[:,:,0]+=np.gradient(edge,axis=1)
    normal[:,:,1]-=np.gradient(edge,axis=0)
    normal/=np.maximum(np.linalg.norm(normal,axis=2,keepdims=True),.001)
    save(key,'color',color)
    save(key,'normal',(normal+1)*127.5)
    save(key,'rough',rough+joint*40)
texture('cement',4,2,[178,168,154],.86,1024)
texture('floor',4,4,[211,191,166],.82,265)
texture('oak',4,1,[161,107,63],.85,124)
