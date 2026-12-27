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

import {animals} from './fixtures/browse.json'
import funded from './fixtures/synthetic-summary-fullyfunded.json'
const cards=()=>[...document.querySelectorAll('article')]
async function browse(list=animals){
 const mock=mount('/',{animals:list})
 await s.findByText(list.length+(list.length===1?' animal':' animals'))
 expect(mock).toHaveBeenCalledWith('/api/animals')
 return mock
}
function order(list){
 expect(cards().map(c=>c.querySelector('a').getAttribute('href'))).toEqual(list.map(a=>'/animals/'+a.id))
 s.getByText(list.length+' animals')
}
test.each([false,true])('T-W1 reversed=%s',async reverse=>{
 const list=reverse?[...animals].reverse():animals
 await browse(list);order(list)
})
test('T-W2 first card',async()=>{
 await browse()
 const a=animals[0],card=cards()[0],link=card.querySelector('a'),q=within(link)
 expect(link).toHaveAttribute('href','/animals/'+a.id)
 q.getByText('CD');q.getByText(a.name)
 expect(link).toHaveTextContent('Cat · '+a.breed+' · 3 months')
 q.getByRole('heading',{name:'Estimated wait'})
 q.getByText(a.prediction.display.label);q.getByText(a.prediction.longWait?threshold:'Estimated wait until adoption.')
 expect(!!q.queryByText('Long-wait risk')).toBe(a.prediction.longWait)
 for(const [title,key] of Object.entries({'Estimated cost of care per day':'dailyCost','Estimated remaining cost of care':'remainingCost','Pledged so far':'fundsRaised','Still needed':'needScore'}))
 expect(q.getByText(title).nextElementSibling.textContent).toBe(usd(a.pricing[key]))
 const button=within(card).getByRole('button',{name:'Sponsorship opens soon'})
 expect(button).toBeDisabled();expect(link).not.toContainElement(button)
})
test('T-W2 unnamed',async()=>{
 // SYNTHETIC (in-test): blank name
 await browse([{...animals[0],name:''}]);s.getByText('Unnamed')
})
test('T-W3 long wait',async()=>{
 await browse()
 const card=cards()[animals.findIndex(a=>a.prediction.longWait)]
 for(const str of ['100+ days',threshold,'Long-wait risk'])within(card).getByText(str)
 scan(card);expect(card.outerHTML).not.toMatch(/rawDays|rawPlong/)
})
const click=name=>fireEvent.click(s.getByText(name))
test('T-W4 ordered filters',async()=>{
 const mock=await browse()
 const dogs=animals.filter(a=>a.type===1),long=a=>a.prediction.longWait
 order(animals);click('Dogs');order(dogs);click('Cats');order(animals.filter(a=>a.type===2))
 click('All');click('Long-wait only');order(animals.filter(long))
 click('Dogs');order(dogs.filter(long));click('All');click('Long-wait only');order(animals)
 expect(mock).toHaveBeenCalledTimes(1)
})
test('T-W4 no matches',async()=>{
 await browse(animals.filter(a=>a.type===1));click('Cats');order([]);s.getByText('No animals match those filters.')
})
test('T-W5 disclosures',async()=>{
 await browse();honesty();s.getByText('Demo — listings include historical PetFinder.my data from Kaggle; all sponsorships are simulated. Predictions are estimates.')
})
test('T-W6 funded',async()=>{
 // SYNTHETIC: fully funded summary
 await browse([funded]);s.getByText('Fully sponsored')
 expect(s.getByText('Still needed').nextElementSibling.textContent).toBe('$0.00')
})

test('T-W14 loading while fetch is pending', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  render(<MemoryRouter><App /></MemoryRouter>)
  expect(s.getByRole('status')).toHaveTextContent('Loading…')
})

test('T-W14 network failure and successful retry', async () => {
  const mock = vi.fn().mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(reply({ animals }))
  vi.stubGlobal('fetch', mock)
  render(<MemoryRouter><App /></MemoryRouter>)
  expect(await s.findByRole('alert')).toHaveTextContent("We couldn't load this page.")
  fireEvent.click(s.getByRole('button', { name: 'Retry' }))
  await s.findByText('60 animals')
  expect(mock).toHaveBeenCalledTimes(2)
  expect(mock).toHaveBeenLastCalledWith('/api/animals')
  order(animals)
})

test('T-W14 empty database', async () => {
  await browse([])
  expect(s.getByText('No animals are listed yet.')).toBeVisible()
  expect(cards()).toHaveLength(0)
})
