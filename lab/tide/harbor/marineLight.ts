import * as T from 'three'

/** Single incident-light calibration for the promenade and observation
 * cameras. The solar direction and the registered HDR rotation are shared
 * with the water, including its offscreen planar reflection. */
export function marineLight(scene:T.Scene,sun:T.DirectionalLight,hemisphere:T.HemisphereLight,gl:T.WebGLRenderer,outside:boolean,clear:boolean,far:boolean,compact:boolean,evening=false){
 // One static sun map per weather state. Resolve the edges of mullions
 // and rails on desktop without charging the same VRAM cost on touch GPUs.
 const fine=!compact&&gl.capabilities.maxTextureSize>=4096
 if(!sun.shadow.map)sun.shadow.mapSize.setScalar(fine?4096:2048)
 sun.shadow.normalBias=fine?.018:.035
 sun.shadow.bias=fine?-.00009:-.00018
 sun.shadow.radius=outside&&!clear?2.65:fine?1.34:1
 const haze=scene.fog as T.FogExp2
 hemisphere.color.set(0xf8fcff);hemisphere.groundColor.set(0x8f806d)
 scene.backgroundRotation.y=clear?1.58:1.74
 scene.environmentRotation.y=scene.backgroundRotation.y
 if(clear)sun.position.set(35,78,-53)
 else sun.position.set(-18,70,-78)
 if(!outside){
  scene.backgroundIntensity=.65
  scene.environmentIntensity=.75
  gl.toneMappingExposure=1.05
  haze.color.set(0x9fabba);haze.density=.00165
  sun.color.set(0xffefd9);sun.intensity=1.78
  hemisphere.intensity=.78
  return
 }
 if(evening){
  // Look west across the reefs. 0.62663 rad locates the solar core in
  // the source panorama. Use the same direction for the water and PMREM.
  const azimuth=Math.atan2(-464,591)
  scene.environmentRotation.y=scene.backgroundRotation.y=.626631-azimuth
  sun.position.set(100*Math.cos(azimuth),6.67,100*Math.sin(azimuth))
  sun.color.set(0xffa565);sun.intensity=4.28
  sun.shadow.radius=fine?1.9:1.48
  hemisphere.color.set(0xc2cff1);hemisphere.groundColor.set(0xae6644);hemisphere.intensity=.38
  haze.color.set(0xcaa58d);haze.density=compact?(far?.00043:.00065):far?.00021:.00047
  scene.backgroundIntensity=.69;scene.environmentIntensity=.40
  gl.toneMappingExposure=1.04
  return
 }
 haze.color.set(clear?0xabc7de:0xa1b0c2)
 haze.density=compact?(clear?(far?.00038:.00058):far?.00058:.00142)
   :clear?(far?.00016:.000366):far?.00031:.00103
 scene.backgroundIntensity=clear?.83:.84
 scene.environmentIntensity=clear?.61:.55
 // Neutral concrete in direct light, cool sky bounce in the shade.
 sun.color.set(clear?0xffeed2:0xf3f5ff)
 sun.intensity=clear?5.22:.71
 hemisphere.intensity=clear?.51:.78
 gl.toneMappingExposure=clear?1.06:.96
}
