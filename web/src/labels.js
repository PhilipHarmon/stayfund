const care={1:'Yes',2:'No',3:'Not sure'}
const maps={
 type:{1:'Dog',2:'Cat'},plural:{1:'dogs',2:'cats'},
 gender:{1:'Male',2:'Female',3:'Mixed (group/litter)'},
 size:{0:'Not sure',1:'Small',2:'Medium',3:'Large',4:'Extra large'},
 health:{1:'Healthy',2:'Minor injury',3:'Serious injury'},
 vaccinated:care,dewormed:care,sterilized:care,
 furLength:{0:'Not sure',1:'Short',2:'Medium',3:'Long'}
}
export const label=(field,code)=>Object.hasOwn(maps[field],code)?maps[field][code]:'Not recorded'
