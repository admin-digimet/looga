/** Four public families; stored legacy keys remain stable. */
export const CATEGORY_GROUPS = [
 {value:'soirees',label:'Soirées & Clubs',keys:['soirees']},
 {value:'concerts',label:'Concerts & Live',keys:['concerts','tournee','theatre','humour']},
 {value:'festival',label:'Festivals & Open Air',keys:['festival','culture','sports','auto_moto']},
 {value:'autre',label:'Lifestyle & Expériences',keys:['workshops','gastronomie','conferences','networking','mode','famille','religieux','cinema','caritatif','enfants','gaming','salon','bien_etre','autre']},
] as const;
export type CatalogCategory=(typeof CATEGORY_GROUPS)[number]['value'];
export type LegacyCategory=(typeof CATEGORY_GROUPS)[number]['keys'][number];
export function categoryGroup(value:unknown){return CATEGORY_GROUPS.find(g=>(g.keys as readonly unknown[]).includes(value));}
export function categoryValue(value:unknown):CatalogCategory|'' {return categoryGroup(value)?.value??'';}
export function categoryLabel(value:unknown):string{return categoryGroup(value)?.label??CATEGORY_GROUPS.find(g=>g.label===value)?.label??(value==='tout'?'Tous':'Catégorie à confirmer');}
export function categoryKeys(value:unknown):LegacyCategory[]{return [...(categoryGroup(value)?.keys??[])];}
