import {useState} from 'react'
import {getAnimals} from '../api'
import {COST_ASSUMPTION_NOTE} from '../format'
import Load from '../components/States'
import AnimalCard from '../components/AnimalCard'
export default function BrowsePage(){
 return <Load request={getAnimals}>{({animals})=><Ranking animals={animals}/>}</Load>
}
function Ranking({animals}){
 const [type,choose]=useState(0),[long,toggle]=useState(false)
 const visible=animals.filter(a=>(!type||a.type===type)&&(!long||a.prediction.longWait===true))
 return <>
 <h1>Animals ranked by need</h1>
 <nav aria-label="Filters">{['All','Dogs','Cats'].map((name,i)=><button key={name} aria-pressed={type===i} onClick={()=>choose(i)}>{name}</button>)}
 <button aria-pressed={long} onClick={()=>toggle(!long)}>Long-wait only</button>
 <strong aria-live="polite">{visible.length} {visible.length===1?'animal':'animals'}</strong></nav>
 {!animals.length?<p>No animals are listed yet.</p>:!visible.length?<p>No animals match those filters.</p>:<div className="grid">{visible.map(a=><AnimalCard key={a.id} a={a}/>)}</div>}
 <p>{COST_ASSUMPTION_NOTE}</p></>
}
