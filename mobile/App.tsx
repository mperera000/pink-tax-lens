import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as api from './src/api';
import { ConfirmScreen, HistoryScreen, ResultsScreen, ShareScreen, SnapScreen, StoresScreen } from './src/screens';
import { loadHistory, saveHistory, totalSaved } from './src/storage';
import { C } from './src/theme';
import { isWeb, notify } from './src/web';
import type { Analysis, HistoryEntry, Product, Store } from './src/types';

type Screen = 'snap' | 'confirm' | 'results' | 'stores' | 'share' | 'history';
const empty: Product = { brand: '', name: '', size: 0, unit: 'fl oz', price: 0, priceSource: 'typed' };

export default function App() {
  // The font ships in assets/ (not node_modules) so the web build can serve it from Vercel.
  const [fontsLoaded, fontError] = useFonts({ Caprasimo_400Regular: require('./assets/fonts/Caprasimo_400Regular.ttf') });
  const [screen, setScreen] = useState<Screen>('snap');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [reading, setReading] = useState(false);
  const [product, setProduct] = useState<Product>(empty);
  const [busy, setBusy] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [storeList, setStoreList] = useState<Store[] | null>(null);
  const [painting, setPainting] = useState<string | null>(null);
  const [paintingLoading, setPaintingLoading] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [scanId, setScanId] = useState<string | null>(null);

  useEffect(() => {
    loadHistory().then(setHistory);
  }, []);

  const updateHistory = (next: HistoryEntry[]) => {
    setHistory(next);
    saveHistory(next);
  };

  const onPhoto = async (uri: string, base64: string | null) => {
    setPhotoUri(uri);
    setScreen('confirm');
    setReading(true);
    const p = base64 ? await api.identify(base64) : empty;
    setProduct(p);
    setReading(false);
  };

  const onType = () => {
    setPhotoUri(undefined);
    setProduct(empty);
    setScreen('confirm');
  };

  const onLookup = async (q: string) => {
    setReading(true);
    const found = await api.lookup(q);
    setReading(false);
    if (found) setProduct(found);
    else notify('Couldn\u2019t find that', 'Try a fuller name, or paste the product page link.');
  };

  const onExample = async (q: string) => {
    setReading(true);
    const found = await api.lookup(q);
    setReading(false);
    if (!found) return notify('Couldn\u2019t look that up', 'Check your connection and try again.');
    setProduct(found);
    if (found.price > 0 && found.size > 0) onSubmit(found);
  };

  const onSubmit = async (given?: Product) => {
    setBusy(true);
    const a = await api.analyze(given ?? product);
    setBusy(false);
    setAnalysis(a);
    setStoreList(null);
    setPainting(null);
    const id = String(Date.now());
    setScanId(id);
    updateHistory([
      { id, date: new Date().toISOString(), product: `${a.her.brand} ${a.her.name}`, verdict: a.verdict, premiumPct: a.premiumPct, saved: 0 },
      ...history,
    ]);
    setScreen('results');
  };

  const onStores = async () => {
    if (!analysis) return;
    setScreen('stores');
    if (!storeList) setStoreList(await api.stores(analysis));
  };

  const onSwitch = async (saved: number) => {
    if (!analysis) return;
    updateHistory(history.map((h) => (h.id === scanId ? { ...h, saved } : h)));
    setScreen('share');
    setPaintingLoading(true);
    setPainting(await api.shareCard(analysis));
    setPaintingLoading(false);
  };

  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.pink }} />;

  return (
    <SafeAreaProvider>
      {/* On a laptop the web build shows the app at phone width, centered. */}
      <View style={isWeb ? { flex: 1, backgroundColor: C.plum, alignItems: 'center' } : { flex: 1 }}>
      <View style={{ flex: 1, width: '100%', maxWidth: isWeb ? 480 : undefined, backgroundColor: C.pink, overflow: 'hidden' }}>
        {screen === 'snap' && <SnapScreen onPhoto={onPhoto} onType={onType} onHistory={() => setScreen('history')} />}
        {screen === 'confirm' && (
          <ConfirmScreen photoUri={photoUri} reading={reading} product={product} setProduct={setProduct} onBack={() => setScreen('snap')} onSubmit={() => onSubmit()} onLookup={onLookup} onExample={onExample} busy={busy} />
        )}
        {screen === 'results' && analysis && <ResultsScreen a={analysis} onBack={() => setScreen('snap')} onStores={onStores} />}
        {screen === 'stores' && analysis && (
          <StoresScreen a={analysis} stores={storeList} savedSoFar={totalSaved(history)} onBack={() => setScreen('results')} onSwitch={onSwitch} />
        )}
        {screen === 'share' && analysis && (
          <ShareScreen a={analysis} painting={painting} painting_loading={paintingLoading} onDone={() => setScreen('history')} />
        )}
        {screen === 'history' && <HistoryScreen history={history} total={totalSaved(history)} onScan={() => setScreen('snap')} />}
        <StatusBar style="dark" />
      </View>
      </View>
    </SafeAreaProvider>
  );
}
