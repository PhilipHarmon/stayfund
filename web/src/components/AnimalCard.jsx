import {Link} from 'react-router-dom'
import {label} from '../labels'
import {age,money,waitNote} from '../format'
export default function AnimalCard({a}){
 const species=label('type',a.type),long=a.prediction.longWait===true,p=a.pricing
 return <article><Link to={'/animals/'+a.id}>
 <div className="profile"><b aria-hidden="true">{species[0]}{a.breed?.[0]}</b><div><h2>{a.name||'Unnamed'}</h2>{species} · {a.breed} · {age(a.ageMonths)}</div></div>
 <div className="wait"><h3>Estimated wait</h3><strong>{a.prediction.display.label}</strong> {long&&<small>Long-wait risk</small>}<p>{waitNote(long)}</p></div>
 <dl>{[['Estimated cost of care per day',p.dailyCost],['Estimated remaining cost of care',p.remainingCost],['Pledged so far',p.fundsRaised],['Still needed',p.needScore]].map(([title,value])=><div key={title}><dt>{title}</dt><dd>{money(value)}</dd></div>)}</dl>
 {p.needScore===0&&<small>Fully sponsored</small>}
 </Link><button disabled>Sponsorship opens soon</button></article>
}
