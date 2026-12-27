import {money} from '../format'
const tiers=[5,10,15,25,50]
export default function SponsorshipPanel({pricing}){
 const {remainingCost,fundsRaised,needScore,longWait,costBasisDays}=pricing
 const fill=remainingCost===0?1:Math.min(1,fundsRaised/remainingCost)
 const months=Math.max(1,Math.ceil((longWait?100:costBasisDays)/30))
 const suggested=tiers.find(t=>t>=remainingCost/months)??50
 return <section className="panel">
 <h2>Sponsorship</h2>
 <p>{money(fundsRaised)} pledged of an estimated {money(remainingCost)} remaining cost of care</p>
 <div role="progressbar" aria-label="Care pledged" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(fill*100)}><div style={{width:fill*100+'%'}}/></div>
 {needScore===0&&<small>Fully sponsored</small>}
 <ul>{tiers.map(t=><li key={t}>${t} / month {t===suggested&&<small>Suggested</small>}</li>)}
 <li>Custom — from $1/month</li></ul>
 <button disabled>Sponsorship opens soon</button></section>
}
