import { Image } from 'expo-image';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View, StyleSheet,
  type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, mediaUrl } from '@/api/client';
import { useT } from '@/i18n';
import { HIDDEN, Icon, type IconName } from './icon';
import { useTheme } from './theme';
import { DISPLAY, radius, space, type Colors } from './tokens';

/* ---------------- text ---------------- */

const SIZES = {
  display: { fontFamily: DISPLAY, fontSize: 34, lineHeight: 46 },
  title: { fontFamily: DISPLAY, fontSize: 26, lineHeight: 37 },
  heading: { fontSize: 18, lineHeight: 26, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 21 },
  label: { fontSize: 13, lineHeight: 19, fontWeight: '500' as const },
};
export function Txt({ v = 'body', tone = 'text', center, bold, style, ...rest }: TextProps & { v?: keyof typeof SIZES; tone?: keyof Colors; center?: boolean; bold?: boolean }) {
  const { c } = useTheme();
  const heading = v === 'display' || v === 'title' || v === 'heading';
  return <Text accessibilityRole={heading ? 'header' : undefined} {...rest} style={[SIZES[v], { color: c[tone] }, center && { textAlign: 'center' }, bold && { fontWeight: '600' }, style]} />;
}

/* ---------------- buttons ---------------- */

export function Btn({ title, onPress, kind = 'primary', busy, disabled, icon, small, testID, hint }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; busy?: boolean; disabled?: boolean; icon?: IconName; small?: boolean; testID?: string; hint?: string;
}) {
  const { c } = useTheme();
  const off = disabled || busy;
  const fg = kind === 'primary' ? c.accentInk : kind === 'danger' ? c.danger : c.text;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={hint} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, kind === 'primary' && { backgroundColor: c.accent }, kind === 'secondary' && { borderWidth: 1, borderColor: c.lineStrong, backgroundColor: c.surface }, kind === 'danger' && { borderWidth: 1, borderColor: c.danger }, { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : <>
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <Text style={{ color: fg, fontSize: small ? 15 : 17, lineHeight: small ? 22 : 25, fontWeight: '600', textAlign: 'center', flexShrink: 1 }}>{title}</Text>
      </>}
    </Pressable>
  );
}

export function IconBtn({ name, label, onPress, tone = 'text', badge, testID, disabled }: { name: IconName; label: string; onPress: () => void; tone?: keyof Colors; badge?: number; testID?: string; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} onPress={onPress} style={({ pressed }) => [s.iconBtn, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}>
      <Icon name={name} color={c[tone]} />
      {badge ? <View style={[s.dot, { backgroundColor: c.accent }]}><Text maxFontSizeMultiplier={1.15} style={{ color: c.accentInk, fontSize: 11, lineHeight: 15, fontWeight: '700' }}>{badge > 9 ? '9+' : badge}</Text></View> : null}
    </Pressable>
  );
}

export function Link({ title, onPress, testID }: { title: string; onPress: () => void; testID?: string }) {
  const { c } = useTheme();
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={s.link}><Text style={{ color: c.accentText, fontSize: 15, lineHeight: 22, textDecorationLine: 'underline' }}>{title}</Text></Pressable>;
}

export function Chip({ label, on, onPress, testID, role = 'button' }: { label: string; on?: boolean; onPress: () => void; testID?: string; role?: 'button' | 'radio' | 'checkbox' }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityState={role === 'button' ? { selected: !!on } : { checked: !!on }} onPress={onPress}
      style={[s.chip, { borderColor: on ? c.text : c.lineStrong, backgroundColor: on ? c.text : 'transparent' }]}>
      <Text style={{ color: on ? c.bg : c.text2, fontSize: 15, lineHeight: 22, fontWeight: on ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}
export const Wrap = ({ children, gap = space.s }: { children: ReactNode; gap?: number }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>{children}</View>;

export function Check({ checked, onChange, label, note, testID, always }: { checked: boolean; /** On, and not a choice. */ always?: boolean; onChange: (v: boolean) => void; label: string; note?: string; testID?: string }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityHint={note} accessibilityState={{ checked, disabled: !!always }} disabled={always} onPress={() => onChange(!checked)} style={s.checkRow}>
      <View style={[s.box, { borderColor: checked ? c.accent : c.text3, backgroundColor: checked ? c.accent : 'transparent' }]}>{checked ? <Icon name="check" size={16} color={c.accentInk} /> : null}</View>
      <View style={{ flex: 1 }}><Txt>{label}</Txt>{note ? <Txt v="small" tone="text3">{note}</Txt> : null}</View>
    </Pressable>
  );
}

export function Segmented<V extends string>({ value, onChange, options, label }: { value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; label: string }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.segmented, { borderColor: c.line, backgroundColor: c.surface }]}>
      {options.map((o) => (
        <Pressable key={o.value} testID={`seg-${o.value}`} accessibilityRole="radio" accessibilityState={{ checked: o.value === value }} onPress={() => onChange(o.value)} style={[s.segment, o.value === value && { backgroundColor: c.surface3 }]}>
          <Text style={{ color: o.value === value ? c.text : c.text2, fontSize: 15, lineHeight: 22, fontWeight: o.value === value ? '600' : '400', textAlign: 'center' }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------------- fields ---------------- */

export function Field({ label, error, hint, testID, style, ...input }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt v="label" tone="text2">{label}</Txt>
      <TextInput testID={testID} accessibilityLabel={label} accessibilityHint={error ?? hint} placeholderTextColor={c.text3} {...input}
        onFocus={(e) => { setFocus(true); input.onFocus?.(e); }} onBlur={(e) => { setFocus(false); input.onBlur?.(e); }}
        style={[s.input, { color: c.text, borderColor: error ? c.danger : focus ? c.accent : c.lineStrong, backgroundColor: c.surface }, input.multiline && { minHeight: 112, textAlignVertical: 'top' }, style]} />
      {error ? <Txt v="small" tone="danger" accessibilityLiveRegion="polite">{error}</Txt> : hint ? <Txt v="small" tone="text3">{hint}</Txt> : null}
    </View>
  );
}

/* ---------------- surfaces ---------------- */

export function Card({ children, onPress, label, style, testID, accent }: { children: ReactNode; onPress?: () => void; label?: string; style?: StyleProp<ViewStyle>; testID?: string; accent?: boolean }) {
  const { c } = useTheme();
  const look = [s.card, { backgroundColor: c.surface, borderColor: accent ? c.accent : c.line }, style];
  if (!onPress) return <View testID={testID} style={look}>{children}</View>;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look, pressed && { opacity: 0.8 }]}>{children}</Pressable>;
}

export function Row({ title, detail, icon, onPress, right, testID, danger, left }: { title: string; detail?: string | null; icon?: IconName; left?: ReactNode; onPress?: () => void; right?: ReactNode; testID?: string; danger?: boolean }) {
  const { c } = useTheme();
  const body = (
    <>
      {left ?? (icon ? <Icon name={icon} color={danger ? c.danger : c.text2} /> : null)}
      <View style={{ flex: 1 }}><Txt tone={danger ? 'danger' : 'text'}>{title}</Txt>{detail ? <Txt v="small" tone="text3">{detail}</Txt> : null}</View>
      {right ? <View>{right}</View> : onPress ? <Icon name="chevronRight" size={18} color={c.text3} /> : null}
    </>
  );
  if (!onPress) return <View testID={testID} style={[s.row, { borderBottomColor: c.line }]}>{body}</View>;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={onPress} style={({ pressed }) => [s.row, { borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 }]}>{body}</Pressable>;
}

export function Notice({ children, tone = 'info', title }: { children: ReactNode; tone?: 'info' | 'warning' | 'danger' | 'success'; title?: string }) {
  const { c } = useTheme();
  const color = { info: c.celestial, warning: c.warning, danger: c.danger, success: c.success }[tone];
  return (
    <View accessibilityLiveRegion={tone === 'danger' ? 'assertive' : 'polite'} style={[s.notice, { borderLeftColor: color, backgroundColor: c.surface2 }]}>
      {title ? <Txt bold>{title}</Txt> : null}
      {typeof children === 'string' ? <Txt v="small" tone="text2">{children}</Txt> : children}
    </View>
  );
}

export function Badge({ label, tone = 'text3' }: { label: string; tone?: keyof Colors }) {
  const { c } = useTheme();
  return <View style={[s.badge, { borderColor: c[tone] }]}><Text style={{ color: c[tone], fontSize: 12, lineHeight: 17, fontWeight: '600' }}>{label}</Text></View>;
}

export function Meter({ value, label }: { value: number; label: string }) {
  const { c } = useTheme();
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: pct }} style={[s.meter, { backgroundColor: c.surface3 }]}><View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: c.accent }} /></View>;
}

export function Avatar({ name, url, size = 40, pen }: { name: string; url?: string | null; size?: number; pen?: boolean }) {
  const { c } = useTheme();
  const box = { width: size, height: size, borderRadius: pen ? size / 4 : size / 2, backgroundColor: c.surface3 } as const;
  if (url && !pen) return <Image source={{ uri: mediaUrl(url) }} style={box} contentFit="cover" cachePolicy="memory" accessible={false} />;
  return <View accessible={false} {...HIDDEN} style={[box, { alignItems: 'center', justifyContent: 'center' }]}>{pen ? <Icon name="edit" size={size * 0.45} color={c.violet} /> : <Text allowFontScaling={false} style={{ color: c.text, fontSize: size * 0.4, fontWeight: '600' }}>{[...name.trim()][0]?.toUpperCase() ?? '·'}</Text>}</View>;
}

/* ---------------- states ---------------- */

export function Loading({ label }: { label?: string }) {
  const { c } = useTheme();
  const t = useT();
  return <View style={s.center} accessible accessibilityLabel={label ?? t('Loading')} accessibilityLiveRegion="polite"><ActivityIndicator size="large" color={c.accent} />{label ? <Txt v="small" tone="text3" center>{label}</Txt> : null}</View>;
}

export function Empty({ icon = 'sparkle', title, body, action }: { icon?: IconName; title: string; body?: string; action?: { title: string; onPress: () => void; testID?: string } }) {
  const { c } = useTheme();
  return <View style={s.center}><Icon name={icon} size={36} color={c.violet} /><Txt v="heading" center>{title}</Txt>{body ? <Txt tone="text2" center>{body}</Txt> : null}{action ? <View style={{ marginTop: space.s, alignSelf: 'stretch' }}><Btn {...action} /></View> : null}</View>;
}

export function errorText(e: unknown, t: (x: string) => string): string {
  return e instanceof ApiError ? t(e.message) : t('Something went wrong. Please try again.');
}

export function Failed({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  const { c } = useTheme();
  const offline = error instanceof ApiError && error.offline;
  const gone = error instanceof ApiError && error.status === 404;
  return (
    <View style={s.center} accessibilityLiveRegion="polite">
      <Icon name={offline ? 'refresh' : 'alert'} size={34} color={c.warning} />
      <Txt v="heading" center>{offline ? t('You are offline') : gone ? t('This is not here any more') : t('This did not load')}</Txt>
      <Txt tone="text2" center>{gone ? t('It may have been removed, or it is not shared with you.') : errorText(error, t)}</Txt>
      {gone ? null : <Btn title={t('Try again')} kind="secondary" onPress={retry} testID="retry" />}
    </View>
  );
}

interface Q<D> { data: D | undefined; error: unknown; isPending: boolean; isRefetching?: boolean; refetch: () => unknown }
/** Loading, error, offline, empty and success, the same way on every screen. Saved content stays on screen while offline. */
export const isGone = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 403);
export function QueryView<D>({ q, empty, children }: { q: Q<D>; empty?: (d: D) => ReactNode; children: (d: D) => ReactNode }) {
  const t = useT();
  // Taken down, or no longer shared: what was seen before must not stay on the screen.
  if (q.data === undefined || isGone(q.error)) return q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : <Loading />;
  const none = empty?.(q.data);
  return (
    <>
      {q.error ? <Notice tone="warning">{q.error instanceof ApiError && q.error.offline ? t('You are offline. This is what you saw last.') : errorText(q.error, t)}</Notice> : null}
      {none || children(q.data)}
    </>
  );
}

/* ---------------- screens ---------------- */

export function Header({ title, right, back = true }: { title?: string; right?: ReactNode; back?: boolean }) {
  const t = useT();
  return (
    <View style={s.header}>
      {back ? <IconBtn name="chevronLeft" label={t('Back')} testID="back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : <View style={{ width: space.l }} />}
      <View style={{ flex: 1 }}>{title ? <Txt v="heading" numberOfLines={2}>{title}</Txt> : null}</View>
      {right}
    </View>
  );
}

export function Screen({ children, title, right, back = true, header = true, footer, refresh, refreshing, scroll = true, testID }: {
  children: ReactNode; title?: string; right?: ReactNode; back?: boolean; header?: boolean; footer?: ReactNode; refresh?: () => unknown; refreshing?: boolean; scroll?: boolean; testID?: string;
}) {
  const { c } = useTheme();
  const [pulling, setPulling] = useState(false);
  const pull = refresh ? async () => { setPulling(true); try { await refresh(); } finally { setPulling(false); } } : undefined;
  return (
    <SafeAreaView testID={testID} edges={['top', 'left', 'right', ...(footer ? (['bottom'] as const) : [])]} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {header ? <Header title={title} right={right} back={back} /> : null}
        {scroll ? (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content} refreshControl={pull ? <RefreshControl refreshing={pulling || !!refreshing} onRefresh={() => void pull()} tintColor={c.accent} colors={[c.accent]} progressBackgroundColor={c.surface} /> : undefined}>{children}</ScrollView>
        ) : children}
        {footer ? <View style={[s.footer, { borderTopColor: c.line, backgroundColor: c.bg }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: { title: string; onPress: () => void; testID?: string } }) {
  return <View style={{ gap: space.m, marginTop: space.s }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><Txt v="heading" style={{ flex: 1 }}>{title}</Txt>{action ? <Link {...action} /> : null}</View>{children}</View>;
}

/** Bottom sheet for short choices. Android's back button closes it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { c, reduceMotion } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: c.scrim }}>
        <Pressable accessibilityLabel={t('Close')} accessibilityRole="button" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal style={[s.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + space.l }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Txt v="heading" style={{ flex: 1 }}>{title}</Txt><IconBtn name="x" label={t('Close')} onPress={onClose} /></View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.m, paddingBottom: space.s }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------------- short messages ---------------- */

const ToastCtx = createContext<(message: string, tone?: 'info' | 'error') => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ message: string; tone: string; id: number } | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const show = useCallback((message: string, tone = 'info') => setToast({ message, tone, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    Animated.timing(fade, { toValue: 1, duration: 140, useNativeDriver: true }).start();
    const timer = setTimeout(() => setToast(null), 3000 + toast.message.length * 50);
    return () => { clearTimeout(timer); fade.setValue(0); };
  }, [toast, fade]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast ? (
        <Animated.View pointerEvents="none" accessibilityLiveRegion="assertive" style={[s.toast, { opacity: fade, bottom: insets.bottom + 84, backgroundColor: c.text }]}>
          <Text style={{ color: toast.tone === 'error' ? (c.bg === '#0f1230' ? '#8c2f1a' : '#ffc9b8') : c.bg, fontSize: 15, lineHeight: 22 }}>{toast.message}</Text>
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

const s = StyleSheet.create({
  btn: { minWidth: 48, minHeight: 52, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  btnSmall: { minHeight: 48, paddingHorizontal: space.l, paddingVertical: space.s },
  iconBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 4, right: 2, minWidth: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center' },
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space.xs, alignSelf: 'flex-start' },
  chip: { minHeight: 48, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.l, justifyContent: 'center', paddingVertical: space.s, maxWidth: '100%' },
  checkRow: { flexDirection: 'row', gap: space.m, minHeight: 48, alignItems: 'center', paddingVertical: space.xs },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.m, padding: 4 },
  segment: { flex: 1, minHeight: 48, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m, fontSize: 16, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: radius.l, padding: space.l, gap: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingVertical: space.m, borderBottomWidth: StyleSheet.hairlineWidth },
  notice: { borderLeftWidth: 3, borderRadius: radius.s, padding: space.m, gap: 4 },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' },
  meter: { height: 8, borderRadius: 4, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.xxl, paddingHorizontal: space.l, gap: space.m },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.xs },
  content: { paddingHorizontal: space.l, paddingBottom: space.xxl * 2, gap: space.l, flexGrow: 1 },
  footer: { padding: space.l, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth },
  sheet: { maxHeight: '88%', borderTopLeftRadius: radius.l, borderTopRightRadius: radius.l, paddingHorizontal: space.l, paddingTop: space.s },
  toast: { position: 'absolute', left: space.l, right: space.l, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m },
});
