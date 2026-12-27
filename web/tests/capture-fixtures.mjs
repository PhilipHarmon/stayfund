import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const api=createRequire(new URL('../../api/package.json',import.meta.url))
const {loadSeed,SEED_PATH}=api('./scripts/seed')
const {createApp}=api('./src/app')
const mongo=await api('mongodb-memory-server').MongoMemoryServer.create()
const db=api('mongoose').createConnection(mongo.getUri())
function keys(obj,fields){
 assert.deepEqual(Object.keys(obj).sort(),fields.split(' ').sort())
}
try {
 await db.asPromise()
 const request=api('supertest')(createApp({db}))
 console.log(createHash('sha256').update(readFileSync(SEED_PATH)).digest('hex'))
 await loadSeed({db})
 const {body:browse}=await request.get('/api/animals').expect(200)
 const {animals}=browse
 assert.equal(animals.length,60)
 assert.equal(animals.filter(a=>a.prediction.longWait===true).length,20)
 const files={browse}
 let softened=0
 for(const a of animals){
  keys(a,'id petId name type breed gender ageMonths size photoUrl prediction pricing rescuerId createdAt')
  keys(a.prediction,'display longWait')
  keys(a.prediction.display,'longWait label days')
  keys(a.pricing,'dailyCost remainingCost fundsRaised needScore')
  const {body:d}=await request.get('/api/animals/'+a.id).expect(200)
  JSON.stringify(d,(k,v)=>{assert(!['rawDays','rawPlong'].includes(k));return v})
  if(a.photoUrl!==null||d.photoUrl!==null) console.warn('Photo',a.petId)
  if(d.description?.includes(String(d.state))) console.warn('State in description',a.petId)
  if(a.prediction.longWait) files['detail-longwait']??=d
  else if(d.prediction.reasons.softened===false) files['detail-normal']??=d
  if(d.prediction.reasons.softened===true){
   softened++
   files['detail-softened']=d
  }
 }
 assert.equal(softened,1)
 for(const key of ['detail-longwait','detail-normal','detail-softened']){
  const d=files[key]
  console.log(key,d.petId,d.prediction.display.longWait,d.prediction.reasons.softened)
 }
 const normal=files['detail-normal']
 const {remainingCost,needScore}=normal.pricing
 function funded(a,fundsRaised,needScore=0){
  return {...a,pricing:{...a.pricing,fundsRaised,needScore}}
 }
 files['synthetic-summary-fullyfunded']=funded(animals.find(a=>a.id===normal.id),remainingCost)
 const variants={
  partfunded:funded(normal,remainingCost/2,needScore-remainingCost/2),
  fullyfunded:funded(normal,remainingCost),
  overfunded:funded(normal,remainingCost+25),
  adopted:{...normal,listed:false,adoptedAt:'2026-12-01T00:00:00.000Z'},
  pending:{...normal,prediction:null,pricing:null},
  'pricing-pending':{...normal,pricing:null}
 }
 for(const [key,value] of Object.entries(variants)) files['synthetic-detail-'+key]=value
 const dir=new URL('./fixtures/',import.meta.url)
 mkdirSync(dir,{recursive:true})
 for(const [name,value] of Object.entries(files)) writeFileSync(new URL(name+'.json',dir),JSON.stringify(value,null,2)+'\n')
} finally {
 await db.close()
 await mongo.stop()
}
