#!/bin/sh
# Rebuild the shell, bake its light and photograph it: institute-look.sh OUT view… (see recon/look.mjs)
o=$1;shift
[ "$BAKE" = 0 ] || node scripts/with-gpu.mjs sh scripts/blender.sh scripts/institute.py --bake 2048 --samples 160
node scripts/recon/look.mjs $o "$@" && python scripts/photoreal-sheet.py $o/sheet.jpg ${W:-990} 2 $(for v in "$@";do n=${v%%=*};echo $o/$(echo $n|sed 's/^photo:/p/').jpg;done)
