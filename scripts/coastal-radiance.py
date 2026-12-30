"""Prepare sky-dome radiance from the same CC0 surveys as world-finish.py."""
import numpy as np, cv2 as cv, sys, hashlib, urllib.request, json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
srcdir=root/'build'/'weather'
srcdir.mkdir(parents=True,exist_ok=True)
out=root/'lab'/'tide'/'harbor'
def fetch(name):
    url='https://api.polyhaven.com/files/'+name
    def get(url):
        return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Shikmona-Lab offline asset preparation'}),timeout=150)
    with get(url) as stream:info=json.load(stream)['hdri']['8k']['hdr']
    f=srcdir/(name+'_8k.hdr')
    if not f.exists():
        with get(info['url']) as stream:content=stream.read()
        if info['md5']!=hashlib.md5(content).hexdigest():raise ValueError('bad download')
        f.write_bytes(content)
    if hashlib.md5(f.read_bytes()).hexdigest()!=info['md5']:raise ValueError(str(f))
    print(f.name,f.stat().st_size,hashlib.sha256(f.read_bytes()).hexdigest(),flush=True)
    return f
assets=['kloofendal_48d_partly_cloudy_puresky','overcast_soil_puresky']
if __name__=='__main__' and '--fetch' in sys.argv:
    for asset in assets:fetch(asset)
# The offline pyramid covers 90 degrees above the horizon plus 5.625
# degrees of padding below it. The latitude mapping is exact at all tiers.
# Keep the specular lighting source separate from the visible cloud layer.
digests=['30ff6bb1eec58c11b52254e89b5dc39aaf756dd332c9a14a4976d68f23feaa71',
         'bacac45822cecfd5f22135d96d85e0f6be07220f54a08b4d7ed730715040edd3']
def encode(file,day):
    data=cv.imread(str(file),cv.IMREAD_UNCHANGED)
    assert data.shape==(4096,8192,3)
    sky=data[:2176]
    weather='day' if day else 'rain'
    for width,suffix in [(6144 if day else 4096,''),(3072 if day else 2560,'-touch')]:
        radiance=cv.resize(sky,(width,width*17//64),interpolation=cv.INTER_AREA)
        # Independent channel log radiance, expanding twilight gradients.
        field=np.clip(np.log2(1+np.maximum(radiance,0)*12)/8,0,1)
        rng=np.random.default_rng(99401)
        field+=rng.uniform(-.0018,.0018,(*field.shape[:2],1)).astype('f')
        pixels=np.round(np.clip(field,0,1)*255).astype('uint8')
        target=out/('air-'+weather+suffix+'.webp')
        assert cv.imwrite(str(target),pixels,[cv.IMWRITE_WEBP_QUALITY,94])
        print(target.name,target.stat().st_size,flush=True)
if __name__=='__main__':
    for index,name in enumerate(assets):
        f=srcdir/(name+'_8k.hdr')
        if hashlib.sha256(f.read_bytes()).hexdigest()!=digests[index]:raise ValueError('Source mismatch '+str(f))
        encode(f,index==0)
