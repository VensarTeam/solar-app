import { Platform, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { DarkTheme, DefaultTheme, NavigationContainer, useIsFocused, type LinkingOptions, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import { useCallback, useEffect, useState } from 'react';

import { monitoringTabIcons } from '@/constants/monitoring-icons';
import { Colors, Fonts, Radius, Typography, WelcomeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMobilePushRegistration, type PushRegistrationStatus } from '@/hooks/use-mobile-push-registration';
import { useNotificationInbox } from '@/hooks/use-notification-inbox';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { AlarmsScreen } from '@/screens/alarms-screen';
import { NotificationsScreen } from '@/screens/notifications-screen';
import { InverterDetailsScreen } from '@/screens/inverter-details-screen';
import { AccountScreen, PortfolioScreen, SiteScreen } from '@/screens/monitoring-screens';
import { createMonitoringClient, POLL_MS, type MonitoringClient, type Site } from '@/services/monitoring';
import { LoginScreen } from '@/screens/auth-screens';
import { FaceVerificationScreen } from '@/screens/face-verification-screen';
import { OnboardingScreen, WelcomeSplashScreen } from '@/screens/welcome-screen';
import { hasSeenOnboarding, loadSession, markOnboardingSeen, refreshSession, saveSession, type Session, type Verification } from '@/services/auth';

type RootTabParamList = { Overview: undefined; Sites: undefined; Alarms: undefined; Account: undefined };
type MonitoringStackParamList = { Portfolio: NavigatorScreenParams<RootTabParamList> | undefined; Site: { site: Site }; Inverter: { site: Site; code: string }; Notifications: undefined };
type RootStackParamList = { Splash: undefined; Onboarding: undefined; Login: undefined; FaceVerification: undefined; Main: NavigatorScreenParams<MonitoringStackParamList> | undefined };
type Phase = Exclude<keyof RootStackParamList, 'FaceVerification'>;

const Tabs = createBottomTabNavigator<RootTabParamList>();
const MonitoringStack = createNativeStackNavigator<MonitoringStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/')],
  config: { screens: { Main: { screens: { Portfolio: { screens: { Overview: '', Sites: 'sites', Alarms: 'alarms', Account: 'account' } } } } } },
};

function PortfolioTabs({ navigation, client, user, onSignOut, showWelcome, hasUnreadNotifications, pushStatus, pushTestToken, onEnablePush, onRefreshPush, openedAlarmId }: {
  navigation: NativeStackScreenProps<MonitoringStackParamList, 'Portfolio'>['navigation'];
  client: MonitoringClient;
  user: Session['user'];
  onSignOut: () => void;
  showWelcome: boolean;
  hasUnreadNotifications: boolean;
  pushStatus: PushRegistrationStatus;
  pushTestToken?: string;
  onEnablePush: () => void;
  onRefreshPush: () => Promise<void>;
  openedAlarmId?: string;
}) {
  const scheme = useColorScheme();
  const theme = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const focused = useIsFocused();
  const resource = useMonitoringData(client.sites, focused, POLL_MS);
  const open = (site: Site) => navigation.navigate('Site', { site });
  useEffect(() => {
    if (openedAlarmId) navigation.navigate('Notifications');
  }, [navigation, openedAlarmId]);

  return (
    <Tabs.Navigator screenOptions={({ route }) => ({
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
        {({ navigation: tabs }) => <PortfolioScreen resource={resource} onOpen={open} showWelcome={showWelcome}
          onViewProjects={() => tabs.navigate('Sites')} onNotifications={() => navigation.navigate('Notifications')}
          hasUnreadNotifications={hasUnreadNotifications} />}
      </Tabs.Screen>
      <Tabs.Screen name="Sites" options={{ tabBarLabel: 'Projects' }}>{() => <PortfolioScreen resource={resource} onOpen={open} directory />}</Tabs.Screen>
      <Tabs.Screen name="Alarms">
        {() => <AlarmsScreen client={client} projects={resource.data?.map(({ site }) => site)}
          projectsError={resource.error} retryProjects={resource.refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="Account">{() => <AccountScreen client={client} user={user} onSignOut={onSignOut} pushStatus={pushStatus} pushTestToken={pushTestToken}
        onEnablePush={onEnablePush} onRefreshPush={onRefreshPush} />}</Tabs.Screen>
    </Tabs.Navigator>
  );
}

function MonitoringNavigator({ session, client, onLogout, showWelcome, push }: {
  session: Session; client: MonitoringClient; onLogout: () => void; showWelcome: boolean;
  push: ReturnType<typeof useMobilePushRegistration>;
}) {
  const { items, openedAlarmNotification, clearOpenedAlarm, hasUnread, markRead, markAllRead, refresh } = useNotificationInbox(session.user.id);
  const signOut = () => {
    push.stop();
    void client.signOut().catch(() => {});
    onLogout();
  };

  return (
    <MonitoringStack.Navigator screenOptions={{ headerShown: false }}>
      <MonitoringStack.Screen name="Portfolio">
        {({ navigation }) => <PortfolioTabs navigation={navigation} client={client} user={session.user} onSignOut={signOut} showWelcome={showWelcome}
          hasUnreadNotifications={hasUnread} pushStatus={push.status} pushTestToken={push.testToken} onEnablePush={push.enable} onRefreshPush={push.refresh} openedAlarmId={openedAlarmNotification?.id} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Notifications">
        {({ navigation }) => <NotificationsScreen client={client} items={items} hasUnread={hasUnread} onRefresh={refresh}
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
  const [destination, setDestination] = useState<Phase | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const [authenticated, setAuthenticated] = useState<{ session: Session; client: MonitoringClient } | null>(null);
  const { session, client } = authenticated ?? {};
  const push = useMobilePushRegistration(client);
  const syncPush = push.sync;
  const [showDashboardWelcome, setShowDashboardWelcome] = useState(false);
  const [faceChallenge, setFaceChallenge] = useState<Verification | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      let next: Phase = 'Onboarding';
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

  const currentPhase = phase === 'Splash' && splashDone && destination ? destination : phase;

  const finishSplash = useCallback(() => setSplashDone(true), []);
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
        {currentPhase === 'Splash' && <Stack.Screen name="Splash">{() => <WelcomeSplashScreen onDone={finishSplash} />}</Stack.Screen>}
        {currentPhase === 'Onboarding' && <Stack.Screen name="Onboarding">{() => <OnboardingScreen onComplete={finishOnboarding} />}</Stack.Screen>}
        {currentPhase === 'Login' && (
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
        {currentPhase === 'Main' && session && client && <Stack.Screen name="Main">{() => (
          <MonitoringNavigator key={session.user.id} session={session} client={client} onLogout={signOut} showWelcome={showDashboardWelcome} push={push} />
        )}</Stack.Screen>}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
