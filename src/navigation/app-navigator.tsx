import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Lineicons } from '@lineiconshq/react-native-lineicons';
import { DarkTheme, DefaultTheme, NavigationContainer, useIsFocused, type LinkingOptions, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { monitoringTabIcons } from '@/constants/monitoring-icons';
import { Colors, Fonts, Radius, Typography, WelcomeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMonitoringData } from '@/hooks/use-monitoring-data';
import { AlarmsScreen } from '@/screens/alarms-screen';
import { AccountScreen, PortfolioScreen, SiteScreen } from '@/screens/monitoring-screens';
import { createMonitoringClient, POLL_MS, type MonitoringClient, type Site } from '@/services/monitoring';
import { LoginScreen } from '@/screens/auth-screens';
import { OnboardingScreen, WelcomeSplashScreen } from '@/screens/welcome-screen';
import { hasSeenOnboarding, loadSession, markOnboardingSeen, refreshSession, saveSession, type Session } from '@/services/auth';

type RootTabParamList = { Overview: undefined; Sites: undefined; Alarms: undefined; Account: undefined };
type MonitoringStackParamList = { Portfolio: NavigatorScreenParams<RootTabParamList> | undefined; Site: { site: Site } };
type RootStackParamList = { Splash: undefined; Onboarding: undefined; Login: undefined; Main: NavigatorScreenParams<MonitoringStackParamList> | undefined };
type Phase = keyof RootStackParamList;

const Tabs = createBottomTabNavigator<RootTabParamList>();
const MonitoringStack = createNativeStackNavigator<MonitoringStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/')],
  config: { screens: { Main: { screens: { Portfolio: { screens: { Overview: '', Sites: 'sites', Alarms: 'alarms', Account: 'account' } } } } } },
};

function PortfolioTabs({ navigation, client, user, onSignOut, showWelcome }: {
  navigation: NativeStackScreenProps<MonitoringStackParamList, 'Portfolio'>['navigation'];
  client: MonitoringClient;
  user: Session['user'];
  onSignOut: () => void;
  showWelcome: boolean;
}) {
  const scheme = useColorScheme();
  const theme = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const focused = useIsFocused();
  const resource = useMonitoringData(client.sites, focused, POLL_MS);
  const open = (site: Site) => navigation.navigate('Site', { site });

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
          onViewProjects={() => tabs.navigate('Sites')} onAccount={() => tabs.navigate('Account')}
          initials={user.username?.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('')} />}
      </Tabs.Screen>
      <Tabs.Screen name="Sites" options={{ tabBarLabel: 'Projects' }}>{() => <PortfolioScreen resource={resource} onOpen={open} directory />}</Tabs.Screen>
      <Tabs.Screen name="Alarms">
        {() => <AlarmsScreen client={client} projects={resource.data?.map(({ site }) => site)}
          projectsError={resource.error} retryProjects={resource.refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="Account">{() => <AccountScreen user={user} onSignOut={onSignOut} />}</Tabs.Screen>
    </Tabs.Navigator>
  );
}

function MonitoringNavigator({ session, onLogout, showWelcome }: { session: Session; onLogout: () => void; showWelcome: boolean }) {
  const client = useMemo(() => createMonitoringClient(session), [session]);
  const signOut = () => {
    void client.signOut().catch(() => {});
    onLogout();
  };

  return (
    <MonitoringStack.Navigator screenOptions={{ headerShown: false }}>
      <MonitoringStack.Screen name="Portfolio">
        {({ navigation }) => <PortfolioTabs navigation={navigation} client={client} user={session.user} onSignOut={signOut} showWelcome={showWelcome} />}
      </MonitoringStack.Screen>
      <MonitoringStack.Screen name="Site">
        {({ route, navigation }) => <SiteScreen key={route.params.site.id} site={route.params.site} client={client} onBack={navigation.goBack} />}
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
  const [session, setSession] = useState<Session | null>(null);
  const [showDashboardWelcome, setShowDashboardWelcome] = useState(false);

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
            if (active) setSession(refreshed);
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
  const finishSignIn = useCallback((result: Session) => {
    setSession(result);
    void saveSession(result).catch(() => {});
    setShowDashboardWelcome(true);
    setPhase('Main');
  }, []);
  const signOut = useCallback(() => {
    setShowDashboardWelcome(false);
    setSession(null); setPhase('Login');
  }, []);

  return (
    <NavigationContainer linking={linking} theme={{ ...baseTheme, colors: {
      ...baseTheme.colors, background: theme.background, card: theme.backgroundElement,
      text: theme.text, border: theme.border, primary: theme.primary,
    } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: WelcomeColors.canvas } }}>
        {currentPhase === 'Splash' && <Stack.Screen name="Splash">{() => <WelcomeSplashScreen onDone={finishSplash} />}</Stack.Screen>}
        {currentPhase === 'Onboarding' && <Stack.Screen name="Onboarding">{() => <OnboardingScreen onComplete={finishOnboarding} />}</Stack.Screen>}
        {currentPhase === 'Login' && <Stack.Screen name="Login">{() => <LoginScreen onSignedIn={finishSignIn} />}</Stack.Screen>}
        {currentPhase === 'Main' && session && <Stack.Screen name="Main">{() => (
          <MonitoringNavigator session={session} onLogout={signOut} showWelcome={showDashboardWelcome} />
        )}</Stack.Screen>}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
