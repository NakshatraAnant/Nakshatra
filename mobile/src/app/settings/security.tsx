import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { del, get, post } from '@/api/client';
import { timeAgo, useLang, useT } from '@/i18n';
import { useConfirm } from '@/parts/confirm';
import { shareText } from '@/parts/share';
import { useSession } from '@/session';
import { Badge, Btn, Card, Field, Link, Notice, QueryView, Row, Screen, Section, Txt, errorText, useToast } from '@/ui/kit';

interface Device { id: string; lastSeenAt: string; userAgent: string; client: string; deviceName: string | null; current: boolean }
export default function Security() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const confirm = useConfirm();
  const client = useQueryClient();
  const { me, refresh } = useSession();
  const q = useQuery({ queryKey: ['devices'], queryFn: () => get<{ sessions: Device[] }>('auth/sessions') });
  const act = useMutation({ mutationFn: (run: () => Promise<unknown>) => run(), onSuccess: () => { toast(t('Signed out there.')); void client.invalidateQueries({ queryKey: ['devices'] }); }, onError: (e) => toast(errorText(e, t), 'error') });
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const begin = useMutation({ mutationFn: () => post<{ secret: string; otpauthUrl: string }>('auth/mfa/setup'), onSuccess: setSetup });
  const enable = useMutation({ mutationFn: () => post<{ recoveryCodes: string[] }>('auth/mfa/enable', { code: code.trim() }), onSuccess: async (r) => { setCodes(r.recoveryCodes); setSetup(null); setCode(''); await refresh(); } });
  const disable = useMutation({ mutationFn: () => post('auth/mfa/disable', { password, code: code.trim() }), onSuccess: async () => { setCode(''); setPassword(''); toast(t('Two-step sign-in is off.')); await refresh(); } });
  const error = begin.error ?? enable.error ?? disable.error;
  const device = (s: Device) => s.deviceName ?? (s.client === 'app' ? t('Android phone') : /Android|iPhone|Mobile/.test(s.userAgent) ? t('Phone browser') : t('Web browser'));
  return (
    <Screen title={t('Security')} refresh={q.refetch} testID="security">
      <Section title={t('Where you are signed in')}>
        <QueryView q={q}>{(d) => <><View>{d.sessions.map((s) => <Row key={s.id} testID="device" icon={s.client === 'app' ? 'phone' : 'grid'} title={device(s)} detail={timeAgo(s.lastSeenAt, t, lang)} right={s.current ? <Badge label={t('This phone')} tone="success" /> : <Link title={t('Sign out')} onPress={() => act.mutate(() => del(`auth/sessions/${s.id}`))} />} />)}</View>
          {d.sessions.length > 1 ? <Btn testID="logout-others" small kind="secondary" title={t('Sign out everywhere else')} onPress={() => confirm({ title: t('Sign out everywhere else?'), body: t('This phone stays signed in.'), yes: t('Sign out everywhere else'), onYes: () => act.mutate(() => post('auth/logout-all', { keepCurrent: true })) })} /> : null}</>}</QueryView>
      </Section>
      <Section title={t('Password')}><Row icon="lock" title={t('Change password')} onPress={() => router.push('/settings/password')} /></Section>
      <Section title={t('Two-step sign-in')}>
        {error ? <Notice tone="danger">{errorText(error, t)}</Notice> : null}
        {codes ? <Card accent><Txt bold>{t('Two-step sign-in is on. Keep these codes somewhere safe')}</Txt><Txt v="small" tone="text2">{t('Each works once, if you lose your authenticator. They are shown only now.')}</Txt>{codes.map((x) => <Txt key={x} selectable style={{ letterSpacing: 1 }}>{x}</Txt>)}<Btn small kind="secondary" icon="share" title={t('Save them somewhere')} onPress={() => void shareText(codes.join('\n'))} /><Btn small kind="ghost" title={t('I have saved them')} onPress={() => setCodes(null)} /></Card>
          : me?.mfaEnabled ? <Card><Badge label={t('On')} tone="success" /><Field label={t('Password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" /><Field label={t('Code from your authenticator app')} value={code} onChangeText={setCode} autoCapitalize="none" maxLength={20} /><Btn small kind="danger" title={t('Turn it off')} disabled={!password || !code} busy={disable.isPending} onPress={() => disable.mutate()} /></Card>
            : setup ? <Card><Txt>{t('Add Nakshatra to your authenticator app, then type the code it shows.')}</Txt><Btn small kind="secondary" title={t('Open my authenticator app')} onPress={() => { Linking.openURL(setup.otpauthUrl).catch(() => toast(t('No authenticator app found. Copy the key instead.'), 'error')); }} /><Btn small kind="ghost" icon="copy" title={t('Copy the key')} onPress={() => { void Clipboard.setStringAsync(setup.secret); toast(t('Copied')); }} /><Field label={t('Code from your authenticator app')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} /><Btn title={t('Turn it on')} disabled={code.trim().length !== 6} busy={enable.isPending} onPress={() => enable.mutate()} /></Card>
              : <><Txt tone="text2">{t('Ask for a code from an authenticator app each time someone signs in.')}</Txt><Btn small kind="secondary" title={t('Set it up')} busy={begin.isPending} onPress={() => begin.mutate()} /></>}
      </Section>
    </Screen>
  );
}
