import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { C, F } from './theme';

export const money = (n: number) => `$${n.toFixed(2)}`;
export const unitShort = (u?: string) => (!u || u === 'fl oz' ? 'oz' : u === 'ct' ? 'each' : u);
export const perOz = (n: number, unit?: string) => `$${n.toFixed(2)}/${unitShort(unit)}`;

export function Art({ source, height }: { source: number | string; height: number }) {
  return <Image source={typeof source === 'string' ? { uri: source } : source} style={{ width: '100%', height }} contentFit="cover" transition={200} />;
}

/**
 * The painting stays still and the pink sheet slides up over it as you scroll.
 * `behind` sits on the painting and gets covered by the sheet (plates, labels: nothing tappable).
 * `front` floats above everything (back and history buttons), so it is always tappable.
 */
export function PaintedScroll(p: { source: number | string; artH: number; behind?: ReactNode; front?: ReactNode; sheetStyle?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.pink }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <Art source={p.source} height={p.artH} />
      </View>
      {p.behind}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={{ height: p.artH }} />
        <Sheet style={p.sheetStyle}>{p.children}</Sheet>
      </ScrollView>
      {p.front}
    </View>
  );
}

/** The pink painted panel that overlaps the artwork. */
export function Sheet({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.sheet, style]}>{children}</View>;
}

/** A little gallery placard. */
export function Plate({ children, tilt = 0, style }: { children: ReactNode; tilt?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.plate, { transform: [{ rotate: `${tilt}deg` }] }, style]}>{children}</View>;
}

export function H({ children, size = 30, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: F.display, fontSize: size, lineHeight: size * 1.05, color: C.plum }, style]}>{children}</Text>;
}

export function P({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.p, style]}>{children}</Text>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Chip({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <View style={[s.chip, dark && { backgroundColor: C.plum }]}>
      <Text style={[s.chipText, dark && { color: C.pink }]}>{children}</Text>
    </View>
  );
}

export function Btn({ title, onPress, ghost, disabled }: { title: string; onPress: () => void; ghost?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, ghost && s.btnGhost, { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }]}
    >
      <Text style={[s.btnText, ghost && { color: C.plum }]}>{title}</Text>
    </Pressable>
  );
}

export function RoundBtn({ label, glyph, onPress }: { label: string; glyph: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.round} hitSlop={8}>
      <Text style={{ fontSize: 22, color: C.plum, fontWeight: '700', marginTop: -2 }}>{glyph}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  sheet: {
    backgroundColor: C.pink,
    marginTop: -56,
    borderTopLeftRadius: 48,
    borderTopRightRadius: 64,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 30,
    gap: 10,
    flexGrow: 1,
    shadowColor: C.plum,
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -8 },
  },
  plate: {
    backgroundColor: C.cream,
    borderRadius: 3,
    paddingVertical: 8,
    paddingHorizontal: 10,
    shadowColor: C.plum,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  p: { fontSize: 15, lineHeight: 21, color: C.plum },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', color: C.plum },
  chip: { backgroundColor: C.cream, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, alignSelf: 'flex-start' },
  chipText: { fontSize: 13, fontWeight: '700', color: C.plum },
  btn: { height: 54, borderRadius: 999, backgroundColor: C.plum, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.plum, height: 50 },
  btnText: { color: C.pink, fontSize: 16, fontWeight: '700' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.cream, borderTopLeftRadius: 18, borderTopRightRadius: 22, borderBottomRightRadius: 20, borderBottomLeftRadius: 16, padding: 14 },
  top: { position: 'absolute', left: 20, right: 20, zIndex: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
