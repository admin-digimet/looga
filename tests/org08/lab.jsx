import {InboxProvider,Bell,Center,PreferencesPanel} from '@/components/notifications/Inbox'
import Communications from '../../back-office/app/(admin)/communications/Communications'
import {createRoot} from 'react-dom/client'
const path=location.pathname
createRoot(document.getElementById('lab')).render(path==='/admin'?<Communications/>:<InboxProvider uid="lab" agent={path==='/agent'}><Bell/>{path==='/preferences'?<PreferencesPanel/>:<Center/>}</InboxProvider>)
