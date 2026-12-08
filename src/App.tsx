import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BrandLogoProvider } from '@/components/ui/brand-logo-row';
import { AppNavigator } from '@/navigation/app-navigator';

void SplashScreen.preventAutoHideAsync();

export default function App() {
  const [loaded, error] = useFonts({
    Geist_400Regular: require('@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf'),
    Geist_500Medium: require('@expo-google-fonts/geist/500Medium/Geist_500Medium.ttf'),
    Geist_600SemiBold: require('@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf'),
    Geist_700Bold: require('@expo-google-fonts/geist/700Bold/Geist_700Bold.ttf'),
  });

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <BrandLogoProvider>
          {Platform.OS === 'android' ? (
            <KeyboardProvider preload={false}>
              <AppNavigator />
            </KeyboardProvider>
          ) : <AppNavigator />}
        </BrandLogoProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
