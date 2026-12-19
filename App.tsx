import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { identify, IdentifyError } from './src/api';
import { addToHistory, loadHistory, removeFromHistory } from './src/history';
import { confidenceLabel, displayName, formatDate, percent, wikipediaUrl } from './src/format';
import type { Identification, Organ, Species } from './src/types';

const GREEN = '#2E7D32';
const GREEN_DARK = '#1B5E20';
const GREEN_LIGHT = '#E8F5E9';
const TEXT = '#1C2A1E';
const MUTED = '#5F6F62';

const ORGANS: { value: Organ; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'leaf', label: 'Feuille' },
  { value: 'flower', label: 'Fleur' },
  { value: 'fruit', label: 'Fruit' },
  { value: 'bark', label: 'Écorce' },
];

type Screen =
  | { kind: 'home' }
  | { kind: 'loading'; photo: string }
  | { kind: 'result'; photo: string | null; entry: Identification }
  | { kind: 'error'; photo: string; message: string };

async function preparePhoto(uri: string) {
  // Pl@ntNet travaille en 1280 px : inutile d'envoyer plus.
  const big = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
  const photo = await big.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
  const small = await ImageManipulator.manipulate(uri).resize({ width: 160 }).renderAsync();
  const thumb = await small.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
  return { uri: photo.uri, thumbnail: thumb.base64 ? `data:image/jpeg;base64,${thumb.base64}` : null };
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <Main />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Main() {
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const [organ, setOrgan] = useState<Organ>('auto');
  const [history, setHistory] = useState<Identification[]>([]);

  useEffect(() => {
    loadHistory().then(setHistory);
  }, []);

  async function pick(source: 'camera' | 'library') {
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Autorisation nécessaire',
        source === 'camera'
          ? "Fleuris a besoin de l'appareil photo pour photographier la plante."
          : 'Fleuris a besoin de tes photos pour en choisir une.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Ouvrir les réglages', onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled || !res.assets?.[0]) return;
    await run(res.assets[0].uri);
  }

  async function run(originalUri: string) {
    setScreen({ kind: 'loading', photo: originalUri });
    try {
      const prepared = await preparePhoto(originalUri);
      const results = await identify(prepared.uri, organ);
      const entry: Identification = {
        id: `${Date.now()}`,
        date: new Date().toISOString(),
        organ,
        thumbnail: prepared.thumbnail,
        results,
      };
      if (results.length > 0) setHistory(await addToHistory(entry));
      setScreen({ kind: 'result', photo: prepared.uri, entry });
    } catch (e) {
      const message =
        e instanceof IdentifyError ? e.message : "Impossible de traiter la photo. Réessaie avec une autre image.";
      setScreen({ kind: 'error', photo: originalUri, message });
    }
  }

  function confirmDelete(id: string) {
    Alert.alert('Supprimer', 'Retirer cette identification de l’historique ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => setHistory(await removeFromHistory(id)) },
    ]);
  }

  if (screen.kind === 'loading') {
    return (
      <View style={styles.center}>
        <Image source={{ uri: screen.photo }} style={styles.preview} />
        <ActivityIndicator size="large" color={GREEN} style={{ marginTop: 24 }} />
        <Text style={styles.loadingText}>Recherche de l’espèce…</Text>
      </View>
    );
  }

  if (screen.kind === 'error') {
    return (
      <View style={styles.center}>
        <Image source={{ uri: screen.photo }} style={styles.preview} />
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{screen.message}</Text>
        </View>
        <PrimaryButton label="Retour" onPress={() => setScreen({ kind: 'home' })} />
      </View>
    );
  }

  if (screen.kind === 'result') {
    return <ResultView photo={screen.photo} entry={screen.entry} onBack={() => setScreen({ kind: 'home' })} />;
  }

  return (
    <FlatList
      data={history}
      keyExtractor={(e) => e.id}
      contentContainerStyle={styles.homeContent}
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Fleuris</Text>
          <Text style={styles.subtitle}>Photographie une plante ou un arbre pour connaître son nom.</Text>

          <Text style={styles.label}>Ce que montre la photo</Text>
          <View style={styles.chips}>
            {ORGANS.map((o) => (
              <Pressable
                key={o.value}
                onPress={() => setOrgan(o.value)}
                style={[styles.chip, organ === o.value && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: organ === o.value }}
              >
                <Text style={[styles.chipText, organ === o.value && styles.chipTextActive]}>{o.label}</Text>
              </Pressable>
            ))}
          </View>

          <PrimaryButton label="📷  Prendre une photo" onPress={() => pick('camera')} />
          <SecondaryButton label="🖼️  Choisir dans la galerie" onPress={() => pick('library')} />

          <Text style={[styles.label, { marginTop: 28 }]}>Historique</Text>
          {history.length === 0 && (
            <Text style={styles.empty}>Tes identifications apparaîtront ici.</Text>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.historyRow}
          onPress={() => setScreen({ kind: 'result', photo: null, entry: item })}
          onLongPress={() => confirmDelete(item.id)}
        >
          {item.thumbnail ? (
            <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.thumbEmpty]}><Text>🌿</Text></View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.historyName} numberOfLines={1}>
              {item.results[0] ? displayName(item.results[0]) : 'Non reconnue'}
            </Text>
            <Text style={styles.historyMeta} numberOfLines={1}>
              {item.results[0]?.scientificName} · {formatDate(item.date)}
            </Text>
          </View>
          {item.results[0] && <Text style={styles.historyScore}>{percent(item.results[0].score)}</Text>}
        </Pressable>
      )}
    />
  );
}

function ResultView({ photo, entry, onBack }: { photo: string | null; entry: Identification; onBack: () => void }) {
  const image = photo ?? entry.thumbnail;
  return (
    <ScrollView contentContainerStyle={styles.homeContent}>
      {image && <Image source={{ uri: image }} style={styles.resultPhoto} />}
      {entry.results.length === 0 ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            Aucune plante reconnue. Essaie une photo plus nette, centrée sur une feuille, une fleur ou l’écorce.
          </Text>
        </View>
      ) : (
        entry.results.map((s, i) => <SpeciesCard key={s.scientificName} species={s} best={i === 0} />)
      )}
      <PrimaryButton label="Nouvelle photo" onPress={onBack} />
      <Text style={styles.credit}>Reconnaissance par Pl@ntNet</Text>
    </ScrollView>
  );
}

function SpeciesCard({ species, best }: { species: Species; best: boolean }) {
  const others = species.commonNames.slice(1, 3).join(', ');
  return (
    <View style={[styles.card, best && styles.cardBest]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardName, best && { fontSize: 22 }]}>{displayName(species)}</Text>
        <Text style={styles.cardScore}>{percent(species.score)}</Text>
      </View>
      <Text style={styles.cardLatin}>{species.scientificName}</Text>
      {species.family !== '' && <Text style={styles.cardMeta}>Famille : {species.family}</Text>}
      {others !== '' && <Text style={styles.cardMeta}>Aussi appelée : {others}</Text>}
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${Math.round(species.score * 100)}%` }]} />
      </View>
      <View style={styles.cardFooter}>
        <Text style={styles.cardMeta}>{confidenceLabel(species.score)}</Text>
        <Pressable onPress={() => Linking.openURL(wikipediaUrl(species))} hitSlop={8}>
          <Text style={styles.link}>En savoir plus</Text>
        </Pressable>
      </View>
    </View>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.primary, pressed && { backgroundColor: GREEN_DARK }]}>
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.7 }]}>
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFCF8' },
  homeContent: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 34, fontWeight: '800', color: GREEN_DARK, marginTop: 8 },
  subtitle: { fontSize: 16, color: MUTED, marginTop: 4, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '700', color: TEXT, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: '#C8D8C9', backgroundColor: '#fff' },
  chipActive: { backgroundColor: GREEN, borderColor: GREEN },
  chipText: { color: TEXT, fontSize: 15 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  primary: { backgroundColor: GREEN, paddingVertical: 16, borderRadius: 14, alignItems: 'center', marginTop: 12, alignSelf: 'stretch' },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: { backgroundColor: GREEN_LIGHT, paddingVertical: 16, borderRadius: 14, alignItems: 'center', marginTop: 12 },
  secondaryText: { color: GREEN_DARK, fontSize: 17, fontWeight: '700' },
  empty: { color: MUTED, fontSize: 15 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D5DFD6' },
  thumb: { width: 52, height: 52, borderRadius: 10, backgroundColor: GREEN_LIGHT },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  historyName: { fontSize: 16, fontWeight: '600', color: TEXT },
  historyMeta: { fontSize: 13, color: MUTED, fontStyle: 'italic', marginTop: 2 },
  historyScore: { fontSize: 14, color: GREEN, fontWeight: '700' },
  preview: { width: 240, height: 240, borderRadius: 16 },
  loadingText: { marginTop: 12, fontSize: 16, color: MUTED },
  errorBox: { backgroundColor: '#FDECEA', borderRadius: 12, padding: 14, marginTop: 20, alignSelf: 'stretch' },
  errorText: { color: '#8A1C1C', fontSize: 15 },
  resultPhoto: { width: '100%', aspectRatio: 1, borderRadius: 16, marginBottom: 8 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginTop: 12, borderWidth: 1, borderColor: '#E1E9E2' },
  cardBest: { borderColor: GREEN, borderWidth: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  cardName: { fontSize: 18, fontWeight: '700', color: TEXT, flex: 1 },
  cardScore: { fontSize: 16, fontWeight: '700', color: GREEN },
  cardLatin: { fontSize: 15, fontStyle: 'italic', color: MUTED, marginTop: 2 },
  cardMeta: { fontSize: 14, color: MUTED, marginTop: 4 },
  barTrack: { height: 6, backgroundColor: GREEN_LIGHT, borderRadius: 3, marginTop: 10, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: GREEN },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  link: { color: GREEN, fontWeight: '600', fontSize: 14 },
  credit: { textAlign: 'center', color: MUTED, fontSize: 12, marginTop: 16 },
});
