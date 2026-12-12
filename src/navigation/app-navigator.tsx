import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { createMaterialTopTabNavigator, type MaterialTopTabBarProps } from '@react-navigation/material-top-tabs';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { DarkTheme, DefaultTheme, NavigationContainer, useIsFocused, type LinkingOptions, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { BlurTargetView } from 'expo-blur';
import * as Linking from 'expo-linking';
import { createRef, useCallback, useEffect, useState, type ComponentRef, type RefObject } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassTabBackground } from '@/components/ui/glass-tab-background';
import { ThemedText } from '@/components/themed-text';
import { monitoringTabIcons } from '@/constants/monitoring-icons';
import { Colors, Fonts, NotificationUnread, Radius, Spacing, WelcomeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMobilePushRegistration, type PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { useNotificationInbox } from '@/hooks/use-notification-inbox';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { AlarmsScreen } from '@/screens/alarms-screen';
import { CCTVScreen } from '@/screens/cctv-screen';
import { NotificationsScreen } from '@/screens/notifications-screen';
import { InverterDetailsScreen } from '@/screens/inverter-details-screen';
import { AccountScreen, PortfolioScreen, SiteScreen } from '@/screens/monitoring-screens';
import { setNotificationBadge } from '@/services/notification-badge';
import { createMonitoringClient, POLL_MS, type MonitoringClient, type Site } from '@/services/monitoring';
import { LoginScreen } from '@/screens/auth-screens';
import { FaceVerificationScreen } from '@/screens/face-verification-screen';
import { OnboardingScreen } from '@/screens/welcome-screen';
import { WelcomeSplashScreen } from '@/screens/welcome-splash-screen';
import { hasSeenOnboarding, loadSession, markOnboardingSeen, refreshSession, saveSession, type Session, type Verification } from '@/services/auth';

type RootTabParamList = { Overview: undefined; Sites: undefined; Alarms: undefined; CCTV: undefined; Account: undefined };
type MonitoringStackParamList = { Portfolio: NavigatorScreenParams<RootTabParamList> | undefined; Site: { site: Site }; Inverter: { site: Site; code: string }; Notifications: undefined };
type RootStackParamList = { Splash: undefined; Onboarding: undefined; Login: undefined; FaceVerification: undefined; Main: NavigatorScreenParams<MonitoringStackParamList> | undefined };
type Phase = Exclude<keyof RootStackParamList, 'FaceVerification'>;

const Tabs = createMaterialTopTabNavigator<RootTabParamList>();
const MonitoringStack = createNativeStackNavigator<MonitoringStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/')],
  config: { screens: { Main: { screens: { Portfolio: { screens: { Overview: '', Sites: 'sites', Alarms: 'alarms', CCTV: 'cctv', Account: 'account' } } } } } },
};

function PortfolioTabBar({ state, descriptors, navigation, dockBottom, dockHeight, dockMargin, blurTargets, unreadAlarmCount, hidden }: MaterialTopTabBarProps & {
  dockBottom: number;
  dockHeight: number;
  dockMargin: number;
  blurTargets: Record<keyof RootTabParamList, RefObject<ComponentRef<typeof View> | null>>;
  unreadAlarmCount: number;
  hidden: boolean;
}) {
  const scheme = useColorScheme();
  const theme = Colors[scheme === 'dark' ? 'dark' : 'light'];
  if (hidden) return null;

  const activeRoute = state.routes[state.index].name as keyof RootTabParamList;
  return (
    <View pointerEvents="box-none" style={[styles.tabBarFrame,
      { height: dockHeight + dockBottom, marginHorizontal: dockMargin }]}>
      <GlassTabBackground target={blurTargets[activeRoute]} bottom={dockBottom} />
      <View style={[styles.tabBarItems, { height: dockHeight }]}>
        {state.routes.map((route, index) => {
          const name = route.name as keyof RootTabParamList;
          const options = descriptors[route.key].options;
          const focused = state.index === index;
          const color = focused ? theme.primary : theme.textSecondary;
          const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : route.name;
          const badge = name === 'Alarms' && unreadAlarmCount > 0
            ? unreadAlarmCount > 99 ? '99+' : String(unreadAlarmCount) : null;
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true,
                  data: { behavior: { scrollToTop: focused, popToTop: focused } } });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.tabBarItem, pressed && { opacity: 0.65 }]}>
              <View style={styles.tabIconWrap}>
                <View style={[styles.tabIcon, focused && {
                  backgroundColor: theme.backgroundSelected,
                  borderColor: theme.border,
                  boxShadow: '0 2px 5px rgba(19, 38, 63, 0.14)',
                }]}>
                  <Lineicons icon={monitoringTabIcons[name]} size={22} color={color} strokeWidth={focused ? 2.1 : 1.7} />
                </View>
                {badge && <View style={styles.tabBadge}>
                  <ThemedText variant="caption" style={styles.tabBadgeText}>{badge}</ThemedText>
                </View>}
              </View>
              <ThemedText variant="caption" numberOfLines={1} adjustsFontSizeToFit
                style={{ color, fontFamily: Fonts.medium }}>{label}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function PortfolioTabs({ navigation, client, resource, user, onSignOut, showWelcome, unreadNotificationCount, unreadAlarmCount, pushStatus, onEnablePush, onRefreshPush, openedAlarmId }: {
  navigation: NativeStackScreenProps<MonitoringStackParamList, 'Portfolio'>['navigation'];
  client: MonitoringClient;
  resource: ReturnType<typeof useMonitoringData<Awaited<ReturnType<MonitoringClient['sites']>>>>;
  user: Session['user'];
  onSignOut: () => void;
  showWelcome: boolean;
  unreadNotificationCount: number;
  unreadAlarmCount: number;
  pushStatus: PushRegistrationStatus;
  onEnablePush: () => void;
  onRefreshPush: () => Promise<void>;
  openedAlarmId?: string;
}) {
  const scheme = useColorScheme();
  const theme = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const dockBottom = Platform.OS === 'android'
    ? insets.bottom + Spacing.two
    : Math.max(Spacing.two, insets.bottom - Spacing.one);
  const dockHeight = 66 + Math.ceil(12 * Math.max(0, fontScale - 1));
  const dockMargin = Math.max(Spacing.compact, insets.left, insets.right, (width - 560) / 2);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  const [blurTargets] = useState(() => ({
    Overview: createRef<ComponentRef<typeof View>>(), Sites: createRef<ComponentRef<typeof View>>(), Alarms: createRef<ComponentRef<typeof View>>(),
    CCTV: createRef<ComponentRef<typeof View>>(), Account: createRef<ComponentRef<typeof View>>(),
  }));
  const focused = useIsFocused();
  const [visibleTab, setVisibleTab] = useState<keyof RootTabParamList>('Overview');
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const siteIds = resource.data?.sites.map(({ id }) => id).join(',') ?? '';
  const loadMeters = useCallback((signal: AbortSignal) => client.siteMeters(siteIds.split(','), signal), [client, siteIds]);
  const metersVisible = visibleTab === 'Overview' || visibleTab === 'Sites';
  const readings = useMonitoringData(loadMeters, focused && metersVisible && Boolean(siteIds), POLL_MS);
  async function refreshPortfolio() {
    await Promise.all([resource.refresh(), readings.refresh()]);
  }
  const open = (site: Site) => navigation.navigate('Site', { site });
  useEffect(() => {
    if (openedAlarmId) navigation.navigate('Notifications');
  }, [navigation, openedAlarmId]);

  return (
    <BottomTabBarHeightContext.Provider value={keyboardVisible ? 0 : dockHeight + dockBottom}>
      <Tabs.Navigator tabBarPosition="bottom" initialLayout={{ width }} keyboardDismissMode="on-drag"
      tabBar={(props) => <PortfolioTabBar {...props} dockBottom={dockBottom} dockHeight={dockHeight} dockMargin={dockMargin}
        blurTargets={blurTargets} unreadAlarmCount={unreadAlarmCount} hidden={keyboardVisible} />}
      screenListeners={({ route }) => ({ focus: () => setVisibleTab(route.name) })}
      screenLayout={({ children, route }) => (
        <BlurTargetView ref={blurTargets[route.name]} style={styles.tabScene}>{children}</BlurTargetView>
      )}
      screenOptions={{
        sceneStyle: { backgroundColor: theme.monitoringCanvas },
        swipeEnabled: !keyboardVisible,
        animationEnabled: true,
        lazy: true,
        lazyPreloadDistance: 1,
      }}>
      <Tabs.Screen name="Overview" options={{ tabBarLabel: 'Dashboard' }}>
        {({ navigation: tabs }) => <PortfolioScreen resource={resource} meters={readings} onRefresh={refreshPortfolio} onOpen={open} showWelcome={showWelcome}
          onViewProjects={() => tabs.navigate('Sites')} onNotifications={() => navigation.navigate('Notifications')}
          unreadNotificationCount={unreadNotificationCount} />}
      </Tabs.Screen>
      <Tabs.Screen name="Sites" options={{ tabBarLabel: 'Projects' }}>{() => <PortfolioScreen resource={resource} meters={readings} onRefresh={refreshPortfolio} onOpen={open} directory />}</Tabs.Screen>
      <Tabs.Screen name="Alarms" options={{
        tabBarAccessibilityLabel: unreadAlarmCount > 0 ? `Alarms, ${unreadAlarmCount} unread` : 'Alarms',
      }}>
        {() => <AlarmsScreen client={client} projects={resource.data?.sites}
          projectsError={resource.error} projectsFetching={resource.fetching} retryProjects={resource.refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="CCTV" component={CCTVScreen} />
      <Tabs.Screen name="Account">{() => <AccountScreen client={client} user={user} onSignOut={onSignOut} pushStatus={pushStatus}
        onEnablePush={onEnablePush} onRefreshPush={onRefreshPush} />}</Tabs.Screen>
      </Tabs.Navigator>
    </BottomTabBarHeightContext.Provider>
  );
}

function MonitoringNavigator({ session, client, onLogout, showWelcome, push }: {
  session: Session; client: MonitoringClient; onLogout: () => void; showWelcome: boolean;
  push: ReturnType<typeof useMobilePushRegistration>;
}) {
  const focused = useIsFocused();
  const sites = useMonitoringData(client.sites, focused);
  const { items, openedAlarmNotification, clearOpenedAlarm, unreadCount, markRead, markAllRead, refresh, loading, fetching, syncError } = useNotificationInbox(session.user.id, client);
  const unreadAlarmCount = items.filter(({ unread, alarm, alarmName, severity }) => unread && (alarm || alarmName || severity)).length;
  const signOut = () => {
    setNotificationBadge(0);
    push.stop();
    void client.signOut().catch(() => {});
    onLogout();
  };

  return (
    <MonitoringStack.Navigator screenOptions={{ headerShown: false }}>
      <MonitoringStack.Screen name="Portfolio">
        {({ navigation }) => <PortfolioTabs navigation={navigation} client={client} resource={sites} user={session.user} onSignOut={signOut} showWelcome={showWelcome}
          unreadNotificationCount={unreadCount} unreadAlarmCount={unreadAlarmCount} pushStatus={push.status} onEnablePush={push.enable} onRefreshPush={push.refresh} openedAlarmId={openedAlarmNotification?.id} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Notifications">
        {({ navigation }) => <NotificationsScreen client={client} items={items} unreadCount={unreadCount} onRefresh={refresh} loading={loading} fetching={fetching} syncError={syncError}
          onMarkRead={markRead} onMarkAllRead={markAllRead} openedAlarm={openedAlarmNotification}
          onDismissOpenedAlarm={clearOpenedAlarm} onBack={navigation.goBack} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Site">
        {({ route, navigation }) => <SiteScreen site={route.params.site} projects={sites.data?.sites ?? [route.params.site]} client={client}
          onBack={navigation.goBack} onSelectProject={(site) => navigation.setParams({ site })}
          onOpenInverter={(code) => navigation.navigate('Inverter', { site: route.params.site, code })} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Inverter" options={{ presentation: 'card', animation: 'fade' }}>
        {({ route, navigation }) => <InverterDetailsScreen key={`${route.params.site.id}/${route.params.code}`}
          site={route.params.site} code={route.params.code} client={client} onBack={navigation.goBack} />}
      </MonitoringStack.Screen>
    </MonitoringStack.Navigator>
  );
}

export function AppNavigator() {
  const scheme = useColorScheme();
  const theme = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const baseTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const [phase, setPhase] = useState<Phase>('Splash');
  const [destination, setDestination] = useState<Exclude<Phase, 'Splash'> | null>(null);
  const [authenticated, setAuthenticated] = useState<{ session: Session; client: MonitoringClient } | null>(null);
  const { session, client } = authenticated ?? {};
  const push = useMobilePushRegistration(client);
  const syncPush = push.sync;
  const [showDashboardWelcome, setShowDashboardWelcome] = useState(false);
  const [faceChallenge, setFaceChallenge] = useState<Verification | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      let next: Exclude<Phase, 'Splash'> = 'Onboarding';
      try {
        const [seen, stored] = await Promise.all([hasSeenOnboarding(), loadSession()]);
        next = seen ? 'Login' : 'Onboarding';
        if (stored) {
          try {
            const refreshed = await refreshSession(stored);
            await saveSession(refreshed);
            if (active) setAuthenticated({ session: refreshed, client: createMonitoringClient(refreshed) });
            next = 'Main';
          } catch { await saveSession(null); }
        }
      } catch { /* A fresh install still shows the introduction. */ }
      if (active) setDestination(next);
    }
    void hydrate();
    return () => { active = false; };
  }, []);

  const finishSplash = useCallback(() => {
    if (destination) setPhase(destination);
  }, [destination]);

  const finishOnboarding = useCallback(() => {
    void markOnboardingSeen().catch(() => {});
    setPhase('Login');
  }, []);
  const recordSession = useCallback((result: Session) => {
    const monitoringClient = createMonitoringClient(result);
    const saved = saveSession(result).catch(() => {});
    // Start device registration during sign-in, using only the verified session.
    void syncPush(monitoringClient, true);
    setAuthenticated({ session: result, client: monitoringClient });
    void saved;
  }, [syncPush]);

  const finishSignIn = useCallback((result: Session) => {
    recordSession(result);
    setShowDashboardWelcome(true);
    setPhase('Main');
  }, [recordSession]);

  const openVerifiedDashboard = useCallback(() => {
    setFaceChallenge(null);
    setShowDashboardWelcome(false);
    setPhase('Main');
  }, []);
  const signOut = useCallback(() => {
    setShowDashboardWelcome(false);
    setAuthenticated(null); setPhase('Login');
  }, []);

  return (
    <NavigationContainer linking={linking} theme={{ ...baseTheme, colors: {
      ...baseTheme.colors, background: theme.background, card: theme.backgroundElement,
      text: theme.text, border: theme.border, primary: theme.primary,
    } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: WelcomeColors.canvas } }}>
        {phase === 'Splash' && <Stack.Screen name="Splash">{() => <WelcomeSplashScreen ready={destination !== null} onComplete={finishSplash} />}</Stack.Screen>}
        {phase === 'Onboarding' && <Stack.Screen name="Onboarding">{() => <OnboardingScreen onComplete={finishOnboarding} />}</Stack.Screen>}
        {phase === 'Login' && (
          <Stack.Group>
            <Stack.Screen name="Login">
              {({ navigation }) => <LoginScreen onSignedIn={finishSignIn} onFaceChallenge={(verification) => {
                setFaceChallenge(verification);
                navigation.navigate('FaceVerification');
              }} />}
            </Stack.Screen>
            {Platform.OS !== 'web' && (
              <Stack.Screen name="FaceVerification" options={{ animation: 'default', orientation: 'portrait' }}
                listeners={{ transitionEnd: ({ data }) => { if (data.closing) setFaceChallenge(null); } }}>
                {({ navigation }) => faceChallenge && <FaceVerificationScreen key={faceChallenge.verificationToken}
                  verification={faceChallenge} verifiedUser={session?.user} onBack={navigation.goBack}
                  onVerified={recordSession} onContinue={openVerifiedDashboard} />}
              </Stack.Screen>
            )}
          </Stack.Group>
        )}
        {phase === 'Main' && session && client && <Stack.Screen name="Main">{() => (
          <MonitoringNavigator key={session.user.id} session={session} client={client} onLogout={signOut} showWelcome={showDashboardWelcome} push={push} />
        )}</Stack.Screen>}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabScene: { flex: 1 },
  tabBarFrame: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 10 },
  tabBarItems: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.one,
    paddingTop: Spacing.one, paddingBottom: Spacing.one },
  tabBarItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: Spacing.half },
  tabIconWrap: { alignItems: 'center', justifyContent: 'center' },
  tabIcon: {
    width: 42, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'transparent',
  },
  tabBadge: { position: 'absolute', top: -6, right: -10, minWidth: 17, height: 17,
    paddingHorizontal: Spacing.one, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: NotificationUnread.fill },
  tabBadgeText: { color: NotificationUnread.ink, fontFamily: Fonts.bold, fontSize: 10, lineHeight: 14 },
});
