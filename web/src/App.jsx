import {Routes,Route,Link,useParams} from 'react-router-dom'
import BrowsePage from './pages/BrowsePage'
import AnimalPage from './pages/AnimalPage'
function Detail(){
 const {id}=useParams()
 return <AnimalPage key={id} id={id}/>
}
export default function App(){
 return <>
 <header><Link to="/"><span aria-hidden="true">♥</span> StayFund</Link></header>
 <main><Routes>
 <Route path="/" element={<><aside>Demo — listings include historical PetFinder.my data from Kaggle; all sponsorships are simulated. Predictions are estimates.</aside><BrowsePage/></>}/>
 <Route path="/animals/:id" element={<Detail/>}/>
 </Routes></main>
 <footer><p>StayFund demo. Predictions are estimates from a model trained on historical PetFinder.my listings (Malaysia, via Kaggle); real waits vary. Sponsorships are simulated — no real money moves.</p>
 <p>The listings are Kaggle competition datasets, used non-commercially in this demo under the competition's data rules.</p></footer></>
}
