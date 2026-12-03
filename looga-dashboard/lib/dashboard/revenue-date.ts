export function eventDateLabel(date?:string){
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return 'Date indisponible'
 const parsed=new Date(date+'T00:00:00Z');return Number.isNaN(parsed.getTime())?'Date indisponible':new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Abidjan'}).format(parsed)
}

