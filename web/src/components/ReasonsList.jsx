function Reasons({items}){
 return <ul>{items.map(({text},i)=><li key={i}>{text}</li>)}</ul>
}
export default function ReasonsList({reasons:{up,favor,softened}}){
 return <section className="reasons">
 <h2>{softened?'No single dominant factor — the estimate comes from the whole profile; the largest contributor is:':'Why the model expects a longer wait'}</h2>
 <p>These are patterns the model found in past listings — associations, not certainties.</p>
 <Reasons items={up}/>
 {favor.length>0&&<><h3>Working in their favor</h3><Reasons items={favor}/></>}
 </section>
}
