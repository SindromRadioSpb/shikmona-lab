"""Transfer the filmed motion on the water plane between calibrated views.
Colour, focus and the contact surface come from each camera's own Cycles plate.
Only sea pixels visible in both shots are animated; glints are view dependent.
"""
from pathlib import Path
import cv2, numpy as np, subprocess, json
project=Path(__file__).resolve().parents[3]
work=project/'build/tide-cameras'
dest=project/'lab/tide/instrument'
render=project/'build/tide-atmosphere'
uv=json.loads((work/'projection.json').read_text('utf8'))
w,h=960,540
def gray(path):
    return cv2.resize(cv2.imdecode(np.frombuffer(path.read_bytes(),dtype=np.uint8),cv2.IMREAD_GRAYSCALE),(w,h),interpolation=cv2.INTER_LINEAR)
def resize(path):
    return cv2.resize(cv2.imdecode(np.frombuffer(path.read_bytes(),dtype=np.uint8),cv2.IMREAD_COLOR),(w,h),interpolation=cv2.INTER_AREA)
src=np.clip((gray(work/'source.png').astype('f')-240)/14,0,1)
src=cv2.erode(src,np.ones((3,3),np.uint8))
base=resize(render/'shot-0001.jpg').astype('f')
for key in ['whole','contact','dial']:
    surface=np.clip((gray(work/(key+'.png')).astype('f')-140)/115,0,1)
    M=cv2.getPerspectiveTransform(np.array(uv['source'],np.float32)*1.5,np.array(uv[key],np.float32)*1.5)
    warp=lambda f:cv2.warpPerspective(f,M,(w,h),flags=cv2.INTER_LINEAR)
    # The water may vary in height. Feather the matte near piers and coast.
    matte=np.clip(warp(src)*surface,0,1)
    if key!='whole':matte=cv2.GaussianBlur(cv2.erode(matte,np.ones((7,7),np.uint8)),(0,0),2.0)*surface
    matte=cv2.GaussianBlur(matte,(0,0),1.25)*surface
    assert matte.sum()>100,key
    mask=np.zeros((h,w,4),np.uint8);mask[:,:,:3]=255;mask[:,:,3]=np.clip(matte*255,0,255).astype('B')
    (dest/(key+'-water.png')).write_bytes(cv2.imencode('.png',mask)[1].tobytes())
    still=resize(dest/(key+'.jpg')).astype('f')
    proc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','960x540','-framerate','24','-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-crf','17','-movflags','+faststart',str(dest/(key+'-water.mp4'))],stdin=subprocess.PIPE)
    for i in range(1,145):
        diff=warp((resize(render/f'shot-{i:04d}.jpg').astype('f')-base)*src[:,:,None])
        diff=cv2.GaussianBlur(diff,(0,0),.85 if key=='whole' else 4.2 if key=='dial' else 6.5)
        # Choose a continuous endpoint for the short atmospheric loop.
        t=(i-1)/143
        fade=min(1,(1-t)*6)
        gain=.88 if key=='whole' else .73
        frame=np.clip(still+diff*gain*fade,0,255).astype('B')
        proc.stdin.write(frame.tobytes())
    proc.stdin.close()
    assert proc.wait()==0
    print(key,round(float(matte.mean()),3))
