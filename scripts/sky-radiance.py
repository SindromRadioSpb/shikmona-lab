"""Visible skies of the walk from the 8K Poly Haven originals (CC0).

    python scripts/sky-radiance.py EVENING_8K.hdr DAY_8K.hdr

Same log encoding as before: v = log2(1 + 12 L) / 8, top 1088/2048 of the
sphere. 8 bits leave steps of two per cent, which WebP turns into blocks, so
the encoder gets a luma-weighted chroma and the shader smooths flat areas."""
import sys, subprocess, numpy as np, cv2
OUT='lab/tide/harbor/air-'
def make(src,name,sizes):
    hdr=cv2.imread(src,cv2.IMREAD_UNCHANGED)[...,::-1].astype(np.float32)
    h,w=hdr.shape[:2]; top=hdr[:h*1088//2048]
    for width,suffix,quality in sizes:
        # Resample radiance, not its logarithm: cloud rims keep their light.
        small=cv2.resize(top,(width,round(width*1088/4096)),interpolation=cv2.INTER_AREA)
        code=np.clip(255*np.log2(1+12*np.maximum(small,0))/8+.5,0,255).astype(np.uint8)
        file=OUT+name+suffix+'.webp'
        run=subprocess.run(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{width}x{code.shape[0]}','-i','-','-c:v','libwebp','-quality',str(quality),'-compression_level','6','-preset','photo','-frames:v','1',file],input=code.tobytes())
        assert run.returncode==0
        back=cv2.imread(file)[...,::-1]
        d=np.abs(back.astype(int)-code.astype(int))
        import os; print(file,code.shape,os.path.getsize(file),'mean error',d.mean().round(2),'p99',np.percentile(d,99))
make(sys.argv[1],'evening',[(6144,'',96),(3072,'-touch',93)])
make(sys.argv[2],'day',[(6144,'',95)])
