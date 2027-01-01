// COLMAP on the graphics card: node scripts/recon/sfm-cuda.mjs COLMAP.exe WORK_DIR
// WORK_DIR/images and WORK_DIR/masks come from sfm.py prepare. Features, matches
// and bundle adjustment run with CUDA; the shared card is held for that time.
import {spawnSync} from 'node:child_process'
import {mkdirSync,rmSync,readdirSync} from 'node:fs'
import {gpuSlot} from '../gpu-slot.mjs'
const [exe,dir]=process.argv.slice(2),db=dir+'/gpu.db',sparse=dir+'/sparse-gpu'
const run=(...a)=>{const t=Date.now(),r=spawnSync(exe,a,{encoding:'utf8',maxBuffer:1<<28});console.log(a[0],((Date.now()-t)/1000).toFixed(1)+'s','exit',r.status);if(r.status)throw Error((r.stderr||r.stdout).slice(-1500));return r.stdout+r.stderr}
rmSync(db,{force:true});rmSync(sparse,{recursive:true,force:true});mkdirSync(sparse)
const free=await gpuSlot(true)
try{
 run('feature_extractor','--database_path',db,'--image_path',dir+'/images','--ImageReader.mask_path',dir+'/masks','--ImageReader.camera_model','SIMPLE_RADIAL','--FeatureExtraction.use_gpu','1','--SiftExtraction.max_num_features','12000','--SiftExtraction.peak_threshold','0.004')
 run('exhaustive_matcher','--database_path',db,'--FeatureMatching.use_gpu','1','--FeatureMatching.guided_matching','1','--SiftMatching.max_ratio','0.85')
}finally{free()}
run('mapper','--database_path',db,'--image_path',dir+'/images','--output_path',sparse,'--Mapper.min_model_size','4','--Mapper.init_min_num_inliers','40','--Mapper.abs_pose_min_num_inliers','15','--Mapper.abs_pose_min_inlier_ratio','0.12','--Mapper.random_seed','7')
for(const m of readdirSync(sparse))console.log('model',m,run('model_analyzer','--path',sparse+'/'+m).split('\n').filter(l=>/Registered images|Points|reprojection|track length/.test(l)).map(l=>l.replace(/^.*\] /,'').trim()).join(' | '))
