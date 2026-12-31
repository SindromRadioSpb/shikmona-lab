// Mix surf already in the project with recordings from the browser's own
// rail and traffic graph. There is no microphone input and no music.
// Run lab/tests/transport-sound.mjs before assembling the picture and sound.
import {mkdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const out='release/living-2027-01-01'
mkdirSync(out,{recursive:true})
const sound=[
 '[1:a]aresample=48000,afade=t=in:d=1.25,afade=t=out:st=57.9:d=2.08,volume=0.98[sea]',
 '[2:a]aresample=48000,atrim=0:5,asetpts=PTS-STARTPTS,afade=t=in:d=1.3,afade=t=out:st=3.6:d=1.4,volume=0.88,adelay=6730:all=1[bus]',
 '[3:a]aresample=48000,atrim=0:10.8,asetpts=PTS-STARTPTS,afade=t=in:d=2.45,afade=t=out:st=7.5:d=3.25,volume=1.42,adelay=8100:all=1[train]',
 '[sea][bus][train]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.84:level=false,apad=whole_dur=60[ambience]'
].join(';')
const encode=spawnSync('ffmpeg',['-loglevel','error','-y','-i','build/coast-reel/picture.mp4','-i','lab/tide/assets/sea.mp3',
 '-i','build/ear/road.webm','-i','build/ear/rail.webm','-filter_complex',sound,'-map','0:v','-map','[ambience]',
 '-c:v','libx264','-threads','4','-preset','slow','-crf','18','-maxrate','17M','-bufsize','32M',
 '-c:a','aac','-b:a','192k','-ar','48000','-t','60','-movflags','+faststart',
 '-metadata','title=Shikmona · Haifa | Living Coast',
 '-metadata','comment=Train Noise by Alexander, Orange Free Sounds (2015), https://orangefreesounds.com/train-noise/ — CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ — excerpt, filtered, spatialised. Other sounds by Shikmona Lab.',
 out+'/Shikmona.mp4'],{windowsHide:true,stdio:'inherit'})
if(encode.status!==0)throw Error('Movie encoding failed')
