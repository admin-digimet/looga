import { useFocusEffect } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { CalendarDays, Flame, Search, Tag, X, MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventCard } from '@/components/events/EventCard';
import { Colors } from '@/constants/colors';
import { Fonts, FontSize } from '@/constants/typography';
import { useQuery } from '@tanstack/react-query';
import { useVisitorLocation } from '@/hooks/useVisitorLocation';
import { getNearbyCandidates } from '@/lib/api/events';
import { nearbyEvents, formatDistance, NEARBY_RADII, DEFAULT_NEARBY_RADIUS, type NearbyRadius } from '../../../../packages/event-ui/nearby';
import { useSearchEvents } from '@/hooks/useEvents';
import type { Event, EventCategory } from '@/types/event';

type QuickFilter = 'all' | 'weekend' | 'free';

import { CITIES } from '../../../../packages/event-ui/city-catalog';
import { CATEGORY_GROUPS } from '../../../../packages/event-ui/category-catalog';
const CATEGORIES: {key:EventCategory;label:string}[] = [{key:'tout',label:'Tous'},...CATEGORY_GROUPS.map(g=>({key:g.value,label:g.label}))];

const QUICK_FILTERS: {
  key: QuickFilter;
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
}[] = [
  { key: 'all',     label: 'Populaires',   Icon: Flame },
  { key: 'weekend', label: 'Ce week-end',  Icon: CalendarDays },
  { key: 'free',    label: 'Gratuit',      Icon: Tag },
];

export default function ExploreScreen() {
  const location = useVisitorLocation();
  const clearLocation = location.clear;
  useFocusEffect(useCallback(() => () => clearLocation(), [clearLocation]));
  const [radius,setRadius] = useState<NearbyRadius>(DEFAULT_NEARBY_RADIUS);
  const nearby = location.status==='ready' && location.position!==null;
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<EventCategory>('tout');
  const [city, setCity] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');

  // Debounce : on n'interroge le serveur qu'après 350 ms de pause de frappe.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Quick filters → filtres serveur (parité web).
  const price = quickFilter === 'free' ? 'free' : 'all';
  const period = quickFilter === 'weekend' ? 'weekend' : 'all';

  const { data, isLoading, isError, fetchNextPage, isFetchingNextPage, hasNextPage, refetch } =
    useSearchEvents({ q: debouncedSearch, category, price, period, cities: city ? [city] : [] });

  const candidates = useQuery({queryKey:['native-nearby-candidates',debouncedSearch,category,price,period,city],queryFn:({signal})=>getNearbyCandidates({q:debouncedSearch,category,price,period,cities:city?[city]:[]},signal),enabled:nearby,gcTime:0,staleTime:0});
  const ranked = nearby && location.position && candidates.data ? nearbyEvents(candidates.data,location.position,radius).map(({event,distanceKm})=>({...event,distanceKm})) : [];
  const events: Event[] = nearby ? ranked : data?.pages.flatMap((page) => page.data) ?? [];
  const total = nearby ? ranked.length : data?.pages[0]?.total ?? events.length;
  const loading = nearby ? candidates.isPending : isLoading;
  const failed = nearby ? candidates.isError : isError;

  const handleEndReached = useCallback(() => {
    if (!nearby && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [nearby, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(({ item }: { item: Event }) => (
    <View style={styles.cardWrapper}>
      {item.distanceKm !== undefined && <Text style={styles.distance}>{formatDistance(item.distanceKm)}</Text>}
      <EventCard event={item} />
    </View>
  ), []);

  const ListHeader = (
    <View>
      {/* Barre de recherche */}
      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <Search size={17} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Que veux-tu faire aujourd'hui ?"
            placeholderTextColor={Colors.textMuted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            spellCheck={false}
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={15} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filtres rapides (row 1) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersScroll}
      >
        {QUICK_FILTERS.map(({ key, label, Icon }) => (
          <TouchableOpacity
            key={key}
            style={[styles.quickChip, quickFilter === key && styles.quickChipActive]}
            onPress={() => setQuickFilter(key)}
            activeOpacity={0.7}
          >
            <Icon
              size={13}
              color={quickFilter === key ? Colors.bg : Colors.textMuted}
            />
            <Text style={[styles.quickLabel, quickFilter === key && styles.quickLabelActive]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity accessibilityRole="button" accessibilityState={{selected:nearby}} style={[styles.quickChip,nearby&&styles.quickChipActive]} onPress={()=>{if(nearby||location.status==='requesting')location.clear();else void location.request();}}>
          <MapPin size={13} color={nearby?Colors.bg:Colors.textMuted}/><Text style={[styles.quickLabel,nearby&&styles.quickLabelActive]}>{nearby?'Désactiver la proximité':location.status==='requesting'?'Annuler':'À proximité'}</Text>
        </TouchableOpacity>
      </ScrollView>
      {location.status==='requesting' && <Text accessibilityLiveRegion="polite" style={styles.resultsCount}>Localisation en cours…</Text>}
      {(location.status==='denied'||location.status==='unavailable') && <View><Text accessibilityLiveRegion="polite" style={styles.resultsCount}>Position indisponible. Choisis une ville ou réessaie.</Text>{location.status==='denied'&&!location.canAskAgain&&<TouchableOpacity accessibilityRole="button" onPress={()=>{void Linking.openSettings().catch(()=>{});}}><Text style={styles.resultsCount}>Ouvrir les paramètres</Text></TouchableOpacity>}</View>}
      {nearby && <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersScroll}>{NEARBY_RADII.map(r=><TouchableOpacity key={r} accessibilityRole="button" accessibilityState={{selected:r===radius}} style={[styles.filterChip,r===radius&&styles.filterChipActive]} onPress={()=>setRadius(r)}><Text style={[styles.filterLabel,r===radius&&styles.filterLabelActive]}>{r} km</Text></TouchableOpacity>)}</ScrollView><Text style={styles.resultsCount}>Du plus proche au plus éloigné · à vol d’oiseau</Text></View>}

      {/* Catégories (row 2) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersScroll}
      >
        {CATEGORIES.map(({ key, label }) => (
          <TouchableOpacity
            key={key}
            style={[styles.filterChip, category === key && styles.filterChipActive]}
            onPress={() => setCategory(key)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterLabel, category === key && styles.filterLabelActive]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {(
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersScroll}>
          {['', ...CITIES].map(value => (
            <TouchableOpacity key={value || 'all-cities'} accessibilityRole="button" accessibilityState={{ selected: city === value }} style={[styles.filterChip, city === value && styles.filterChipActive]} onPress={() => setCity(value)} activeOpacity={0.7}>
              <Text style={[styles.filterLabel, city === value && styles.filterLabelActive]}>{value || 'Toutes les villes'}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Compteur résultats */}
      {!loading && events.length > 0 && (
        <Text style={styles.resultsCount}>
          {total} événement{total !== 1 ? 's' : ''} trouvé{total !== 1 ? 's' : ''}
        </Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {loading ? (
        <View style={styles.flex}>
          {ListHeader}
          <ActivityIndicator color={Colors.orange} size="large" style={{ marginTop: 48 }} />
        </View>
      ) : failed ? (
        <View style={styles.flex}>
          {ListHeader}
          <View style={styles.emptyWrapper}>
            <Text style={styles.emptyText}>Une erreur est survenue.</Text>
            <TouchableOpacity onPress={() => {if(nearby)void candidates.refetch();else void refetch();}} style={styles.retryBtn}>
              <Text style={styles.retryText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlashList
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={
            !nearby && isFetchingNextPage
              ? <ActivityIndicator color={Colors.orange} style={styles.footer} />
              : null
          }
          ListEmptyComponent={
            <View style={styles.emptyWrapper}>
              <Text style={styles.emptyText}>Aucun événement trouvé.</Text>
            </View>
          }
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },

  searchRow: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: FontSize.base,
    color: Colors.text,
    padding: 0,
    backgroundColor: 'transparent',
  },

  filtersScroll: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },

  // Quick filters
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 100,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quickChipActive: {
    backgroundColor: Colors.text,
    borderColor: Colors.text,
  },
  quickLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: FontSize.sm,
    color: Colors.textMuted,
  },
  quickLabelActive: {
    color: Colors.bg,
  },

  // Category chips
  filterChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 100,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.orange,
    borderColor: Colors.orange,
  },
  filterLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: FontSize.sm,
    color: Colors.textMuted,
  },
  filterLabelActive: {
    color: Colors.surface,
  },

  resultsCount: {
    fontFamily: Fonts.body,
    fontSize: FontSize.sm,
    color: Colors.textMuted,
    paddingHorizontal: 16,
    paddingBottom: 8,
    paddingTop: 4,
  },

  listContent: { paddingBottom: 24 },
  distance: { color: Colors.orange, fontFamily: Fonts.bodyMedium, fontSize: FontSize.sm, paddingBottom: 4 },
  cardWrapper: { paddingHorizontal: 16, paddingTop: 8 },

  emptyWrapper: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: FontSize.base,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  retryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: Colors.surface,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  retryText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: FontSize.sm,
    color: Colors.text,
  },
  footer: { paddingVertical: 20 },
});
