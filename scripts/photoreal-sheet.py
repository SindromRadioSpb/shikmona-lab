"""Contact sheet of captured frames: photoreal-sheet.py OUT.jpg WIDTH COLS a.jpg b.jpg ..."""
import sys
from PIL import Image,ImageDraw
out,w,cols,*files=sys.argv[1:];w=int(w);cols=int(cols);ims=[]
for f in files:
    i=Image.open(f).convert('RGB');i=i.resize((w,round(w*i.height/i.width)),Image.LANCZOS);ImageDraw.Draw(i).text((6,4),f.replace('\\','/').split('shots/')[-1],fill='yellow',stroke_width=2,stroke_fill='black',font_size=18);ims.append(i)
h=max(i.height for i in ims);s=Image.new('RGB',(w*cols,h*-(-len(ims)//cols)))
for k,i in enumerate(ims):s.paste(i,(k%cols*w,k//cols*h))
s.save(out,quality=88)
