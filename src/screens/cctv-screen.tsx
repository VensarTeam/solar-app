import {
  CameraMovie1Stroke, ChevronDownStroke, ChevronRightStroke, Pencil1Stroke, PlayStroke, PlusStroke,
} from '@lineiconshq/free-icons';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { MenuView } from '@expo/ui/community/menu';
import { useEvent } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, AppState, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DataStatus } from '@/components/ui/data-status';
import { MonitoringHeader } from '@/components/ui/monitoring-header';
import { SolarButton } from '@/components/ui/solar-button';
import { SolarCard } from '@/components/ui/solar-card';
import { SolarField } from '@/components/ui/solar-field';
import { solarArrayIcon } from '@/constants/monitoring-icons';
import { Colors, DashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Site } from '@/services/monitoring';

type Camera = { id: string; name: string; url: string };
type CameraDraft = Omit<Camera, 'id'> & { id?: string };
const webCameras = new Map<string, Camera[]>();
const viewerInk = '#F5FAFF';
const viewerMuted = '#B8CBDC';
const encodeKey = (value: string) => Array.from(value, (character) => character.codePointAt(0)!.toString(16)).join('-');

function verifyStreamUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function CameraPlayer({ camera }: { camera: Camera }) {
  const [attempt, setAttempt] = useState(0);
  return <StreamPlayer key={attempt} url={camera.url} onRetry={() => setAttempt((number) => number + 1)} />;
}

function StreamPlayer({ url, onRetry }: { url: string; onRetry: () => void }) {
  const player = useVideoPlayer({ uri: url, contentType: 'hls' }, (instance) => {
    instance.muted = true;
    instance.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [firstFrame, setFirstFrame] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const failed = status === 'error';

  useEffect(() => {
    if (firstFrame || failed) return;
    const timeout = setTimeout(() => {
      setTimedOut(true);
      player.pause();
    }, 15_000);
    return () => clearTimeout(timeout);
  }, [failed, firstFrame, player]);

  if (failed || timedOut) {
    return (
      <View style={styles.viewerMessage}>
        <ThemedText variant="labelStrong" style={styles.viewerText}>Stream unavailable</ThemedText>
        <ThemedText variant="caption" style={styles.viewerCaption}>Check the camera URL and your network.</ThemedText>
        <SolarButton title="Retry stream" size="compact" variant="secondary" onPress={onRetry} />
      </View>
    );
  }

  return (
    <>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain"
        fullscreenOptions={{ enable: true }} onFirstFrameRender={() => setFirstFrame(true)} />
      {!firstFrame && (
        <View pointerEvents="none" style={styles.viewerMessage}>
          <ActivityIndicator color={viewerInk} />
          <ThemedText variant="caption" style={styles.viewerCaption}>Connecting…</ThemedText>
        </View>
      )}
      {firstFrame && isPlaying && (
        <View pointerEvents="none" style={styles.livePill}>
          <View style={styles.liveDot} />
          <ThemedText variant="caption" style={styles.viewerText}>Playing</ThemedText>
        </View>
      )}
    </>
  );
}

function ProjectCameras({ storageKey, active }: { storageKey: string; active: boolean }) {
  const theme = useTheme();
  const [cameras, setCameras] = useState<Camera[]>();
  const [selectedId, setSelectedId] = useState<string>();
  const [playingId, setPlayingId] = useState<string>();
  const [draft, setDraft] = useState<CameraDraft>();
  const [saving, setSaving] = useState(false);
  const [remove, setRemove] = useState<Camera>();
  const [message, setMessage] = useState('');
  const [readFailed, setReadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const selected = cameras?.find(({ id }) => id === selectedId) ?? cameras?.[0];
  const playing = active && selected !== undefined && selected.id === playingId;

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const raw = Platform.OS === 'web' ? null : await SecureStore.getItemAsync(storageKey);
        const saved: Camera[] = raw ? JSON.parse(raw) : webCameras.get(storageKey) ?? [];
        if (current) setCameras(saved);
      } catch {
        if (current) setReadFailed(true);
      }
    }
    void load();
    return () => { current = false; };
  }, [storageKey, loadAttempt]);

  async function store(next: Camera[]) {
    setMessage('');
    setSaving(true);
    try {
      if (Platform.OS === 'web') webCameras.set(storageKey, next);
      else if (next.length) await SecureStore.setItemAsync(storageKey, JSON.stringify(next), {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      else await SecureStore.deleteItemAsync(storageKey);
      setCameras(next);
      return true;
    } catch {
      setMessage('Camera changes could not be saved. Try again.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveCamera() {
    if (!cameras || !draft || saving) return;
    const name = draft.name.trim();
    const url = verifyStreamUrl(draft.url);
    if (!name || !url) {
      setMessage('Enter a camera name and a valid HTTPS HLS stream URL.');
      return;
    }
    const camera = { id: draft.id ?? String(Date.now()), name, url };
    const next = draft.id ? cameras.map((item) => item.id === draft.id ? camera : item) : [...cameras, camera];
    if (await store(next)) {
      setSelectedId(camera.id);
      setPlayingId(undefined);
      setDraft(undefined);
      Keyboard.dismiss();
    }
  }

  if (readFailed) return <DataStatus label="Couldn’t load saved cameras" retry={() => {
    setReadFailed(false);
    setLoadAttempt((number) => number + 1);
  }} />;
  if (!cameras) return <DataStatus label="Loading cameras" loading />;

  return (
    <>
      <SolarCard style={styles.monitor}>
        <View style={styles.viewer}>
          {playing && selected ? <CameraPlayer key={selected.id} camera={selected} /> : (
            <View style={styles.viewerMessage}>
              <View style={styles.viewerIcon}><Lineicons icon={CameraMovie1Stroke} size={24} color={viewerInk} strokeWidth={1.6} /></View>
              <ThemedText variant="labelStrong" style={styles.viewerText}>{selected ? 'Feed paused' : 'No camera connected'}</ThemedText>
              <ThemedText variant="caption" style={styles.viewerCaption}>
                {selected ? 'Start the feed when you’re ready.' : 'Add a camera to view this plant.'}
              </ThemedText>
            </View>
          )}
        </View>
        <View style={styles.monitorFooter}>
          <View style={styles.grow}>
            <ThemedText variant="labelStrong" numberOfLines={1}>{selected?.name ?? 'Camera preview'}</ThemedText>
            {selected && <ThemedText variant="caption" themeColor="textSecondary">Plant camera</ThemedText>}
          </View>
          {selected && <SolarButton icon={playing ? undefined : PlayStroke} title={playing ? 'Stop feed' : 'Start feed'}
            size="compact" variant="secondary" onPress={() => setPlayingId(playing ? undefined : selected.id)} />}
        </View>
      </SolarCard>

      <View style={styles.section}>
        <ThemedText variant="heading" accessibilityRole="header">Cameras</ThemedText>
        {!draft && <View style={styles.actionEnd}><SolarButton title="Add camera" icon={PlusStroke} variant="secondary" size="compact"
          onPress={() => { setMessage(''); setDraft({ name: '', url: '' }); }} /></View>}
      </View>

      {draft && (
        <SolarCard style={styles.form}>
          <ThemedText variant="labelStrong">{draft.id ? 'Edit camera' : 'New camera'}</ThemedText>
          <SolarField label="Camera name" placeholder="Main gate" maxLength={48} value={draft.name} editable={!saving}
            onChangeText={(name) => setDraft({ ...draft, name })} />
          <SolarField label="HTTPS HLS stream URL" placeholder="https://…/stream.m3u8"
            autoCapitalize="none" autoCorrect={false} keyboardType="url" value={draft.url} editable={!saving}
            onChangeText={(url) => setDraft({ ...draft, url })} />
          {!!message && <ThemedText variant="caption" themeColor="danger" accessibilityRole="alert">{message}</ThemedText>}
          <View style={styles.formActions}>
            <SolarButton title="Cancel" variant="ghost" size="compact" disabled={saving} onPress={() => { setDraft(undefined); setMessage(''); }} />
            <SolarButton title="Save camera" size="compact" loading={saving} onPress={() => { void saveCamera(); }} />
          </View>
        </SolarCard>
      )}

      {!draft && !!message && <ThemedText variant="caption" themeColor="danger" accessibilityRole="alert">{message}</ThemedText>}
      {!!cameras.length && (
        <SolarCard style={styles.cameraList}>
          {cameras.map((camera, index) => {
            const current = camera.id === selected?.id;
            return (
              <View key={camera.id} style={[styles.cameraRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={camera.name} accessibilityState={{ selected: current }}
                  style={({ pressed }) => [styles.cameraSelect, pressed && styles.pressed]}
                  onPress={() => {
                    if (!current) { setPlayingId(undefined); setSelectedId(camera.id); }
                  }}>
                  <View style={[styles.cameraIcon, { backgroundColor: theme.backgroundSelected }]}>
                    <Lineicons icon={CameraMovie1Stroke} color={theme.primary} size={19} strokeWidth={1.7} />
                  </View>
                  <View style={styles.grow}>
                    <ThemedText variant="labelStrong" numberOfLines={1}>{camera.name}</ThemedText>
                    {current && <ThemedText variant="caption" themeColor="primary">Selected</ThemedText>}
                  </View>
                  {!current && <Lineicons icon={ChevronRightStroke} color={theme.textSecondary} size={14} strokeWidth={1.7} />}
                </Pressable>
                <MenuView title={camera.name} actions={[{ id: 'edit', title: 'Edit camera' }, { id: 'remove', title: 'Remove camera', attributes: { destructive: true } }]}
                  onPressAction={({ nativeEvent }) => {
                    if (saving) return;
                    setMessage('');
                    if (nativeEvent.event === 'edit') setDraft(camera);
                    if (nativeEvent.event === 'remove') setRemove(camera);
                  }}>
                  <View accessible accessibilityRole="button" accessibilityLabel={`Manage ${camera.name}`} style={styles.cameraAction}>
                    <Lineicons icon={Pencil1Stroke} color={theme.textSecondary} size={17} strokeWidth={1.7} />
                  </View>
                </MenuView>
              </View>
            );
          })}
        </SolarCard>
      )}
      <ConfirmationModal visible={!!remove} title="Remove camera?" message={`Remove ${remove?.name ?? 'this camera'} from this device?`}
        confirmLabel="Remove" tone="danger" onCancel={() => setRemove(undefined)} onConfirm={() => {
          if (!remove || saving) return;
          setRemove(undefined);
          void store(cameras.filter(({ id }) => id !== remove.id)).then((saved) => {
            if (!saved) return;
            if (remove.id === selected?.id) setPlayingId(undefined);
            if (remove.id === draft?.id) setDraft(undefined);
          });
        }} />
    </>
  );
}

export function CCTVScreen({ userId, projects, loading, error, refreshing, refresh, focused }: {
  userId: string;
  projects?: Site[];
  loading: boolean;
  error?: string;
  refreshing: boolean;
  refresh: () => Promise<void>;
  focused: boolean;
}) {
  const theme = useTheme();
  const [projectId, setProjectId] = useState('');
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const project = projects?.find(({ id }) => id === projectId) ?? projects?.[0];

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: theme.monitoringCanvas }]}>
      <StatusBar style={theme === Colors.light ? 'dark' : 'light'} />
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void refresh(); }} tintColor={theme.primary} />}>
        <MonitoringHeader title="CCTV" subtitle="Plant camera monitoring" />
        <View style={styles.content}>
          {loading && <DataStatus label="Loading projects" loading />}
          {error && <DataStatus label="Couldn’t refresh projects" detail={error} retry={() => { void refresh(); }} retrying={refreshing} />}
          {!loading && !error && !project && <DataStatus label="No projects available" />}
          {project && (
            <>
              <MenuView title="Project"
                actions={(projects ?? []).map((site) => ({ id: site.id, title: site.shortName || site.name, state: site.id === project.id ? 'on' : 'off' }))}
                onPressAction={({ nativeEvent }) => setProjectId(nativeEvent.event)}>
                <View accessible accessibilityRole="button" accessibilityLabel={`Project, ${project.shortName || project.name}`}
                  style={[styles.projectSelect, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
                  <Lineicons icon={solarArrayIcon} color={theme.primary} size={21} strokeWidth={1.7} />
                  <View style={styles.grow}>
                    <ThemedText variant="caption" themeColor="textSecondary">Project</ThemedText>
                    <ThemedText variant="labelStrong" numberOfLines={1}>{project.shortName || project.name}</ThemedText>
                  </View>
                  <Lineicons icon={ChevronDownStroke} color={theme.textSecondary} size={15} strokeWidth={1.7} />
                </View>
              </MenuView>
              <ProjectCameras key={project.id} storageKey={`solar.cctv.${encodeKey(userId)}.${encodeKey(project.id)}`}
                active={focused && foreground} />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: Spacing.comfortable, gap: Spacing.three },
  grow: { flex: 1, minWidth: 0 },
  projectSelect: { minHeight: 54, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.large,
    borderCurve: 'continuous', alignItems: 'center', flexDirection: 'row', gap: Spacing.three, padding: Spacing.three },
  monitor: { padding: 0, overflow: 'hidden' },
  viewer: { aspectRatio: 16 / 9, minHeight: 166, backgroundColor: '#14283B',
    backgroundImage: 'linear-gradient(145deg, #233D54 0%, #132638 70%, #0D1D2C 100%)' },
  viewerMessage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.three },
  viewerIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.medium, backgroundColor: '#FFFFFF16' },
  viewerText: { color: viewerInk, textAlign: 'center' },
  viewerCaption: { color: viewerMuted, textAlign: 'center' },
  livePill: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center',
    borderRadius: Radius.pill, gap: 6, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: '#0D1D2CDB' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#64DFAB' },
  monitorFooter: { minHeight: 58, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  section: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.two },
  actionEnd: { marginLeft: 'auto' },
  form: { gap: Spacing.three },
  formActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: Spacing.two },
  cameraList: { paddingVertical: 0, paddingHorizontal: Spacing.two, borderRadius: DashboardSurface.radius },
  cameraRow: { flexDirection: 'row', alignItems: 'center' },
  cameraSelect: { minHeight: 54, flex: 1, flexDirection: 'row', alignItems: 'center', padding: Spacing.two, gap: Spacing.two },
  cameraIcon: { width: 34, height: 34, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  cameraAction: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
});
