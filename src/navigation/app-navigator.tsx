import { Platform, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { DarkTheme, DefaultTheme, NavigationContainer, useIsFocused, type LinkingOptions, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import { useCallback, useEffect, useState } from 'react';

import { monitoringTabIcons } from '@/constants/monitoring-icons';
import { Colors, Fonts, NotificationUnread, Radius, Typography, WelcomeColors } from '@/constants/theme';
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

const Tabs = createBottomTabNavigator<RootTabParamList>();
const MonitoringStack = createNativeStackNavigator<MonitoringStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/')],
  config: { screens: { Main: { screens: { Portfolio: { screens: { Overview: '', Sites: 'sites', Alarms: 'alarms', CCTV: 'cctv', Account: 'account' } } } } } },
};

function PortfolioTabs({ navigation, client, user, onSignOut, showWelcome, unreadNotificationCount, unreadAlarmCount, pushStatus, onEnablePush, onRefreshPush, openedAlarmId }: {
  navigation: NativeStackScreenProps<MonitoringStackParamList, 'Portfolio'>['navigation'];
  client: MonitoringClient;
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
  const focused = useIsFocused();
  const [visibleTab, setVisibleTab] = useState<keyof RootTabParamList>('Overview');
  const resource = useMonitoringData(client.sites, focused);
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
    <Tabs.Navigator screenListeners={({ route }) => ({ focus: () => setVisibleTab(route.name) })}
      screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: theme.primary,
      tabBarInactiveTintColor: theme.textSecondary,
      tabBarStyle: { backgroundColor: theme.backgroundElement, borderTopColor: theme.border },
      tabBarLabelStyle: { fontFamily: Fonts.medium, fontSize: Typography.caption.fontSize },
      tabBarIcon: ({ color, size, focused }) => (
        <View style={{ width: 52, height: 30, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center',
          backgroundColor: focused ? theme.backgroundSelected : 'transparent' }}>
          <Lineicons icon={monitoringTabIcons[route.name]} size={size} color={color} strokeWidth={focused ? 2.2 : 1.7} />
        </View>
      ),
    })}>
      <Tabs.Screen name="Overview" options={{ tabBarLabel: 'Dashboard' }}>
        {({ navigation: tabs }) => <PortfolioScreen resource={resource} meters={readings} onRefresh={refreshPortfolio} onOpen={open} showWelcome={showWelcome}
          onViewProjects={() => tabs.navigate('Sites')} onNotifications={() => navigation.navigate('Notifications')}
          unreadNotificationCount={unreadNotificationCount} />}
      </Tabs.Screen>
      <Tabs.Screen name="Sites" options={{ tabBarLabel: 'Projects' }}>{() => <PortfolioScreen resource={resource} meters={readings} onRefresh={refreshPortfolio} onOpen={open} directory />}</Tabs.Screen>
      <Tabs.Screen name="Alarms" options={{
        tabBarBadge: unreadAlarmCount > 0 ? (unreadAlarmCount > 99 ? '99+' : unreadAlarmCount) : undefined,
        tabBarBadgeStyle: { backgroundColor: NotificationUnread.fill, color: NotificationUnread.ink, fontFamily: Fonts.bold },
        tabBarAccessibilityLabel: unreadAlarmCount > 0 ? `Alarms, ${unreadAlarmCount} unread` : 'Alarms',
      }}>
        {() => <AlarmsScreen client={client} projects={resource.data?.sites}
          projectsError={resource.error} projectsFetching={resource.fetching} retryProjects={resource.refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="CCTV">
        {() => <CCTVScreen userId={user.id} projects={resource.data?.sites} loading={resource.loading}
          error={resource.error} refreshing={resource.fetching} refresh={resource.refresh} focused={focused && visibleTab === 'CCTV'} />}
      </Tabs.Screen>
      <Tabs.Screen name="Account">{() => <AccountScreen client={client} user={user} onSignOut={onSignOut} pushStatus={pushStatus}
        onEnablePush={onEnablePush} onRefreshPush={onRefreshPush} />}</Tabs.Screen>
    </Tabs.Navigator>
  );
}

function MonitoringNavigator({ session, client, onLogout, showWelcome, push }: {
  session: Session; client: MonitoringClient; onLogout: () => void; showWelcome: boolean;
  push: ReturnType<typeof useMobilePushRegistration>;
}) {
  const { items, openedAlarmNotification, clearOpenedAlarm, unreadCount, markRead, markAllRead, refresh, loading, syncError } = useNotificationInbox(session.user.id, client);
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
        {({ navigation }) => <PortfolioTabs navigation={navigation} client={client} user={session.user} onSignOut={signOut} showWelcome={showWelcome}
          unreadNotificationCount={unreadCount} unreadAlarmCount={unreadAlarmCount} pushStatus={push.status} onEnablePush={push.enable} onRefreshPush={push.refresh} openedAlarmId={openedAlarmNotification?.id} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Notifications">
        {({ navigation }) => <NotificationsScreen client={client} items={items} unreadCount={unreadCount} onRefresh={refresh} loading={loading} syncError={syncError}
          onMarkRead={markRead} onMarkAllRead={markAllRead} openedAlarm={openedAlarmNotification}
          onDismissOpenedAlarm={clearOpenedAlarm} onBack={navigation.goBack} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Site">
        {({ route, navigation }) => <SiteScreen key={route.params.site.id} site={route.params.site} client={client}
          onBack={navigation.goBack} onOpenInverter={(code) => navigation.navigate('Inverter', { site: route.params.site, code })} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Inverter">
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
