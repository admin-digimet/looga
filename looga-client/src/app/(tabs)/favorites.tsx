import { FlashList } from '@shopify/flash-list';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventCard } from '@/components/events/EventCard';
import { Colors } from '@/constants/colors';
import { Fonts, FontSize } from '@/constants/typography';
import { useSavedStore } from '@/lib/store/savedStore';
import type { Event } from '@/types/event';
import {favoriteHistory,type FavoritePeriod} from '../../../../packages/event-ui/favorite-history';

export default function FavoritesScreen() {
  const { savedEvents, savedIds, ready, pending, status, detailsFailed, sync, recoveryCount, recoverLocal, dismissRecovery, remove } = useSavedStore();

  const [period,setPeriod]=useState<FavoritePeriod>('active');
  const rows=favoriteHistory(savedIds,savedEvents,new Date().toISOString());
  const visible=rows.filter(r=>r.period===period);
  const renderItem = useCallback(({item}:{item:{id:string;period:FavoritePeriod;event?:Event}}) => (
    <View style={styles.cardWrapper}>
      {item.event&&item.period==='active'?<EventCard event={item.event}/>:<View style={{padding:16,gap:8}}><Text style={styles.emptyText}>{item.event?.name??'Événement indisponible'}</Text><Text style={styles.emptyHint}>{item.event?item.event.status==='cancelled'?'Annulé':'Terminé':'Informations actuellement inaccessibles.'}</Text><TouchableOpacity accessibilityRole="button" onPress={()=>remove(item.id)}><Text style={{color:'#ff791f'}}>Retirer des favoris</Text></TouchableOpacity></View>}
    </View>
  ), [remove]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Favoris</Text>
        {savedIds.length > 0 && (
          <Text style={styles.count}>{savedIds.length} événement{savedIds.length > 1 ? 's' : ''}</Text>
        )}
      </View>

      {ready && recoveryCount > 0 && <View style={{padding:16,gap:8}}><Text style={styles.emptyText}>Retrouve tes favoris</Text><Text style={styles.emptyHint}>{recoveryCount} événement(s) enregistré(s) sur cet appareil peuvent être récupérés dans ton espace actuel.</Text><TouchableOpacity accessibilityRole="button" onPress={()=>recoverLocal()}><Text style={[styles.emptyText,{color:'#ff791f'}]}>Récupérer mes favoris</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" onPress={dismissRecovery}><Text style={styles.emptyHint}>Non, merci</Text></TouchableOpacity></View>}
      {pending > 0 && <Text style={styles.count}>{pending} modification(s) en attente de synchronisation.</Text>}
      {(status === 'error' || detailsFailed) && <TouchableOpacity accessibilityRole="button" onPress={()=>void sync()}><Text style={styles.count}>Synchronisation ou chargement indisponible. Réessayer</Text></TouchableOpacity>}
      <View style={{flexDirection:'row',flexWrap:'wrap',padding:12,gap:8}}>{([{id:'active',label:'À venir / En cours'},{id:'history',label:'Passés'},{id:'unavailable',label:'Indisponibles'}] as const).map(tab=><TouchableOpacity key={tab.id} accessibilityRole="button" accessibilityState={{selected:period===tab.id}} onPress={()=>setPeriod(tab.id)} style={{padding:8,borderWidth:1,borderColor:period===tab.id?'#ff791f':Colors.textMuted,borderRadius:18}}><Text style={{color:period===tab.id?'#ff791f':Colors.text}}>{tab.label} ({rows.filter(r=>r.period===tab.id).length})</Text></TouchableOpacity>)}</View>
      {!ready ? <ActivityIndicator accessibilityLabel="Chargement des favoris"/> : <FlashList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyWrapper}>
            <Text style={styles.emptyIcon}>♡</Text>
            <Text style={styles.emptyText}>Aucun favori dans cette rubrique</Text>
            <Text style={styles.emptyHint}>
              Appuie sur ♡ sur un événement pour le retrouver ici.
            </Text>
          </View>
        }
      />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  title: {
    fontFamily: Fonts.headingBold,
    fontSize: 28,
    color: Colors.text,
    letterSpacing: -0.5,
  },
  count: {
    fontFamily: Fonts.body,
    fontSize: FontSize.sm,
    color: Colors.textMuted,
  },
  listContent: { paddingBottom: 24 },
  cardWrapper: { paddingHorizontal: 16, paddingTop: 8 },
  emptyWrapper: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 60,
    gap: 10,
  },
  emptyIcon: {
    fontSize: 40,
    color: Colors.textMuted,
  },
  emptyText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: FontSize.base,
    color: Colors.text,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: Fonts.body,
    fontSize: FontSize.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
