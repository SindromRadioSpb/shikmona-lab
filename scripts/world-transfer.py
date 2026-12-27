"""Repackage existing landscape plates with exact alpha. Derive smaller
equirectangular skies in scene-linear light for the phone graphics budget."""
from pathlib import Path
import cv2 as cv
import numpy as np
from PIL import Image
base=Path(__file__).resolve().parents[1]/'lab/tide/harbor'
for stem in ['landscapeCourt','landscapeStrand','yardSurveyShore']:
    img=Image.open(base/(stem+'.png')).convert('RGBA')
    dest=base/(stem+'.webp')
    img.save(dest,quality=91,method=6,exact=True)
    raw=np.asarray(img)
    packed=np.asarray(Image.open(dest).convert('RGBA'))
    assert np.array_equal(raw[:,:,3],packed[:,:,3])
    visible=raw[:,:,3]>16
    err=np.sqrt(np.mean((raw[visible,:3].astype('f')-packed[visible,:3])**2))
    print(stem,dest.stat().st_size,'bytes','visible RGB RMS',round(float(err),2))
for stem in ['harbor-day','harbor-cloud']:
    sky=cv.imread(str(base/(stem+'.hdr')),cv.IMREAD_UNCHANGED)
    dest=base/(stem+'-small.hdr')
    output=cv.resize(sky,(1280,640),interpolation=cv.INTER_AREA)
    assert cv.imwrite(str(dest),output)
    print(stem,dest.stat().st_size,'bytes')
