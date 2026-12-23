import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { get, post, upload } from '@/api/client';
import type { CircleRow, Identity } from '@/api/types';
import { useT } from '@/i18n';
import { VoiceNote } from '@/parts/post-card';
import { Help } from '@/parts/safety';
import { mayNeedSupport } from '@/shared';
import { useModule, useSession } from '@/session';
import { Avatar, Btn, Card, Check, Chip, Empty, Field, IconBtn, Notice, QueryView, Screen, Txt, Wrap, errorText, useToast } from '@/ui/kit';

const TITLES: Record<string, string> = { thought: 'Share a thought', question: 'Ask a question', dilemma: 'Share a dilemma', confession: 'Make a confession', prompt: 'Answer a prompt', poll: 'Make a poll', image: 'Share photos', voice: 'Record a voice note', story: 'For 24 hours', text: 'Share a thought' };
const PLACEHOLDER: Record<string, string> = { thought: 'What is on your mind?', question: 'What do you want to know?', dilemma: 'What are the two ways to go?', confession: 'You can say it here.', poll: 'What are you asking?', image: 'Say something about it (optional)', voice: 'Say something about it (optional)', story: 'What is happening?' };
type Audience = 'public' | 'followers' | 'close_friends' | 'group';
const MAX_SECONDS = 60;

/** One composer for every kind. Who it will appear as is always on screen, right above the button. */
export default function Compose() {
  const t = useT();
  const toast = useToast();
  const client = useQueryClient();
  const { me } = useSession();
  const circlesOn = useModule('circles');
  const params = useLocalSearchParams<{ kind?: string; circle?: string; channel?: string }>();
  const kind = params.kind && params.kind in TITLES ? params.kind : 'thought';
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<Audience>(params.circle ? 'group' : 'followers');
  const [circle, setCircle] = useState<string | null>(params.circle ?? null);
  const [pen, setPen] = useState(false);
  const [options, setOptions] = useState(['', '']);
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [voice, setVoice] = useState<{ uri: string; seconds: number } | null>(null);
  const identity = useQuery({ queryKey: ['identity'], queryFn: () => get<Identity>('identity/me') });
  const circles = useQuery({ queryKey: ['circles'], enabled: circlesOn, queryFn: () => get<{ circles: CircleRow[] }>('circles') });
  const penName = identity.data?.pseudonym ?? null;
  const penAllowed = audience === 'public' || audience === 'group';
  const asPen = pen && penAllowed && !!penName;
  const uploaded = useRef(new Map<string, string>());

  const send = useMutation({
    mutationFn: async () => {
      const put = async (uri: string, path: string, type: string, name: string) => {
        // A retry after a lost reply does not send the same file twice.
        const known = uploaded.current.get(uri);
        if (known) return known;
        const { url } = await upload<{ url: string }>(path, { uri, type, name });
        uploaded.current.set(uri, url);
        return url;
      };
      const urls: string[] = [];
      for (const p of photos) urls.push(await put(p.uri, 'posts/image', p.mimeType ?? 'image/jpeg', 'photo.jpg'));
      const audioUrl = voice ? await put(voice.uri, 'posts/audio', 'audio/mp4', 'voice.m4a') : undefined;
      return post<{ post: { id: string } }>('posts', {
        kind, body: body.trim(), pseudonymous: asPen, visibility: audience, groupId: audience === 'group' ? circle : undefined, channelId: audience === 'group' && circle === params.circle ? params.channel : undefined,
        imageUrl: urls.length === 1 ? urls[0] : undefined, imageUrls: urls.length > 1 ? urls : undefined, audioUrl, audioSeconds: voice?.seconds,
        pollOptions: kind === 'poll' ? options.map((o) => o.trim()).filter(Boolean) : undefined,
      });
    },
    onSuccess: () => {
      for (const key of ['feed', 'circle-feed', 'progress']) void client.invalidateQueries({ queryKey: [key] });
      toast(t('Posted'));
      if (mayNeedSupport(body)) setHelp(true); else leave();
    },
  });
  const [help, setHelp] = useState(false);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

  if (help) return <Screen header={false} footer={<Btn title={t('Done')} onPress={leave} />}><Txt v="title" style={{ marginTop: 32 }}>{t('Thank you for saying it')}</Txt><Help /></Screen>;
  if (me && !me.emailVerified) return <Screen title={t(TITLES[kind])}><Empty icon="send" title={t('Confirm your email first')} body={t('Posting opens once it is confirmed.')} action={{ title: t('Confirm your email'), onPress: () => router.push('/verify') }} /></Screen>;

  const filled = kind === 'poll' ? body.trim() && options.filter((o) => o.trim()).length >= 2 : kind === 'image' ? photos.length : kind === 'voice' ? voice : body.trim() || photos.length;
  const ready = filled && (audience !== 'group' || circle);
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: kind !== 'story', selectionLimit: kind === 'story' ? 1 : 4, quality: 0.8, exif: false });
    if (!r.canceled) setPhotos(r.assets.slice(0, kind === 'story' ? 1 : 4));
  };
  const who = audience === 'public' ? t('Everyone on Nakshatra') : audience === 'followers' ? t('People who follow you') : audience === 'close_friends' ? t('Your close friends') : circles.data?.circles.find((x) => x.id === circle)?.name ?? t('Choose a circle');
  const name = asPen ? penName : me?.profile?.displayName ?? '';
  return (
    <Screen title={t(TITLES[kind])} testID="compose" footer={<>
      <View testID="posting-as" accessible accessibilityLabel={t('Appears as {name}. Seen by: {who}', { name, who })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar name={name} url={me?.profile?.avatarUrl} pen={asPen} size={36} />
        <View style={{ flex: 1 }}><Txt bold>{asPen ? t('Appears as {name} (pen name)', { name }) : t('Appears as {name}', { name })}</Txt><Txt v="small" tone="text2">{t('Seen by: {who}', { who })}</Txt></View>
      </View>
      {send.error ? <Notice tone="danger">{errorText(send.error, t)}</Notice> : null}
      <Btn testID="compose-send" title={t('Post')} disabled={!ready} busy={send.isPending} onPress={() => send.mutate()} />
    </>}>
      <Field testID="compose-body" label={t(kind === 'poll' ? 'Question' : 'Your words')} placeholder={t(PLACEHOLDER[kind] ?? PLACEHOLDER.thought)} value={body} onChangeText={setBody} multiline maxLength={2000} />
      {mayNeedSupport(body) ? <Help /> : null}
      {kind === 'poll' ? <>
        {options.map((o, i) => <Field key={i} testID={`poll-${i}`} label={t('Choice {n}', { n: i + 1 })} value={o} maxLength={80} onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? v : x)))} />)}
        {options.length < 4 ? <Btn small kind="ghost" icon="plus" title={t('Add a choice')} onPress={() => setOptions([...options, ''])} /> : null}
      </> : null}
      {kind === 'image' || kind === 'story' ? <>
        <Wrap>{photos.map((p, i) => <View key={p.uri}><Image source={{ uri: p.uri }} style={{ width: 96, height: 96, borderRadius: 12 }} accessibilityLabel={t('Photo {n} of {total}', { n: i + 1, total: photos.length })} /><IconBtn name="x" label={t('Remove photo {n}', { n: i + 1 })} onPress={() => setPhotos(photos.filter((x) => x !== p))} /></View>)}</Wrap>
        <Btn small kind="secondary" icon="image" title={photos.length ? t('Choose again') : t('Choose photos')} onPress={() => void pick()} />
        <Txt v="small" tone="text3">{t('Where and when a photo was taken is removed before anyone sees it.')}</Txt>
      </> : null}
      {kind === 'voice' ? <Recorder value={voice} onChange={setVoice} /> : null}

      <Txt v="label" tone="text2">{t('Who can see it')}</Txt>
      <Wrap>
        <Chip role="radio" testID="audience-followers" label={t('Followers')} on={audience === 'followers'} onPress={() => setAudience('followers')} />
        <Chip role="radio" testID="audience-close" label={t('Close friends')} on={audience === 'close_friends'} onPress={() => setAudience('close_friends')} />
        {circlesOn ? <Chip role="radio" testID="audience-circle" label={t('A circle')} on={audience === 'group'} onPress={() => { setAudience('group'); if (!circle && circles.data?.circles.length === 1) setCircle(circles.data.circles[0].id); }} /> : null}
        <Chip role="radio" testID="audience-public" label={t('Everyone')} on={audience === 'public'} onPress={() => setAudience('public')} />
      </Wrap>
      {audience === 'group' ? <QueryView q={circles} empty={(d) => (d.circles.length ? null : <Txt tone="text2">{t('You are not in a circle yet.')}</Txt>)}>{(d) => <Wrap>{d.circles.map((x) => <Chip key={x.id} role="radio" label={x.name} on={circle === x.id} onPress={() => setCircle(x.id)} />)}</Wrap>}</QueryView> : null}

      {penName ? <Check testID="pen-switch" checked={asPen} onChange={(v) => { if (penAllowed) setPen(v); }} label={t('Use my pen name')} note={penAllowed ? t('Shown as {name}. Your name and profile are not shown, and nobody can open them from the post.', { name: penName }) : t('Pen names work for everyone or for a circle.')} />
        : <Card><Txt>{t('Want to write under a pen name?')}</Txt><Btn small kind="ghost" title={t('Choose a pen name')} onPress={() => router.push('/settings/privacy')} /></Card>}
    </Screen>
  );
}

function Recorder({ value, onChange }: { value: { uri: string; seconds: number } | null; onChange: (v: { uri: string; seconds: number } | null) => void }) {
  const t = useT();
  const recorder = useAudioRecorder({ ...RecordingPresets.LOW_QUALITY, extension: '.m4a', bitRate: 48000, numberOfChannels: 1, android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' } });
  const state = useAudioRecorderState(recorder, 250);
  const [denied, setDenied] = useState(false);
  const seconds = Math.min(MAX_SECONDS, Math.round(state.durationMillis / 1000));
  const stop = async () => {
    const length = Math.max(1, Math.min(MAX_SECONDS, Math.round(recorder.currentTime)));
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    if (recorder.uri) onChange({ uri: recorder.uri, seconds: length });
  };
  const full = state.isRecording && state.durationMillis >= MAX_SECONDS * 1000;
  useEffect(() => { if (full) void stop(); });
  const begin = async () => {
    // Asked for here, on the first recording, and never at launch.
    const ok = (await requestRecordingPermissionsAsync()).granted;
    setDenied(!ok);
    if (!ok) return;
    onChange(null);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  };
  return (
    <Card>
      {value ? <VoiceNote url={value.uri} seconds={value.seconds} /> : <Txt center accessibilityLiveRegion="polite">{state.isRecording ? t('Recording, {n} of 60 seconds', { n: seconds }) : t('Up to a minute. Nothing is sent until you press Post.')}</Txt>}
      {state.isRecording ? <Btn testID="record-stop" title={t('Stop')} onPress={() => void stop()} /> : <Btn testID="record" kind="secondary" icon="mic" title={value ? t('Record again') : t('Record')} onPress={() => void begin()} />}
      {denied ? <><Notice tone="warning">{t('Nakshatra cannot use the microphone. You can allow it in the phone’s settings.')}</Notice><Btn small kind="ghost" title={t('Open settings')} onPress={() => void Linking.openSettings()} /></> : null}
    </Card>
  );
}
