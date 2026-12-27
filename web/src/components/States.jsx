import {useState,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {ApiError} from '../api'
export default function Load({request,id,children}){
 const [attempt,retry]=useState(0)
 const [result,set]=useState({})
 useEffect(()=>{
 let current=true
 request(id).then(data=>{if(current)set({data})},error=>{if(current)set({error})})
 return ()=>{current=false}
 },[request,id,attempt])
 const {data,error}=result
 if(id && error instanceof ApiError && error.status===404)return <section><p>That animal could not be found.</p><Link to="/">Browse animals</Link></section>
 if(error)return <section role="alert">We couldn't load this page. <button onClick={()=>{set({});retry(attempt+1)}}>Retry</button></section>
 return data?children(data):<p role="status">Loading…</p>
}
