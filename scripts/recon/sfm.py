"""Structure from motion over the owner's photographs of the institute.

  build/sfm/venv/Scripts/python scripts/recon/sfm.py PHOTO_DIR build/sfm/run [stage]

Sky and sea are masked before feature extraction. Each picture keeps its own
camera because the collection spans fifteen years and many phones. Originals
are only read; resized copies stay under build/ and are never committed.
"""
import sys,json,shutil
from pathlib import Path
import numpy as np,cv2,pycolmap
src,out=Path(sys.argv[1]),Path(sys.argv[2]);images,masks=out/'images',out/'masks'
# Frames where the concrete body covers enough pixels for stable features.
pick='001 005 006 013 016 020 022 025 026 031 036 037 038 041 042 045 046 059 061 062 065 066 072 081 082 085 086 090 093 095 101 102 106 112 116 121 122 125 134 141 142 144 161 162 164 173 174 176 183 191 196 197 198 199 200 201 202 204 205 207 209 210'.split()
def prepare():
    images.mkdir(parents=True,exist_ok=True);masks.mkdir(exist_ok=True)
    for n in pick:
        f=next(iter(src.glob(n+'.*')),None)
        if not f:print('missing',n);continue
        im=cv2.imdecode(np.fromfile(f,np.uint8),cv2.IMREAD_COLOR);k=min(1,2200/max(im.shape[:2]));im=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA) if k<1 else im
        g=cv2.GaussianBlur(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),(0,0),2).astype(np.float32)
        e=cv2.boxFilter(np.hypot(cv2.Sobel(g,cv2.CV_32F,1,0),cv2.Sobel(g,cv2.CV_32F,0,1)),-1,(31,31))
        hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV);blue=(hsv[...,0]>85)&(hsv[...,0]<130)&(hsv[...,1]>70)
        keep=((e>5)&~blue).astype(np.uint8)*255;keep=cv2.morphologyEx(keep,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8))
        cv2.imencode('.jpg',im,[1,93])[1].tofile(images/(n+'.jpg'));cv2.imencode('.png',keep)[1].tofile(masks/(n+'.jpg.png'))
def run():
    db=out/'db.db';db.unlink(missing_ok=True)
    ro=pycolmap.ImageReaderOptions();ro.mask_path=str(masks);ro.camera_model='SIMPLE_RADIAL'
    eo=pycolmap.FeatureExtractionOptions();eo.sift.max_num_features=9000;eo.sift.estimate_affine_shape=True;eo.sift.domain_size_pooling=True;eo.num_threads=8
    pycolmap.extract_features(db,images,camera_mode=pycolmap.CameraMode.PER_IMAGE,reader_options=ro,extraction_options=eo)
    mo=pycolmap.FeatureMatchingOptions();mo.guided_matching=True;mo.num_threads=8
    pycolmap.match_exhaustive(db,matching_options=mo)
def solve():
    po=pycolmap.IncrementalPipelineOptions();po.min_model_size=4;po.num_threads=8;po.mapper.init_min_num_inliers=40;po.mapper.abs_pose_min_num_inliers=15;po.mapper.abs_pose_min_inlier_ratio=.12
    sp=out/'sparse';shutil.rmtree(sp,ignore_errors=True);sp.mkdir()
    for i,m in pycolmap.incremental_mapping(out/'db.db',images,sp,po).items():
        print('model',i,m.num_reg_images(),'images',m.num_points3D(),'points err',round(m.compute_mean_reprojection_error(),2),sorted(x.name[:3] for x in m.images.values() if x.has_pose))
stage=sys.argv[3] if len(sys.argv)>3 else 'all'
if stage in('all','prepare'):prepare()
if stage in('all','match'):run()
if stage in('all','solve'):solve()
