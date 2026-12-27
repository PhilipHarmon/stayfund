const url=(import.meta.env.VITE_API_URL || '')+'/api/animals'
export class ApiError extends Error {
 constructor(status,error){
 super(error?.message ?? 'Unable to load animals')
 this.name='ApiError'
 this.status=status
 this.code=error?.code ?? 'unavailable'
 }
}
async function read(path){
 let response,body
 try{response=await fetch(path);body=await response.json()}
 catch{throw new ApiError(0)}
 if(!response.ok)throw new ApiError(response.status,body?.error)
 return body
}
export const getAnimals=()=>read(url)
export const getAnimal=id=>read(url+'/'+encodeURIComponent(id))
