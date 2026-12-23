import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { post } from '@/api/client';
import { useT } from '@/i18n';
import { CircleMark, THEMES } from '@/parts/circle-mark';
import { Btn, Field, Notice, Screen, Txt, errorText } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

export function ThemePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('Look')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(THEMES).map(([key, x]) => (
        <Pressable key={key} testID={`theme-${key}`} accessibilityRole="radio" accessibilityLabel={t(x.label)} accessibilityState={{ checked: value === key }} onPress={() => onChange(key)} style={{ alignItems: 'center', gap: 4, padding: 8, borderRadius: 16, borderWidth: 2, borderColor: value === key ? c.text : 'transparent', minWidth: 88 }}>
          <CircleMark theme={key} /><Txt v="small" tone="text2">{t(x.label)}</Txt>
        </Pressable>
      ))}
    </View>
  );
}
export default function NewCircle() {
  const t = useT();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [theme, setTheme] = useState('dusk');
  const m = useMutation({ mutationFn: () => post<{ circle: { id: string } }>('circles', { name: name.trim(), description: description.trim(), theme }), onSuccess: (r) => { void client.invalidateQueries({ queryKey: ['circles'] }); router.replace(`/circle/${r.circle.id}/invite?new=1`); } });
  return (
    <Screen title={t('Create a circle')} testID="circle-new" footer={<Btn testID="circle-create" title={t('Create')} disabled={name.trim().length < 2} busy={m.isPending} onPress={() => m.mutate()} />}>
      <Field testID="circle-name" label={t('Name')} placeholder={t('Hostel gang, Sunday cricket…')} value={name} onChangeText={setName} maxLength={40} />
      <Field testID="circle-about" label={t('What is it for? (optional)')} value={description} onChangeText={setDescription} maxLength={200} multiline style={{ minHeight: 72 }} />
      <Txt v="label" tone="text2">{t('Look')}</Txt>
      <ThemePicker value={theme} onChange={setTheme} />
      {m.error ? <Notice tone="danger">{errorText(m.error, t)}</Notice> : null}
      <Txt v="small" tone="text3">{t('Only people with an invite can join, and nobody can search for it.')}</Txt>
    </Screen>
  );
}
