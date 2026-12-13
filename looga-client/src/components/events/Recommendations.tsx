import {useCallback} from 'react';
import {ScrollView,View,Text,TouchableOpacity,StyleSheet,ActivityIndicator} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {useQuery} from '@tanstack/react-query';
import {Sparkles} from 'lucide-react-native';
import {FeaturedCard} from '@/components/events/FeaturedCard';
import {Colors} from '@/constants/colors';
import {Fonts} from '@/constants/typography';
import {useRecommendationPreferences} from '@/hooks/useRecommendationPreferences';
import {getRecommendationCandidates} from '@/lib/api/events';
import {publicRecommendations} from '../../../../packages/event-ui/public-recommendations';
import {diversifyRecommendations} from '../../../../packages/event-ui/recommendation-diversity';
import {useSavedStore} from '@/lib/store/savedStore';
import {useAuthStore} from '@/lib/store/authStore';
import {favoriteAffinity} from '../../../../packages/event-ui/favorite-affinity';
import {preferenceKey} from '../../../../packages/event-ui/visitor-preferences';
import {getPurchaseSignals} from '@/lib/api/favorites';
import {purchaseAffinity} from '../../../../packages/event-ui/purchase-affinity';
export function Recommendations(){
 const {preferences,ready,accountKey}=useRecommendationPreferences();
 const accountId=useAuthStore(s=>!s.isLoading&&s.isAuthenticated?s.user?.id??null:null);
 const favoriteIds=useSavedStore(s=>s.savedIds);
 const favoriteKey=useSavedStore(s=>s.scopeKey);
 const favoriteReady=useSavedStore(s=>s.ready);
 const query=useQuery({queryKey:['public-recommendation-candidates'],queryFn:({signal})=>getRecommendationCandidates(signal),staleTime:30000});
 const refetch=query.refetch;
 useFocusEffect(useCallback(()=>{void refetch();},[refetch]));
 const purchaseConsent=!!accountId&&ready&&accountKey===preferenceKey(accountId)&&preferences.enabled&&preferences.usePurchases;
 const purchases=useQuery({queryKey:['recommendation-purchases',purchaseConsent?accountId:null],queryFn:({signal})=>getPurchaseSignals(accountId!,signal),enabled:purchaseConsent,gcTime:0,staleTime:0,refetchOnMount:'always',retry:false});
 const purchaseProfile=purchaseAffinity(purchaseConsent&&purchases.isSuccess?purchases.data:[],purchaseConsent);
 const favoriteCategories=favoriteAffinity({accountId,preferenceKey:accountKey,expectedPreferenceKey:accountId?preferenceKey(accountId):null,scopeKey:favoriteKey,ready:ready&&favoriteReady,consent:preferences.enabled&&preferences.useFavorites,ids:favoriteIds,events:query.data??[]});
 const personalized=ready&&preferences.enabled&&(preferences.categories.length>0||preferences.cities.length>0||favoriteCategories.length>0||purchaseProfile.purchaseCategories.length>0);
 const asOf=new Date().toISOString();
 const profile={enabled:personalized,categories:personalized?preferences.categories:[],cities:personalized?preferences.cities:[],favoriteCategories,...purchaseProfile};
 const events=diversifyRecommendations(publicRecommendations(query.data??[],asOf,profile),profile,asOf).map(x=>x.event);
 if(!events.length&&!query.isPending&&!query.isError)return null;
 return <View style={styles.section}><View style={styles.header}><Sparkles size={18} color={Colors.orange}/><View style={{flex:1}}><Text style={styles.title}>{personalized?'Pour toi':'À découvrir'}</Text><Text style={styles.subtitle}>{personalized?'Des sorties selon tes préférences.':'Des événements à découvrir en ce moment.'}</Text></View>{ready&&<TouchableOpacity accessibilityRole="button" onPress={()=>router.push('/recommendation-preferences')}><Text style={styles.link}>Mes préférences</Text></TouchableOpacity>}</View>
 {query.isPending?<ActivityIndicator color={Colors.orange}/>:query.isError?<TouchableOpacity accessibilityRole="button" onPress={()=>void refetch()} style={{paddingHorizontal:16}}><Text style={styles.subtitle}>Recommandations indisponibles. Réessayer</Text></TouchableOpacity>:<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>{events.map(event=><FeaturedCard key={event.id} event={event}/>)}</ScrollView>}
 </View>;
}
const styles=StyleSheet.create({section:{marginBottom:16},header:{flexDirection:'row',alignItems:'flex-start',gap:8,paddingHorizontal:16,paddingBottom:12},title:{fontFamily:Fonts.headingBold,fontSize:18,color:Colors.text},subtitle:{fontFamily:Fonts.body,fontSize:12,color:Colors.textMuted},link:{fontFamily:Fonts.bodySemiBold,fontSize:12,color:Colors.orange},scroll:{paddingLeft:16,paddingRight:4,paddingBottom:8}});
