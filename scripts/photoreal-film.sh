#!/bin/sh
# Join the walks of photoreal-walk.mjs with the surf of the workshop: photoreal-film.sh OUT.mp4 CRF clip.webm…
o=$1;q=$2;shift 2;n=$#;i=0;in='';f='';j=''
for c in "$@";do in="$in -i $c"
 f="$f[$i:v]trim=start=0.7,setpts=PTS-STARTPTS,scale=1440:720:flags=lanczos,fps=30,fade=t=in:d=0.35[v$i];";j="$j[v$i]";i=$((i+1));done
t=$(for c in "$@";do ffprobe -v error -show_entries packet=pts_time -of csv=p=0 $c | tail -1;done | awk '{s+=$1-.7}END{print s}')
ffmpeg -v error -y $in -stream_loop -1 -i lab/tide/assets/sea.mp3 -filter_complex "$f${j}concat=n=$n:v=1[v];[$n:a]atrim=0:$t,afade=t=in:d=1.2,afade=t=out:st=$(echo $t | awk '{print $1-2}'):d=2,volume=.9[a]" \
 -map '[v]' -map '[a]' -t $t -c:v libx264 -preset slow -crf $q -pix_fmt yuv420p -c:a aac -b:a 128k -ar 48000 -movflags +faststart -metadata title='Shikmona 0.14.0' $o
ffprobe -v error -show_entries format=duration,size -of csv=p=0 $o
