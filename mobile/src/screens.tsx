import type React from 'react';
import * as ImagePicker from 'expo-image-picker';
import { isWeb, notify, shrinkForUpload, webShare } from './web';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, art } from './theme';
import type { Analysis, HistoryEntry, Product, Store } from './types';
import { Art, Btn, Chip, H, Label, P, Plate, RoundBtn, Sheet, money, perOz, s, unitShort } from './ui';

const savingsPerBottle = (a: Analysis) => (a.twin ? Math.max(0, a.her.price - a.twin.perOz * a.her.size) : 0);

/** Two equal-weight ways in: photo or text. */
function ChoiceTile(p: { title: string; sub: string; glyph: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={p.title} onPress={p.onPress}
      style={({ pressed }) => [s.card, { flex: 1, minHeight: 150, gap: 8, borderWidth: 2, borderColor: C.plum, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <View style={{ height: 36, justifyContent: 'center' }}>{p.glyph}</View>
      <H size={22}>{p.title}</H>
      <Text style={{ fontSize: 13, lineHeight: 18, color: C.plum }}>{p.sub}</Text>
    </Pressable>
  );
}

/* 1 ─ SNAP */
export function SnapScreen(p: { onPhoto: (uri: string, base64: string | null) => void; onType: () => void; onHistory: () => void }) {
  const insets = useSafeAreaInsets();
  const snap = async () => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.3, base64: !isWeb };
    if (isWeb) {
      // On a phone browser the file picker offers Take Photo or the photo library; on a laptop, a file.
      const res = await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets[0]) p.onPhoto(res.assets[0].uri, await shrinkForUpload(res.assets[0].uri));
      return;
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    const res = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) p.onPhoto(res.assets[0].uri, res.assets[0].base64 ?? null);
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.pink }}>
      <View style={[s.top, { top: insets.top + 8 }]}>
        <View style={{ backgroundColor: C.pink, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999 }}>
          <H size={22}>Pink Twin</H>
        </View>
        <RoundBtn label="History" glyph="◷" onPress={p.onHistory} />
      </View>
      <Art source={art.faucet} height={440 + insets.top} />
      <Sheet>
        <H size={36}>{'Hold it up\nto the light.'}</H>
        <P>See how much you overpay for products marketed to women.</P>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
          <ChoiceTile title="Snap it" sub="Photo of the product and its shelf tag" onPress={snap}
            glyph={<View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 4, borderColor: C.plum, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.plum }} /></View>} />
          <ChoiceTile title="Type it" sub="A product name or a link to its page" onPress={p.onType}
            glyph={<Text style={{ fontFamily: F.display, fontSize: 30, lineHeight: 34, color: C.plum }}>Aa</Text>} />
        </View>
      </Sheet>
    </View>
  );
}

/* 2 ─ CONFIRM */
// One-tap examples so anyone (judges included) can try it without owning the product. Runs live.
const EXAMPLES = [
  { label: 'Midol liquid gels', query: 'Midol Liquid Gels ibuprofen 200 mg 20 count' },
  { label: 'Venus razors', query: 'Gillette Venus disposable razors 3 count' },
  { label: 'Canesten cream', query: 'Canesten clotrimazole 2% internal cream' },
];
export function ConfirmScreen(p: { photoUri?: string; reading: boolean; product: Product; setProduct: (x: Product) => void; onBack: () => void; onSubmit: () => void; onLookup: (q: string) => void; onExample: (q: string) => void; busy: boolean }) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const { product: pr, setProduct } = p;
  const field = (label: string, value: string, onChange: (v: string) => void, kb: 'default' | 'decimal-pad' = 'default') => (
    <View style={[s.card, { flex: 1, gap: 2 }]}>
      <Label>{label}</Label>
      <TextInput value={value} onChangeText={onChange} keyboardType={kb} placeholder="Tap to add" placeholderTextColor="#3B0A3B88"
        style={{ fontSize: 18, fontWeight: '600', color: C.plum, padding: 0 }} />
    </View>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.pink }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View style={[s.top, { top: insets.top + 8 }]}>
        <RoundBtn label="Retake" glyph="‹" onPress={p.onBack} />
        <Chip>{p.reading ? p.photoUri ? 'Reading your photo…' : 'Looking it up…' : p.photoUri ? `Read from photo · ${Math.round((pr.confidence ?? 0.9) * 100)}% sure` : pr.brand ? 'Filled in from the web' : 'Type or paste'}</Chip>
      </View>
      {p.photoUri ? <Image source={{ uri: p.photoUri }} style={{ width: '100%', height: 340 + insets.top }} contentFit="cover" /> : <Art source={art.bottle} height={340 + insets.top} />}
      <Sheet>
        {!p.photoUri ? (
          <>
            <H size={30}>What are you checking?</H>
            <View style={[s.card, { gap: 4 }]}>
              <Label>Product name or link</Label>
              <TextInput value={query} onChangeText={setQuery} placeholder="e.g. Venus razors, or paste a link" placeholderTextColor="#3B0A3B88"
                autoCapitalize="none" autoCorrect={false} returnKeyType="search" onSubmitEditing={() => query.trim() && p.onLookup(query.trim())}
                style={{ fontSize: 17, fontWeight: '600', color: C.plum, padding: 0, minHeight: 28 }} />
            </View>
            <Btn ghost title={p.reading ? 'Looking it up…' : 'Fill it in for me'} onPress={() => p.onLookup(query.trim())} disabled={p.reading || query.trim().length < 3} />
            {!pr.brand && !p.reading ? (
              <View style={{ gap: 8, marginTop: 4 }}>
                <Label>Or try one — no product needed</Label>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {EXAMPLES.map((x) => (
                    <Pressable key={x.label} accessibilityRole="button" onPress={() => { setQuery(x.query); p.onExample(x.query); }}
                      style={({ pressed }) => ({ backgroundColor: C.plum, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
                      <Text style={{ color: C.pink, fontWeight: '700', fontSize: 14 }}>{x.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : null}
        {p.photoUri || pr.brand ? (
          <>
            <H size={p.photoUri ? 30 : 22}>{p.photoUri ? 'Did we read it right?' : 'Here’s what we found'}</H>
            <P style={{ fontSize: 13 }}>Tap any line to fix it.</P>
          </>
        ) : null}
        {p.reading ? <ActivityIndicator color={C.plum} style={{ marginVertical: 20 }} /> : !p.photoUri && !pr.brand ? null : (
          <>
            {field('Brand', pr.brand, (v) => setProduct({ ...pr, brand: v }))}
            {field('Product', pr.name, (v) => setProduct({ ...pr, name: v }))}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {field(`Size (${pr.unit || 'oz'})`, pr.size ? String(pr.size) : '', (v) => setProduct({ ...pr, size: parseFloat(v) || 0 }), 'decimal-pad')}
              {field(pr.priceSource === 'shelf_tag' ? 'Price · shelf tag' : pr.priceSource === 'estimate' ? 'Price · typical, edit me' : 'Price', pr.price ? String(pr.price) : '', (v) => setProduct({ ...pr, price: parseFloat(v.replace('$', '')) || 0 }), 'decimal-pad')}
            </View>
          </>
        )}
        <View style={{ marginTop: 'auto', paddingTop: 10 }}>
          <Btn title={p.busy ? 'Finding the twin…' : 'Find the twin'} onPress={p.onSubmit} disabled={p.busy || p.reading || !pr.brand || !pr.name || !pr.size || !pr.price} />
        </View>
      </Sheet>
    </ScrollView>
  );
}

/* 3 ─ RESULTS */
export function ResultsScreen(p: { a: Analysis; onBack: () => void; onStores: () => void }) {
  const insets = useSafeAreaInsets();
  const { a } = p;
  const has = (list: string[], x: string) => list.some((o) => o.trim().toLowerCase() === x.trim().toLowerCase());
  const both = a.ingredients.her.filter((x) => has(a.ingredients.twin, x));
  const herOnly = a.ingredients.her.filter((x) => !has(a.ingredients.twin, x));
  const twinOnly = a.ingredients.twin.filter((x) => !has(a.ingredients.her, x));
  const sharedCount = both.length;
  const u = unitShort(a.her.unit);
  const head =
    a.verdict === 'pink_tax'
      ? { label: "You're paying the pink tax", big: `+$${a.premiumPerOz.toFixed(2)}`, unit: `/${u}`, line: `The pink one costs ${Math.round(a.premiumPct)}% more per ${u === 'each' ? 'item' : u} for ${a.match.label === 'Same formula' ? 'the same' : 'nearly the same'} ${a.category === 'medicine' ? 'medicine' : a.category === 'tool' ? 'specs' : 'formula'}.` }
      : a.verdict === 'no_tax'
        ? { label: 'No pink tax here', big: 'Fair price', unit: '', line: `The “for her” version costs the same or less per ${u === 'each' ? 'item' : u} than its twin.` }
        : { label: 'No true twin found', big: 'No twin', unit: '', line: `Nothing from ${a.her.brand} matches this formula closely enough to compare.` };
  const artH = 520 + insets.top;
  return (
    <View style={{ flex: 1, backgroundColor: C.pink }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <Art source={a.verdict === 'no_twin' ? art.bottle : art.twins} height={artH} />
      </View>
      <View style={[s.top, { top: insets.top + 8, alignItems: 'flex-start', zIndex: 0 }]}>
        <Plate tilt={-2} style={{ width: '48.5%', paddingVertical: 12, paddingHorizontal: 12 }}>
          <Label>No. 1 · Hers</Label>
          <Text style={{ fontSize: 16, lineHeight: 20, fontWeight: '700', color: C.plum, marginTop: 4 }}>{a.her.brand} {a.her.name}</Text>
          <Text style={{ fontSize: 14, color: C.plum, marginTop: 4 }}>{a.her.size} {a.her.unit} · {money(a.her.price)}</Text>
          <H size={22} style={{ marginTop: 4 }}>{perOz(a.her.perOz, a.her.unit)}</H>
        </Plate>
        {a.twin ? (
          <Plate tilt={2} style={{ width: '48.5%', paddingVertical: 12, paddingHorizontal: 12 }}>
            <Label>No. 2 · The twin</Label>
            <Text style={{ fontSize: 16, lineHeight: 20, fontWeight: '700', color: C.plum, marginTop: 4 }}>{a.twin.brand} {a.twin.name}</Text>
            <Text style={{ fontSize: 14, color: C.plum, marginTop: 4 }}>{a.twin.size} {a.twin.unit} · {money(a.twin.price)}{a.twin.priceEstimated ? ' (est.)' : ''}</Text>
            <H size={22} style={{ marginTop: 4 }}>{perOz(a.twin.perOz, a.her.unit)}</H>
          </Plate>
        ) : null}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <View style={{ height: artH }} />
      <Sheet style={{ gap: 12 }}>
        <Label>{head.label}</Label>
        <Text style={{ fontFamily: F.display, fontSize: 58, lineHeight: 60, color: C.plum }}>
          {head.big}<Text style={{ fontFamily: undefined, fontSize: 18, fontWeight: '800' }}>{head.unit}</Text>
        </Text>
        <P>{head.line}</P>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {a.twinType ? <Chip dark>{a.twinType}</Chip> : null}
          <Chip>{a.match.label} · {a.match.pct}%</Chip>
          {a.twin ? <Chip>{sharedCount} of {a.ingredients.her.length} shared</Chip> : null}
        </View>

        {a.caution ? (
          <View style={[s.card, { backgroundColor: C.plum, gap: 4 }]}>
            <Label style={{ color: C.pink }}>Before you swap</Label>
            <Text style={{ fontSize: 14, lineHeight: 20, color: C.cream }}>{a.caution}</Text>
          </View>
        ) : null}
        {a.whyTwin?.length ? (
          <View style={[s.card, { gap: 6 }]}>
            <Label>Why they’re twins</Label>
            {a.whyTwin.map((w, i) => <Text key={i} style={{ fontSize: 14, lineHeight: 20, color: C.plum }}>✦ {w}</Text>)}
          </View>
        ) : null}
        {a.differences?.length ? (
          <View style={[s.card, { gap: 6 }]}>
            <Label>What’s different</Label>
            {a.differences.map((w, i) => <Text key={i} style={{ fontSize: 14, lineHeight: 20, color: C.plum }}>– {w}</Text>)}
          </View>
        ) : null}

        {a.twin ? (
          <View style={[s.card, { gap: 12 }]}>
            <View>
              <Label>{a.category === 'medicine' ? 'Ingredients · actives first' : 'Ingredients'}</Label>
              <Text style={{ fontSize: 13, color: C.plum, marginTop: 4 }}>{sharedCount} of {a.ingredients.her.length} of hers are also in the twin</Text>
            </View>
            {[
              { title: 'In both', note: `${both.length}`, items: both, pill: { backgroundColor: C.pink }, mark: '✓ ' },
              { title: `Only in hers`, note: `${a.her.brand} · ${herOnly.length}`, items: herOnly, pill: { backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.plum }, mark: '' },
              { title: `Only in the twin`, note: `${a.twin.brand} · ${twinOnly.length}`, items: twinOnly, pill: { backgroundColor: C.lilac }, mark: '' },
            ].map((g) => (
              <View key={g.title} style={{ gap: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: C.plum }}>{g.title} <Text style={{ fontWeight: '500', fontSize: 13 }}>· {g.note}</Text></Text>
                {g.items.length ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {g.items.map((x, i) => (
                      <Text key={i} style={[{ fontSize: 13, lineHeight: 17, color: C.plum, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, overflow: 'hidden' }, g.pill]}>{g.mark}{x}</Text>
                    ))}
                  </View>
                ) : (
                  <Text style={{ fontSize: 13, color: C.plum, opacity: 0.7 }}>None</Text>
                )}
              </View>
            ))}
          </View>
        ) : null}

        {a.alternatives.length ? (
          <>
            <Label style={{ marginTop: 2 }}>Even cheaper look-alikes</Label>
            {a.alternatives.map((x, i) => (
              <View key={i} style={[s.card, { flexDirection: 'row', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', fontSize: 14, color: C.plum }}>{x.brand} {x.name}</Text>
                  <Text style={{ fontSize: 12, color: C.plum, marginTop: 2 }}>{x.size} {x.unit} · {x.matchPct}% match</Text>
                </View>
                <H size={20}>{perOz(x.perOz, a.her.unit)}</H>
              </View>
            ))}
          </>
        ) : null}

        <View style={{ gap: 10, marginTop: 4 }}>
          {a.twin ? <Btn title="Where to buy the twin" onPress={p.onStores} /> : null}
          <Btn ghost title="Scan another" onPress={p.onBack} />
        </View>
      </Sheet>
      </ScrollView>
    </View>
  );
}

/* 4 ─ WHERE TO BUY */
export function StoresScreen(p: { a: Analysis; stores: Store[] | null; savedSoFar: number; onBack: () => void; onSwitch: (saved: number) => void }) {
  const insets = useSafeAreaInsets();
  const cheapest = p.stores?.length ? Math.min(...p.stores.map((x) => x.perOz)) : null;
  const saved = savingsPerBottle(p.a);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.pink }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={[s.top, { top: insets.top + 8 }]}><RoundBtn label="Back to results" glyph="‹" onPress={p.onBack} /></View>
      <Art source={art.coins} height={250 + insets.top} />
      <Sheet>
        <H size={30}>Where to buy</H>
        <P style={{ fontSize: 13 }}>{p.a.twin?.brand} {p.a.twin?.name} · {p.a.twin?.size} {p.a.twin?.unit} · online</P>
        {!p.stores ? <View style={{ alignItems: 'center', marginVertical: 20, gap: 8 }}><ActivityIndicator color={C.plum} /><Text style={{ fontSize: 12, color: C.plum }}>Opening each store page to check today’s price…</Text></View> : p.stores.map((x) => {
          const best = x.perOz === cheapest;
          return (
            <Pressable key={x.store} onPress={() => Linking.openURL(x.url)} accessibilityRole="link"
              style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }, best && { backgroundColor: C.plum }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 16, color: best ? C.cream : C.plum }}>{x.store}</Text>
                <Text style={{ fontSize: 13, color: best ? C.cream : C.plum, marginTop: 2 }}>{money(x.price)} · {perOz(x.perOz, p.a.her.unit)}{best ? ' · cheapest' : ''}</Text>
                <Text style={{ fontSize: 11, color: best ? C.pink : C.plum, opacity: 0.8, marginTop: 2 }}>{x.live ? '● Live price, checked just now' : 'Price from search'}</Text>
              </View>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 18, color: C.plum, fontWeight: '800' }}>↗</Text>
              </View>
            </Pressable>
          );
        })}
        <P style={{ marginTop: 4 }}>Switching keeps <Text style={{ fontFamily: F.display, fontSize: 22 }}>{money(saved)}</Text> a bottle.</P>
        <View style={{ marginTop: 'auto', gap: 8, paddingTop: 8 }}>
          <Btn title="I'll switch" onPress={() => p.onSwitch(saved)} />
          <Text style={{ textAlign: 'center', fontSize: 12, color: C.plum }}>Pink Tax Saved so far: <Text style={{ fontWeight: '800' }}>{money(p.savedSoFar)}</Text></Text>
        </View>
      </Sheet>
    </ScrollView>
  );
}

/* 5 ─ SHARE */
export function ShareScreen(p: { a: Analysis; painting: string | null; painting_loading: boolean; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const pct = Math.round(p.a.premiumPct);
  const saved = savingsPerBottle(p.a);
  const share = async () => {
    const message = `I was paying a ${pct}% pink tax on ${p.a.her.brand} ${p.a.her.name}. Switching keeps ${money(saved)} a bottle. Found with Pink Twin 💗`;
    try {
      if (isWeb) await webShare(message, p.painting ?? undefined);
      else await Share.share({ message, url: p.painting ?? undefined });
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') notify('Could not share', String(e));
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.lilac, paddingTop: insets.top + 20, paddingHorizontal: 22, paddingBottom: insets.bottom + 16 }}>
      <H size={30}>Your pink tax, framed</H>
      <View style={{ alignItems: 'center', marginTop: 20, gap: 18 }}>
        <View style={{ padding: 14, backgroundColor: C.plum, borderRadius: 6, transform: [{ rotate: '-1.5deg' }], shadowColor: C.plum, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 14 } }}>
          <View style={{ width: 250, height: 330 }}>
            <Image source={p.painting ? { uri: p.painting } : art.bottle} style={{ width: 250, height: 330 }} contentFit="cover" transition={300} />
            {p.painting_loading ? <ActivityIndicator color={C.cream} style={{ position: 'absolute', top: 12, left: 12 }} /> : null}
            <Text style={{ position: 'absolute', right: 12, bottom: 8, fontFamily: F.display, fontSize: 30, color: C.cream, textShadowColor: C.plum, textShadowRadius: 8 }}>+{pct}%</Text>
          </View>
        </View>
        <Plate style={{ width: 250, alignItems: 'center' }}>
          <H size={16}>“The Pink Tax”</H>
          <Text style={{ fontSize: 12, color: C.plum, textAlign: 'center', marginTop: 2 }}>{p.a.her.name} vs. its twin, gouache, 2026.{'\n'}I kept {money(saved)} a bottle.</Text>
        </Plate>
      </View>
      <View style={{ marginTop: 'auto', gap: 10 }}>
        <Btn title="Share" onPress={share} />
        <Btn ghost title="Done" onPress={p.onDone} />
      </View>
    </View>
  );
}

/* 6 ─ HISTORY */
export function HistoryScreen(p: { history: HistoryEntry[]; total: number; onScan: () => void }) {
  const insets = useSafeAreaInsets();
  const switches = p.history.filter((h) => h.saved > 0).length;
  const chip = (h: HistoryEntry) =>
    h.verdict === 'pink_tax' ? { t: `+${Math.round(h.premiumPct)}%${h.saved ? ' · switched' : ''}`, dark: true } : h.verdict === 'no_tax' ? { t: 'No pink tax', dark: false } : { t: 'No true twin', dark: false };
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.pink }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={[s.top, { top: insets.top + 8 }]}><RoundBtn label="Scan" glyph="‹" onPress={p.onScan} /></View>
      <View>
        <Art source={art.jar} height={300 + insets.top} />
        <Plate tilt={-2} style={{ position: 'absolute', left: 20, bottom: 74 }}>
          <Label>Pink Tax Saved</Label>
          <H size={40}>{money(p.total)}</H>
          <Text style={{ fontSize: 12, color: C.plum }}>from {switches} {switches === 1 ? 'switch' : 'switches'}</Text>
        </Plate>
      </View>
      <Sheet style={{ gap: 8 }}>
        <H size={30}>Your gallery</H>
        {p.history.length === 0 ? <P>No scans yet. Your first one will hang here.</P> : null}
        {p.history.map((h) => {
          const c = chip(h);
          return (
            <View key={h.id} style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 14, color: C.plum }}>{h.product}</Text>
                <Text style={{ fontSize: 12, color: C.plum, marginTop: 2 }}>{new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              </View>
              <Chip dark={c.dark}>{c.t}</Chip>
            </View>
          );
        })}
        <View style={{ marginTop: 'auto', paddingTop: 8 }}><Btn title="Scan a product" onPress={p.onScan} /></View>
      </Sheet>
    </ScrollView>
  );
}
