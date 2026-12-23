import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';
import { del, get, patch, upload } from '@/api/client';
import type { Identity } from '@/api/types';
import { useT } from '@/i18n';
import { useSession } from '@/session';
import { Avatar, Btn, Chip, Field, Link, Notice, QueryView, Screen, Section, Txt, Wrap, errorText, useToast } from '@/ui/kit';

interface P { displayName: string; bio: string; statusText: string; avatarUrl: string | null }
export default function EditProfile() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const { refresh } = useSession();
  const q = useQuery({ queryKey: ['profile'], queryFn: () => get<{ profile: P }>('profile') });
  const identity = useQuery({ queryKey: ['identity'], queryFn: () => get<Identity>('identity/me') });
  const [form, setForm] = useState<Partial<P>>({});
  const [labels, setLabels] = useState<string[] | null>(null);
  const after = async () => { await refresh(); void client.invalidateQueries({ queryKey: ['profile'] }); void client.invalidateQueries({ queryKey: ['identity'] }); };
  const save = useMutation({ mutationFn: async () => { if (Object.keys(form).length) await patch('profile', form); if (labels) await patch('identity/me', { labels }); }, onSuccess: async () => { await after(); setForm({}); setLabels(null); toast(t('Saved')); } });
  const photo = useMutation({
    mutationFn: async (remove: boolean) => {
      if (remove) { await del('profile/avatar'); return; }
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8, exif: false });
      if (!r.canceled) await upload('profile/avatar', { uri: r.assets[0].uri, type: r.assets[0].mimeType ?? 'image/jpeg', name: 'photo.jpg' });
    }, onSuccess: after, onError: (e) => toast(errorText(e, t), 'error'),
  });
  return (
    <Screen title={t('Profile and labels')} testID="edit-profile" footer={<>{save.error ? <Notice tone="danger">{errorText(save.error, t)}</Notice> : null}<Btn title={t('Save')} disabled={!Object.keys(form).length && !labels} busy={save.isPending} onPress={() => save.mutate()} /></>}>
      <QueryView q={q}>{({ profile: p }) => <>
        <View style={{ alignItems: 'center', gap: 4 }}><Avatar name={p.displayName} url={p.avatarUrl} size={96} /><Wrap><Link title={t('Choose a photo')} onPress={() => photo.mutate(false)} />{p.avatarUrl ? <Link title={t('Remove the photo')} onPress={() => photo.mutate(true)} /> : null}</Wrap></View>
        <Field label={t('Your name')} value={form.displayName ?? p.displayName} maxLength={60} onChangeText={(displayName) => setForm({ ...form, displayName })} />
        <Field label={t('A short status')} value={form.statusText ?? p.statusText} maxLength={80} onChangeText={(statusText) => setForm({ ...form, statusText })} />
        <Field label={t('About you')} value={form.bio ?? p.bio} maxLength={500} multiline onChangeText={(bio) => setForm({ ...form, bio })} />
      </>}</QueryView>
      {identity.data ? <Section title={t('Labels')}><Txt v="small" tone="text2">{t('Up to five words that fit you')}</Txt><Wrap>{identity.data.labelCatalogue.map((l) => { const now = labels ?? identity.data.labels; const on = now.includes(l); return <Chip key={l} role="checkbox" label={t(l)} on={on} onPress={() => setLabels(on ? now.filter((x) => x !== l) : now.length < 5 ? [...now, l] : now)} />; })}</Wrap></Section> : null}
    </Screen>
  );
}
