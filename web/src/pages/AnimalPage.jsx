import SponsorshipPanel from '../components/SponsorshipPanel'
import {Link} from 'react-router-dom'
import {getAnimal} from '../api'
import {label} from '../labels'
import {age} from '../format'
import Load from '../components/States'
import EstimateBlock from '../components/EstimateBlock'
import ReasonsList from '../components/ReasonsList'
export default function AnimalPage({id}){
 return <Load id={id} request={getAnimal}>{a=><div className="detail">
 <Link to="/">← Browse animals</Link>
 <section className="identity">
 <h1>{a.name||'Unnamed'}</h1>
 <dl>{Object.entries({Species:label('type',a.type),Breed:a.breed,Sex:label('gender',a.gender),Age:age(a.ageMonths),Size:label('size',a.size),Colors:a.color,Health:label('health',a.health),Vaccinated:label('vaccinated',a.vaccinated),Dewormed:label('dewormed',a.dewormed),Sterilized:label('sterilized',a.sterilized)}).map(([title,value])=><div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}</dl>
 <p className="description">{a.description}</p>
 <p>{a.fee>0?'Adoption fee: RM '+a.fee:'No adoption fee'}</p>
 <small>{a.seed?'Demo listing — historical PetFinder.my data':'Added by a rescuer'}</small>
 </section>
 {a.prediction&&a.pricing?<><EstimateBlock a={a}/><ReasonsList reasons={a.prediction.reasons}/>{a.adoptedAt==null&&<SponsorshipPanel pricing={a.pricing}/>}</>:<section>Estimate pending</section>}
{a.adoptedAt!=null&&<aside>Adopted</aside>}
 </div>}</Load>
}
