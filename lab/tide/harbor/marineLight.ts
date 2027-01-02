import * as T from 'three'
import {sunRays,weatherFog} from './coastalLight'

/** Single incident-light calibration for the promenade and observation
 * cameras. The solar direction and the registered HDR rotation are shared
 * with the water, including its offscreen planar reflection. Every number
 * applies to the direct touch path and to the developed desktop frame. */
export function marineLight(scene:T.Scene,sun:T.DirectionalLight,hemisphere:T.HemisphereLight,gl:T.WebGLRenderer,windows:Float32Array,outside:boolean,clear:boolean,evening=false){
 const haze=scene.fog as T.FogExp2
 sun.shadow.normalBias=.014
 scene.environmentRotation.y=scene.backgroundRotation.y=clear?1.58:1.74
 sun.position.copy(clear?sunRays.day:sunRays.rain)
 if(!outside){
  hemisphere.color.set(0xf8fcff);hemisphere.groundColor.set(0x8f806d)
  scene.backgroundIntensity=.65
  scene.environmentIntensity=.75
  gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.05
  haze.density=weatherFog.rain
  sun.color.set(0xffefd9);sun.intensity=1.78
  hemisphere.intensity=.78
  return
 }
 gl.toneMapping=T.CustomToneMapping
 // Bounce off the ground is computed in coastalLight from the live sun, so
 // the lower hemisphere only holds what the sky itself returns.
 hemisphere.groundColor.set(0x6d6353)
 if(evening){
  // Look west across the reefs. 0.62663 rad locates the solar core in
  // the source panorama. Use the same direction for the water and PMREM.
  scene.environmentRotation.y=scene.backgroundRotation.y=.626631-Math.atan2(-464,591)
  sun.position.copy(sunRays.evening)
  sun.color.set(0xffa968);sun.intensity=4.15
  hemisphere.color.set(0xa9bbe6);hemisphere.intensity=.34
  haze.density=weatherFog.evening
  scene.backgroundIntensity=.69;scene.environmentIntensity=.36
  gl.toneMappingExposure=1.15
  windows.set([1,1.7,.067,.82],12)
  return
 }
 haze.density=clear?weatherFog.day:weatherFog.rain
 scene.backgroundIntensity=clear?1.32:.86
 scene.environmentIntensity=clear?.92:.60
 sun.color.set(clear?0xfff0d8:0xf3f5ff)
 sun.intensity=clear?5.3:.42
 hemisphere.color.set(clear?0xb4cdf6:0xb9d3ee);hemisphere.intensity=clear?.18:.62
 gl.toneMappingExposure=clear?1.03:.96
 windows.set([1,1,clear?1.05:.5,.9],12)
}
