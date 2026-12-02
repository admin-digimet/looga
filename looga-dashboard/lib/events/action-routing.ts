import type {Space} from './command-model'
export function actionSpace(label:string):Space|undefined{
 switch(label){case 'Billetterie':return 'Billetterie';case 'Agents':return 'Équipe';case 'Consulter le bilan':case 'Exporter le bilan':return label==='Consulter le bilan'?'Statistiques':undefined;default:return undefined}
}
