import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color } from '../theme';

export function Page({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Text role="heading" style={styles.title}>{title}</Text>
          <Text style={styles.intro}>{intro}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, paddingTop: 48, gap: 24 },
  title: { color: color.text, fontSize: 32, fontWeight: '800' },
  intro: { color: color.dim, fontSize: 16, lineHeight: 24 },
});
