import {useState} from 'react';
import {ScrollView,Text,View,TouchableOpacity,Switch,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {useRecommendationPreferences} from '@/hooks/useRecommendationPreferences';
import {Colors} from '@/constants/colors';
import {Fonts} from '@/constants/typography';
import {CATEGORY_GROUPS} from '../../../packages/event-ui/category-catalog';
import {CITIES,normalizeCity} from '../../../packages/event-ui/city-catalog';
import type {VisitorPreferences} from '../../../packages/event-ui/visitor-preferences';
export default function RecommendationPreferencesScreen(){
 const model=useRecommendationPreferences();
 return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content}><TouchableOpacity accessibilityRole="button" onPress={()=>router.back()}><Text style={styles.text}>‹ Retour</Text></TouchableOpacity><Text style={styles.title}>Mes recommandations</Text>{model.ready?<Editor key={model.accountKey ?? 'unavailable'} initial={model.preferences} save={model.save} reset={model.reset}/>:<Text style={styles.text}>Connecte-toi pour gérer tes préférences.</Text>}</ScrollView></SafeAreaView>
}
function Editor({initial,save,reset}:{initial:VisitorPreferences;save:(v:VisitorPreferences)=>boolean;reset:()=>boolean}){
 const [draft,setDraft]=useState(initial);
 const [message,setMessage]=useState('');
 const toggle=<T extends string,>(values:T[],v:T)=>values.includes(v)?values.filter(x=>x!==v):[...values,v];
 return <View style={{gap:16}}>
 <View style={styles.row}><Text style={styles.label}>Personnaliser mes recommandations</Text><Switch accessibilityLabel="Personnaliser mes recommandations" value={draft.enabled} onValueChange={enabled=>setDraft(d=>({...d,enabled}))}/></View>
 <Text style={styles.heading}>Catégories préférées</Text>
 {CATEGORY_GROUPS.map(g=><TouchableOpacity key={g.value} disabled={!draft.enabled} accessibilityRole="button" accessibilityState={{selected:draft.categories.includes(g.value),disabled:!draft.enabled}} onPress={()=>setDraft(d=>({...d,categories:toggle(d.categories,g.value)}))} style={[styles.chip,draft.categories.includes(g.value)&&styles.selected,!draft.enabled&&styles.disabled]}><Text style={styles.text}>{g.label}</Text></TouchableOpacity>)}
 <Text style={styles.heading}>Villes préférées</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{CITIES.map(c=>{const city=normalizeCity(c);return city?<TouchableOpacity key={city} disabled={!draft.enabled} accessibilityRole="button" accessibilityState={{selected:draft.cities.includes(city),disabled:!draft.enabled}} onPress={()=>setDraft(d=>({...d,cities:toggle(d.cities,city)}))} style={[styles.chip,draft.cities.includes(city)&&styles.selected,!draft.enabled&&styles.disabled]}><Text style={styles.text}>{city}</Text></TouchableOpacity>:null})}</View>
 <View style={styles.row}><Text style={styles.label}>Utiliser mes favoris</Text><Switch accessibilityLabel="Utiliser mes favoris" disabled={!draft.enabled} value={draft.useFavorites} onValueChange={useFavorites=>setDraft(d=>({...d,useFavorites}))}/></View>
 <View style={styles.row}><Text style={styles.label}>Utiliser mon historique d’achat</Text><Switch accessibilityLabel="Utiliser mon historique d’achat" disabled={!draft.enabled} value={draft.usePurchases} onValueChange={usePurchases=>setDraft(d=>({...d,usePurchases}))}/></View>
 <Text style={styles.caption}>Préférences conservées sur cet appareil. Aucune position GPS enregistrée. Les catégories, villes et favoris autorisés sont utilisés pour le classement. L’historique d’achat sera raccordé ultérieurement.</Text>
 <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={()=>setMessage(save(draft)?'Préférences enregistrées.':'Impossible d’enregistrer.')}><Text style={styles.buttonText}>Enregistrer mes préférences</Text></TouchableOpacity>
 <TouchableOpacity accessibilityRole="button" onPress={()=>{if(reset()){setDraft({enabled:true,categories:[],cities:[],useFavorites:false,usePurchases:false});setMessage('Préférences réinitialisées.');}else setMessage('Impossible de réinitialiser.');}}><Text style={styles.text}>Réinitialiser mes préférences</Text></TouchableOpacity><Text accessibilityLiveRegion="polite" style={styles.caption}>{message}</Text>
 </View>
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:Colors.bg},content:{padding:20,gap:20},title:{fontFamily:Fonts.headingBold,fontSize:26,color:Colors.text},heading:{fontFamily:Fonts.headingBold,fontSize:17,color:Colors.text},text:{fontFamily:Fonts.body,fontSize:15,color:Colors.text},label:{flex:1,fontFamily:Fonts.body,fontSize:15,color:Colors.text},caption:{fontFamily:Fonts.body,fontSize:13,color:Colors.textMuted},row:{flexDirection:'row',alignItems:'center',gap:12},chip:{padding:12,borderRadius:12,borderWidth:1,borderColor:Colors.border,backgroundColor:Colors.surface},selected:{borderColor:Colors.orange},disabled:{opacity:.5},button:{backgroundColor:Colors.orange,borderRadius:12,padding:14},buttonText:{fontFamily:Fonts.bodySemiBold,color:'#fff',textAlign:'center'}})
