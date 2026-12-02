import type {Lifecycle} from './types'
export type Action={label:string; sensitive?:boolean}
const a=(label:string,sensitive=false):Action=>({label,sensitive})
export const eventActions:Record<Lifecycle,{primary:Action;secondary:Action[]}>={
 draft:{primary:a('Reprendre'),secondary:[a('Prévisualiser'),a('Dupliquer'),a('Supprimer le brouillon',true)]},
 upcoming:{primary:a('Gérer l’événement'),secondary:[a('Modifier'),a('Billetterie'),a('Agents'),a('Prévisualiser'),a('Page publique'),a('Partager'),a('Dupliquer'),a('Annuler l’événement',true)]},
 live:{primary:a('Suivre les entrées'),secondary:[a('Billetterie'),a('Agents'),a('Page publique'),a('Partager'),a('Consulter le bilan')]},
 past:{primary:a('Consulter le bilan'),secondary:[a('Exporter le bilan'),a('Dupliquer')]},
 cancelled:{primary:a('Consulter le dossier'),secondary:[a('Exporter le bilan'),a('Dupliquer')]},
 unknown:{primary:a('Vérifier les dates'),secondary:[a('Modifier'),a('Prévisualiser')]}
}
export function confirmationText(action:Action,reserved:number){
 return action.label==='Annuler l’événement'?'Annulation simulée. '+(reserved>0?reserved+' places réservées : les participants et les remboursements devront être pris en charge avant toute annulation réelle.':'Aucune place réservée.'):'Suppression simulée du brouillon. Aucune donnée réelle ne sera supprimée.'
}
