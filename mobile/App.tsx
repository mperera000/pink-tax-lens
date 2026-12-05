import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { API_URL } from './src/config';

const PINK = '#FFBAFF';
const PLUM = '#3B0A3B';

type Status = { state: 'loading' } | { state: 'ok'; message: string } | { state: 'error'; message: string };

export default function App() {
  const [status, setStatus] = useState<Status>({ state: 'loading' });

  const ping = async () => {
    setStatus({ state: 'loading' });
    try {
      const res = await fetch(`${API_URL}/api/hello`);
      const json = await res.json();
      setStatus({ state: 'ok', message: json.message ?? 'ok' });
    } catch (e) {
      setStatus({ state: 'error', message: String(e) });
    }
  };

  useEffect(() => {
    ping();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pink Tax Lens</Text>
      <Text style={styles.subtitle}>See what "for her" really costs.</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Backend</Text>
        <Text style={styles.body}>
          {status.state === 'loading' ? 'Checking…' : status.message}
        </Text>
        <Text style={styles.small}>{API_URL}</Text>
      </View>
      <Pressable style={styles.button} onPress={ping}>
        <Text style={styles.buttonText}>Ping again</Text>
      </Pressable>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 36, fontWeight: '800', color: PLUM },
  subtitle: { fontSize: 16, color: PLUM, marginTop: 6, marginBottom: 28 },
  card: { width: '100%', backgroundColor: '#FFF0FF', borderRadius: 20, padding: 20, borderWidth: 2, borderColor: PLUM },
  label: { fontSize: 12, fontWeight: '700', color: PLUM, textTransform: 'uppercase', letterSpacing: 1 },
  body: { fontSize: 18, color: PLUM, marginTop: 6 },
  small: { fontSize: 11, color: PLUM, opacity: 0.6, marginTop: 10 },
  button: { marginTop: 20, backgroundColor: PLUM, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 999 },
  buttonText: { color: PINK, fontWeight: '700', fontSize: 16 },
});
