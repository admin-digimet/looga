import EventsOverview from '@/components/events/preview/EventsOverview'
import {parseScope} from '@/lib/events/list-filters'
export default async function EventsPreviewPage({searchParams}:{searchParams:Promise<{status?:string|string[]}>}){
 const {status}=await searchParams
 return <EventsOverview key={parseScope(status)} initialScope={parseScope(status)}/>
}
