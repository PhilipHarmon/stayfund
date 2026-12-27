import {test,expect,vi,afterEach} from 'vitest'
import {render,screen as s,cleanup,fireEvent,within} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import App from '../src/App'
const reply=(body,status=200)=>({ok:status<300,status,json:async()=>body})
function mount(path,body){
 const mock=vi.fn().mockResolvedValue(reply(body))
 vi.stubGlobal('fetch',mock)
 render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
 return mock
}
afterEach(()=>{
 expect(document.querySelector('input')).toBeNull()
 cleanup()
 vi.unstubAllGlobals()
})
const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'})
const threshold='More likely than not to still be waiting after 100 days — the longest-wait group in the data.'
function honesty(){
 s.getByText('StayFund demo. Predictions are estimates from a model trained on historical PetFinder.my listings (Malaysia, via Kaggle); real waits vary. Sponsorships are simulated — no real money moves.')
 s.getByText("The listings are Kaggle competition datasets, used non-commercially in this demo under the competition's data rules.")
 s.getByText('Care costs are illustrative demo assumptions, not shelter-verified figures.')
}
function scan(root,probability=''){
 const check=text=>expect(text.replace('100+ days','').replace(threshold,'').replace(probability,'')).not.toMatch(/\d[\d.,]*\s*[-–+~]?\s*days?\b|rawDays|rawPlong/i)
 check(root.textContent)
 for(const el of [root,...root.querySelectorAll('*')])for(const attr of ['title','alt','aria-label'])check(el.getAttribute(attr)||'')
}

import normal from './fixtures/detail-normal.json'
import long from './fixtures/detail-longwait.json'
import soft from './fixtures/detail-softened.json'
const path=a=>'/animals/'+a.id
async function show(a){
 const mock=mount(path(a),a)
 await s.findByRole('heading',{name:a.name})
 expect(mock).toHaveBeenCalledWith('/api'+path(a))
 expect(mock).toHaveBeenCalledTimes(1)
}
const probability=a=>'Animals with this profile had about a '+Math.round(a.prediction.calPlong*100)+'% chance of still waiting after 100 days'
function estimate(a){
 s.getByText(probability(a))
 const size=['','small ','medium ','large ','extra large '][a.size]
 const species=a.type===1?'dog':'cat'
 const subject=a.quantity>1?'this group of '+a.quantity+' '+size+species+'s':'a '+size+species
 s.getByText('at an assumed '+usd(a.pricing.dailyCost)+'/day for '+subject+' — see Method & Cost')
 s.getByText(usd(a.pricing.remainingCost))
}
test('T-W7 normal',async()=>{
 await show(normal);s.getByText(normal.prediction.display.label);s.getByText('Estimated wait until adoption.');estimate(normal);honesty()
})
test('T-W8 long wait',async()=>{
 await show(long);s.getByText('100+ days');s.getByText(threshold);estimate(long)
 const page=document.body.cloneNode(true)
 page.querySelector('.description').textContent=''
 scan(page,probability(long))
})
test.each([normal,long,soft])('T-W9 identity and Appendix F $petId',async a=>{
 await show(a)
 const identity=document.querySelector('.identity')
 const values=Object.fromEntries([...identity.querySelectorAll('dt')].map(dt=>[dt.textContent,dt.nextElementSibling.textContent]))
 const care=['','Yes','No','Not sure']
 expect(values).toEqual({Species:a.type===1?'Dog':'Cat',Breed:a.breed,Sex:'Female',Age:a.ageMonths+' months',Size:'Medium',Colors:a.color,Health:'Healthy',Vaccinated:care[a.vaccinated],Dewormed:care[a.dewormed],Sterilized:care[a.sterilized]})
 within(identity).getByText(a.name)
 within(identity).getByText(a.fee?'Adoption fee: RM '+a.fee:'No adoption fee')
 within(identity).getByText(a.seed?'Demo listing — historical PetFinder.my data':'Added by a rescuer')
 const page=document.body.cloneNode(true)
 const description=page.querySelector('.description')
 expect(description.textContent).toBe(a.description)
 description.textContent=''
 expect(page.querySelector('.identity').textContent).not.toMatch(/\bstate\b/i)
 const items=[...page.querySelectorAll('.reasons li')]
 const {up,favor}=a.prediction.reasons
 expect(items.map(el=>el.textContent)).toEqual([...up,...favor].map(r=>r.text))
 items.forEach(el=>el.textContent='')
 expect(page.outerHTML).not.toContain(String(a.state))
})
test('T-W9 unknown health',async()=>{
 // SYNTHETIC (in-test): unmapped health
 await show({...normal,health:999})
 expect(s.getByText('Health').nextElementSibling.textContent).toBe('Not recorded')
})
const heading='Why the model expects a longer wait'
const favorHeading='Working in their favor'
test('T-W10 only served reasons and framing',async()=>{
 await show(normal)
 const {up,favor}=normal.prediction.reasons
 const section=document.querySelector('.reasons')
 const frame='These are patterns the model found in past listings — associations, not certainties.'
 expect(section.textContent).toBe([heading,frame,...up.map(r=>r.text),favorHeading,...favor.map(r=>r.text)].join(''))
 expect([...section.querySelectorAll('ul')].map(list=>[...list.children].map(li=>li.textContent))).toEqual([up,favor].map(items=>items.map(r=>r.text)))
})
test('T-W10 empty favor',async()=>{
 // SYNTHETIC (in-test): clear reasons.favor
 const a=structuredClone(normal);a.prediction.reasons.favor=[]
 await show(a);expect(s.queryByText(favorHeading)).toBeNull()
})
test('T-W10 softened',async()=>{
 await show(soft);s.getByText('No single dominant factor — the estimate comes from the whole profile; the largest contributor is:')
 expect(s.queryByText(heading)).toBeNull()
})
import half from './fixtures/synthetic-detail-partfunded.json'
import full from './fixtures/synthetic-detail-fullyfunded.json'
import over from './fixtures/synthetic-detail-overfunded.json'
// SYNTHETIC: part-, fully and overfunded pricing
// SYNTHETIC (in-test): zero remainingCost and fundsRaised
const zero={...full,pricing:{...full.pricing,remainingCost:0,fundsRaised:0}}
test.each([[half,50],[full,100],[over,100],[zero,100]])('T-W11 progress %#',async(a,value)=>{
 await show(a)
 s.getByText(usd(a.pricing.fundsRaised)+' pledged of an estimated '+usd(a.pricing.remainingCost)+' remaining cost of care')
 const bar=s.getByRole('progressbar')
 expect(bar).toHaveAttribute('aria-valuenow',String(value))
 expect(bar).toHaveAttribute('aria-valuemin','0')
 expect(bar).toHaveAttribute('aria-valuemax','100')
 expect(!!s.queryByText('Fully sponsored')).toBe(value===100)
})
// Normal ceil(49.95744680851064/30)=2, 249.7872340425532/2 > 50.
// Long ceil(100/30)=4, 1330/4=332.50. Both use the $50 ceiling.
test.each([normal,long])('T-W11 tiers $petId',async a=>{
 await show(a)
 const panel=within(document.querySelector('.panel'))
 for(const n of [5,10,15,25,50])panel.getByText('$'+n+' / month')
 panel.getByText('Custom — from $1/month')
 expect(panel.getByText('Suggested').parentElement).toHaveTextContent('$50 / month')
 const button=panel.getByRole('button',{name:'Sponsorship opens soon'})
 expect(button.tagName).toBe('BUTTON');expect(button).toHaveAttribute('disabled')
})
import adopted from './fixtures/synthetic-detail-adopted.json'
import pending from './fixtures/synthetic-detail-pending.json'
import pricingPending from './fixtures/synthetic-detail-pricing-pending.json'
import {createMemoryRouter,RouterProvider} from 'react-router-dom'
import {act} from '@testing-library/react'
// SYNTHETIC: adopted and both pending details
// SYNTHETIC (in-test): null prediction and pricing on adopted detail
test.each([pending,pricingPending,adopted,{...adopted,prediction:null,pricing:null}])('T-W12 listing state %#',async a=>{
 await show(a)
 expect(!!s.queryByText('Adopted')).toBe(!!a.adoptedAt)
 expect(!!s.queryByText('Estimate pending')).toBe(!a.pricing)
 for(const section of ['.estimate','.reasons'])expect(!!document.querySelector(section)).toBe(!!a.pricing)
 expect(document.querySelector('.panel, [role=progressbar], button')).toBeNull()
 expect(document.body.textContent).not.toMatch(/roll(ed)?[ -]?over/i)
})
test('T-W12 404',async()=>{
 const mock=vi.fn();vi.stubGlobal("fetch",mock)
 mock.mockResolvedValueOnce(reply({error:{code:'not_found',message:'Animal not found'}},404)).mockResolvedValue(reply({animals:[]}))
 render(<MemoryRouter initialEntries={[path(normal)]}><App/></MemoryRouter>)
 await s.findByText('That animal could not be found.')
 expect(document.querySelector('footer')).toBeVisible()
 const link=s.getByText('Browse animals')
 expect(link).toHaveAttribute('href','/');fireEvent.click(link)
 await s.findByText('No animals are listed yet.')
})
test('T-W12 retry',async()=>{
 const mock=vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(reply(normal))
 vi.stubGlobal('fetch',mock)
 render(<MemoryRouter initialEntries={[path(normal)]}><App/></MemoryRouter>)
 fireEvent.click(await s.findByText('Retry'));await s.findByText(normal.name)
 expect(mock).toHaveBeenCalledTimes(2)
})
test('T-W12 change route',async()=>{
 let resolve
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(reply(normal)).mockImplementationOnce(()=>new Promise(r=>resolve=r)))
 const router=createMemoryRouter([{path:'*',element:<App/>}],{initialEntries:[path(normal)]})
 render(<RouterProvider router={router}/>)
 await s.findByText(normal.name)
 await act(async()=>{await router.navigate(path(long))})
 s.getByText('Loading…');expect(s.queryByText(normal.name)).toBeNull()
 resolve(reply(long));await s.findByText(long.name);expect(s.queryByText(normal.name)).toBeNull()
 expect(fetch).toHaveBeenLastCalledWith('/api'+path(long))
})
