from pathlib import Path
import shutil
from PIL import Image
root=Path(__file__).resolve().parents[3]
src=root/'concepts/environment'
out=root/'lab/tide/assets'
out.mkdir(parents=True,exist_ok=True)
for name,path in {'sea':'pilot/Зал.jpg','sea-watch':'pilot/Станция.jpg','sea-bench':'pilot/Измерение.jpg','sea-detail':'pilot/Институт.jpg'}.items():
    with Image.open(src/path) as img:
        img.thumbnail((2560,1600))
        img.convert('RGB').save(out/(name+'.jpg'),quality=91,optimize=True)
for name,path in {'sea':'sea-rain','sill':'sill','adjust':'adjust'}.items():
    shutil.copyfile(src/'coast'/(path+'.mp3'),out/(name+'.mp3'))
film=src/'pilot'/'Приливная станция.mp4'
if film.is_file():
    shutil.copyfile(film,out/'sea.mp4')
