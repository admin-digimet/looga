import {createRoot} from 'react-dom/client'
import Dashboard from '@/app/(dashboard)/page'
import Events from '@/app/(dashboard)/events/page'
window.calls=[]
const page=location.pathname==='/events'?Events:Dashboard
page({searchParams:Promise.resolve(Object.fromEntries(new URLSearchParams(location.search)))}).then(v=>createRoot(document.getElementById('lab')).render(v))
