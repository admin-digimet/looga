import type {Action,Outcome,State} from './contracts'
/** Local-only contract; no transport or persistence. */
export interface TeamProvider { initial(scenario?:string):State; dispatch(state:State,action:Action):Outcome }
