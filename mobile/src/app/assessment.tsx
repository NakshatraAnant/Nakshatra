import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { useEffect } from 'react';
import { useT } from '@/i18n';
import { tap } from '@/lib/haptics';
import { prefs, setPrefs } from '@/lib/prefs';
import { QUESTIONS } from '@/shared';
import { useSession } from '@/session';
import { IconBtn, Meter, Screen, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { radius } from '@/ui/tokens';

const SCALE = ['Strongly agree', 'Agree', 'In between', 'Disagree', 'Strongly disagree'];

/** One statement at a time. Every answer is kept on the phone, so closing the app loses nothing. */
export default function Assessment() {
  const t = useT();
  const { c } = useTheme();
  const { state } = useSession();
  const { retake } = useLocalSearchParams<{ retake?: string }>();
  const answers = useRef<Record<string, number>>(retake ? {} : { ...prefs().answers });
  const [i, setI] = useState(() => { const first = QUESTIONS.findIndex((q) => !answers.current[q.id]); return first < 0 ? QUESTIONS.length - 1 : first; });
  const [picked, setPicked] = useState<number | null>(null);
  const q = QUESTIONS[i];
  const current = picked ?? answers.current[q.id] ?? null;

  const back = () => { if (i > 0) { setPicked(null); setI(i - 1); } else if (router.canGoBack()) router.back(); else router.replace('/'); return true; };
  useEffect(() => { const sub = BackHandler.addEventListener('hardwareBackPress', back); return () => sub.remove(); });

  const choose = (value: number) => {
    if (picked !== null) return;
    tap();
    setPicked(value);
    answers.current = { ...answers.current, [q.id]: value };
    setPrefs({ answers: answers.current });
    // A short pause so the choice is seen before the next statement.
    setTimeout(() => {
      setPicked(null);
      if (i + 1 < QUESTIONS.length) setI(i + 1);
      else router.replace(state === 'in' ? '/result?save=1' : '/result');
    }, 180);
  };
  return (
    <Screen header={false} testID="assessment">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4, marginLeft: -12 }}>
        <IconBtn name="chevronLeft" label={t('Back')} testID="back" onPress={back} />
        <View style={{ flex: 1 }}><Meter value={i / QUESTIONS.length} label={t('Progress')} /></View>
        <Txt v="small" tone="text3">{t('{n} of {total}', { n: i + 1, total: QUESTIONS.length })}</Txt>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', minHeight: 170 }}>
        <Txt v="title" accessibilityLiveRegion="polite">{t(q.text)}</Txt>
      </View>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {SCALE.map((label, n) => {
          const value = 5 - n;
          const on = current === value;
          return (
            <Pressable key={label} testID={`answer-${value}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(label)} onPress={() => choose(value)}
              style={{ minHeight: 54, borderRadius: radius.m, borderWidth: 1, borderColor: on ? c.accent : c.lineStrong, backgroundColor: on ? c.surface3 : c.surface, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 10 }}>
              <Txt bold={on}>{t(label)}</Txt>
            </Pressable>
          );
        })}
      </View>
      <Txt v="small" tone="text3" center>{t('Go with your first instinct. There are no right answers.')}</Txt>
    </Screen>
  );
}
