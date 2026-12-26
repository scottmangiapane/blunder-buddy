import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, textStyle } from '../theme';
import { Header } from './Header';

interface Props {
  title: string;
  intro: string;
  children?: ReactNode;
}

export function Page({ title, intro, children }: Props) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Header />
        <View style={{ gap: 8 }}>
          <Text role="heading" style={styles.title}>{title}</Text>
          <Text style={textStyle.intro}>{intro}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, paddingTop: 12, gap: 24 },
  title: { color: color.text, fontSize: 32, fontWeight: '800' },
});
