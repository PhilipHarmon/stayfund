import {label} from '../labels'
import {money,waitNote,COST_ASSUMPTION_NOTE} from '../format'
export default function EstimateBlock({a}){
 const {prediction,pricing,quantity,size,type}=a
 const group=quantity>1
 const subject=(group?'this group of '+quantity+' ':'a ')+(size===0?'':label('size',size).toLowerCase()+' ')+label(group?'plural':'type',type).toLowerCase()
 return <section className="estimate">
 <h2>Expected stay</h2><strong>{prediction.display.label}</strong>
 <p>{waitNote(prediction.display.longWait===true)}</p>
 <p>Animals with this profile had about a {Math.round(prediction.calPlong*100)}% chance of still waiting after 100 days</p>
 <h3>Estimated daily cost of care</h3><strong>{money(pricing.dailyCost)}</strong>
 <p>at an assumed {money(pricing.dailyCost)}/day for {subject} — see Method &amp; Cost</p>
 <h3>Estimated remaining cost of care</h3><strong>{money(pricing.remainingCost)}</strong>
 <p>{COST_ASSUMPTION_NOTE}</p></section>
}
