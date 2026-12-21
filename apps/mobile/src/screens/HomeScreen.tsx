import { StyleSheet, Text, View } from 'react-native';

/** Placeholder until the mobile authentication screens are built (see README). */
export function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Endurance Project</Text>
      <Text style={styles.subtitle}>The mobile app is coming soon.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
  },
  title: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  subtitle: { marginTop: 8, fontSize: 16, color: '#475569' },
});
