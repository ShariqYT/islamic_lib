import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeContext';
import { useFavorites } from '../favorites';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { TrackRow } from '../components/TrackRow';
import { Artwork } from '../components/Artwork';
import { SearchField } from '../components/ui';

type GroupKind = 'artists' | 'albums';
type Group = { name: string; tracks: PlayerTrack[]; artists: string[] };

export function LocalLibraryGroups({ kind, tracks, albumNames }: {
  kind: GroupKind;
  tracks: PlayerTrack[];
  albumNames: Record<string, string>;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const byName = new Map<string, PlayerTrack[]>();
    for (const track of tracks) {
      const name = kind === 'artists' ? (track.artist.trim() || 'Unknown artist') : (albumNames[track.id] || 'Singles and other recordings');
      byName.set(name, [...(byName.get(name) ?? []), track]);
    }
    return [...byName.entries()].map(([name, grouped]) => ({
      name,
      tracks: grouped,
      artists: [...new Set(grouped.map((track) => track.artist).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [albumNames, kind, tracks]);

  const selected = groups.find((group) => group.name === activeGroup) ?? null;
  const term = query.trim().toLocaleLowerCase();
  const visibleGroups = term ? groups.filter((group) => `${group.name} ${group.artists.join(' ')}`.toLocaleLowerCase().includes(term)) : groups;
  const visibleTracks = selected ? selected.tracks.filter((track) => !term || `${track.title} ${track.artist}`.toLocaleLowerCase().includes(term)) : [];
  const title = kind === 'artists' ? 'Artists' : 'Albums';

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        {selected ? <Pressable onPress={() => { setActiveGroup(null); setQuery(''); }} accessibilityRole="button" accessibilityLabel={`Back to ${title}`} style={styles.back}><Ionicons name="chevron-back" size={17} color={t.accent} /><Text style={styles.backText}>{title}</Text></Pressable> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>{selected?.name ?? title}</Text>
          <Text style={styles.subtitle}>{selected ? `${selected.tracks.length} recordings${kind === 'albums' && selected.artists.length ? ` · ${selected.artists.join(', ')}` : ''}` : `${groups.length} ${kind === 'artists' ? 'artists' : 'albums'} · On this device`}</Text>
        </View>
        {selected ? <Pressable onPress={() => player.playQueue(visibleTracks, 0)} style={styles.playButton}><Ionicons name="play" size={14} color={t.onAccent} /><Text style={styles.playText}>Play all</Text></Pressable> : null}
      </View>
      {!selected || selected.tracks.length > 0 ? <View style={styles.search}><SearchField value={query} onChangeText={setQuery} placeholder={selected ? `Search in ${selected.name}…` : `Search ${title.toLowerCase()}…`} /></View> : null}

      {selected ? (
        visibleTracks.length ? <FlatList data={visibleTracks} keyExtractor={(track) => track.id} renderItem={({ item, index }) => <TrackRow track={item} index={index} subtitle={item.artist} isCurrent={player.currentTrack?.id === item.id} isFavorite={favoriteIds.has(item.id)} onPressIndex={(selectedIndex) => player.playQueue(visibleTracks, selectedIndex)} onToggleFavoriteId={toggleFavorite} />} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} />
          : <View style={styles.empty}><Text style={styles.subtitle}>No recordings match this search.</Text></View>
      ) : (
        visibleGroups.length ? <FlatList data={visibleGroups} keyExtractor={(group) => group.name} renderItem={({ item }) => {
          const sample = item.tracks[0]!;
          return <Pressable onPress={() => { setActiveGroup(item.name); setQuery(''); }} style={({ pressed }) => [styles.groupCard, pressed && { borderColor: t.accent }]}>
            <Artwork seed={`${kind}|${item.name}`} label={item.name} uri={sample.artworkUrl} size={50} radius={14} />
            <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.groupTitle} numberOfLines={1}>{item.name}</Text><Text style={styles.subtitle} numberOfLines={1}>{kind === 'albums' ? `${item.artists.join(', ') || 'Unknown artist'} · ` : ''}{item.tracks.length} recordings</Text></View>
            <Ionicons name="chevron-forward" size={17} color={t.text3} />
          </Pressable>;
        }} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} />
          : <View style={styles.empty}><Ionicons name={kind === 'artists' ? 'people-outline' : 'albums-outline'} size={25} color={t.text3} /><Text style={styles.subtitle}>{term ? `No ${title.toLowerCase()} match this search.` : `No ${kind} are available in the device library yet.`}</Text></View>
      )}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) => StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 3, paddingBottom: 6 },
  back: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 1, paddingRight: 4 },
  backText: { color: t.accent, fontFamily: t.fonts.uiSemiBold, fontSize: 10.5 },
  title: { color: t.text, fontFamily: t.fonts.uiBold, fontSize: 16.5, letterSpacing: -0.2 },
  subtitle: { color: t.text2, fontFamily: t.fonts.ui, fontSize: 10.5, lineHeight: 15, marginTop: 3 },
  playButton: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 12, paddingHorizontal: 11, backgroundColor: t.accent },
  playText: { color: t.onAccent, fontFamily: t.fonts.uiBold, fontSize: 10.5 },
  search: { paddingHorizontal: 16, paddingBottom: 6 },
  list: { paddingHorizontal: 10, paddingBottom: 18, gap: 6 },
  groupCard: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 9, borderRadius: 16, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface },
  groupTitle: { color: t.text, fontFamily: t.fonts.uiSemiBold, fontSize: 12.5 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 22 },
});
