"""Encode one continuous six-second observation from 144 genuinely rendered wave states."""
import subprocess, sys
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[3]
p=root/'concepts/environment/pilot'
frames=root/'build/tide-atmosphere'
mask=Image.open(root/'build/tide-window-mask.png').convert('L')
interior=Image.open(p/'Станция.jpg').convert('RGB').resize(mask.size,Image.Resampling.LANCZOS)
audio=root/'concepts/environment/coast'
tmp=root/'build/tide-observation.mp4'
args=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-framerate','24','-i','-','-ss','5','-i',str(audio/'sea-rain.mp3'),'-ss','2.8','-i',str(audio/'sill.mp3'),'-filter_complex','[1:a]volume=1.18[a];[2:a]volume=.55[b];[a][b]amix=inputs=2:normalize=0,afade=t=in:d=.30,afade=t=out:st=5.58:d=.42[aud]'.replace('d=.','d=0.'),'-map','0:v','-map','[aud]','-t','6','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','medium','-c:a','aac','-b:a','192k','-movflags','+faststart',str(tmp)]
proc=subprocess.Popen(args,stdin=subprocess.PIPE)
try:
    for i in range(1,145):
        with Image.open(frames/f'shot-{i:04d}.jpg') as im:
            assert im.size==mask.size
            proc.stdin.write(Image.composite(im.convert('RGB'),interior,mask).tobytes())
finally:
    proc.stdin.close()
if proc.wait():raise RuntimeError('Encoding failed')
tmp.replace(p/'Приливная станция.mp4')
