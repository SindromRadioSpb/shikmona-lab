import {expect,it} from 'vitest'
import {validCourseSnapshot} from '../../app/course'
import {sampleSection} from '../../app/workshop'
const snapshot=()=>({section:3,free:false,models:[],bases:3,offset:40,hole:3,z:2,examStep:0,lesson:0,reading:0,
 understood:false,assemblyReason:true,gaugeCheck:false,solvedGauge:false,pin:9980,shift:0,side:0,zero:false,mounted:false,
 gaugeAnswers:[],forecasts:[40,60],answers:[0],obs:[[],[],[],[[2,sampleSection(3,2)]]],
 attempts:[{method:'Tolerance 1',source:'Test',response:'Answer',feedback:'Correct',kind:'tolerance',stepIndex:0,outcome:'pass'}]})
it('accepts compatible embedded course records including measurements and previous assessment history',()=>{
 expect(validCourseSnapshot(snapshot())).toBe(true)
})
it('rejects malformed course records before loading coordinates or mutating the lesson',()=>{
 for(const bad of [{section:10},{z:Infinity},{side:3},{gaugeAnswers:[{}]},{obs:[[],[],[],[[2,['wrong']]]]},{attempts:[{method:'M'}]},{models:[[1,{garbage:true}]]},{unexpected:true}]){
  expect(validCourseSnapshot({...snapshot(),...bad})).toBe(false)
 }
})
