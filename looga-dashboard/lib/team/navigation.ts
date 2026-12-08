export const tabs=['agents','assignments','activity'] as const
export type Tab=typeof tabs[number]
export const details=['overview','profile','assignments','activity'] as const
export type DetailTab=typeof details[number]
export function readNavigation(search:string){const p=new URLSearchParams(search),t=p.get('tab'),dt=p.get('detailTab');return {tab:tabs.find(x=>x===t)||'agents',id:p.get('agent'),detailTab:details.find(x=>x===dt)||'overview'}}
