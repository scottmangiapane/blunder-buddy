import { Link, router, usePathname, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWide } from '../state/useWide';
import { color, MARGIN, RADIUS, textStyle } from '../theme';
import { Button } from './Button';
import { Logo } from './Logo';

export const HEADER_HEIGHT = 56;

const PLACES: [href: Href & string, title: string][] = [['/', 'Games'], ['/practice', 'Practice'], ['/photo', 'Scan a board'], ['/setup', 'Set up a position']];

export interface Heading {
  title: string;
  /** A smaller line under it. */
  detail?: string;
  /** A button at the end of the row. */
  action?: ReactNode;
}

/** What the page is: in the top bar on phones, and on the page itself where the bar has links. */
export function HeadingRow({ title, detail, action }: Heading) {
  return (
    <View style={styles.heading}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text role="heading" style={textStyle.title} numberOfLines={1}>{title}</Text>
        {!!detail && <Text style={textStyle.small} numberOfLines={1}>{detail}</Text>}
      </View>
      {action}
    </View>
  );
}

const Brand = () => (
  <View style={styles.brand}>
    <Logo size={36} />
    <Text style={styles.name}>No Takebacks</Text>
  </View>
);

/** In a browser, Back returns from the home page; in the app it closes everything else, so that Back leaves the app. */
const HOME = { href: '/', push: Platform.OS === 'web', dismissTo: Platform.OS !== 'web' } as const;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** The top bar, in the same place on every page. Without a heading, it's the home page's. */
export function Header({ heading }: { heading?: Heading }) {
  const wide = useWide();
  const { top } = useSafeAreaInsets();
  const here = usePathname();
  return (
    <View role="banner" style={[styles.bar, { paddingTop: top }]}>
      {wide ? (
        <View style={styles.row}>
          <Link {...HOME} asChild>
            <Pressable aria-label="No Takebacks home"><Brand /></Pressable>
          </Link>
          <View role="navigation" style={styles.places}>
            {PLACES.map(([href, title]) => (
              <Link
                key={href}
                {...(href === '/' ? HOME : { href, push: true })}
                aria-current={href === here ? 'page' : undefined}
                style={[styles.place, href === here && styles.here]}
              >
                {title}
              </Link>
            ))}
          </View>
        </View>
      ) : heading ? (
        <View style={[styles.row, styles.inner]}>
          <Button icon="previous" title="Back" onPress={goBack} small style={styles.back} />
          <HeadingRow {...heading} />
        </View>
      ) : (
        <View style={styles.row}><Brand /></View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, borderColor: color.line, backgroundColor: color.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 24, height: HEADER_HEIGHT - 1, paddingHorizontal: MARGIN },
  // Lines the arrow up with the logo, with room around it to tap.
  inner: { gap: 4, paddingLeft: MARGIN - 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  name: { ...textStyle.title, fontWeight: '800' },
  back: { width: 44, paddingHorizontal: 0, backgroundColor: 'transparent' },
  places: { flexDirection: 'row', gap: 4 },
  place: { ...textStyle.label, paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.control, color: color.dim },
  here: { color: color.text, backgroundColor: color.raised },
  heading: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
