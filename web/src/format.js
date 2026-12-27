export const COST_ASSUMPTION_NOTE='Care costs are illustrative demo assumptions, not shelter-verified figures.'
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
export const money=value=>usd.format(value)
export function age(months){
 const unit=(n,u)=>n+' '+u+(n===1?'':'s')
 if(months<12)return unit(months,'month')
 return unit(Math.floor(months/12),'year')+(months%12?' '+unit(months%12,'month'):'')
}
export const waitNote=long=>long?'More likely than not to still be waiting after 100 days — the longest-wait group in the data.':'Estimated wait until adoption.'
