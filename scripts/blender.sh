#!/bin/sh
# Headless Blender (Store build): scripts/blender.sh script.py [args]
s=$1;shift;exec "$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe" --background --factory-startup --python-exit-code 1 --python "$s" -- "$@"
