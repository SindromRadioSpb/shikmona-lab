import * as T from 'three'
import {fieldTower} from './fieldTower'
import {towerWeather} from './towerWeather'
import {fabricMaps} from './campusFabric'

/** Everything that stands on the tower. The cap and its mast stay at the original datum. */
export async function towerFinish(clock={value:0},rain={value:0}){
 const maps=await fabricMaps()
 return new T.Group().add(fieldTower(),towerWeather(clock,rain,maps.cast))
}
