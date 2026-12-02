# Vensar Solar mobile app

Expo SDK 58 / React Native app. New users see a branded splash, three swipeable
onboarding pages, and sign in. Mobile sign in uses the backend's password → face photo flow.
After sign-in, the app shows a read-only portfolio overview, the user's sites,
and their account. Each site opens its generation history, inverter readings,
grid readings, and weather.

- [Design system and component guide](DESIGN_SYSTEM.md)
- [Theme tokens](src/constants/theme.ts)
- [Component previews](src/screens/components-screen.tsx)

## Run

```bash
npm install
npx expo start
```

Open in Expo Go or an emulator. Mobile screens are checked on iOS and Android.

Auth and monitoring requests default to the same development API as the website:
`https://solar-energy.vensar.in/dev/v1`. Set `EXPO_PUBLIC_API_BASE_URL` to use
another environment. On device, enter a registered 10-digit mobile number and
password, then center your face and blink once. The front camera takes the photo
automatically and submits it for backend face verification. The app keeps
the session in SecureStore and refreshes it at launch or when an API rejects an expired access token. Onboarding is shown once.
Blink capture needs a rebuilt native app and a physical device with a front
camera. The blink triggers the shutter on the device. The backend verifies the
resulting still photo.

Navigation uses React Navigation. The generated `ios/` and `android/` projects
are intentionally not ignored, so they can be committed and edited in Xcode
and Android Studio. The current native identifiers are `in.vensar.solarapp`.

For local native development:

```bash
cd ios && pod install
open VensarSolar.xcworkspace
```

Open `android/` in Android Studio, or run `npm run android`. Run `npm run ios`
for an iOS simulator build. Regenerate native projects after app config changes
with `npx expo prebuild --no-install` (or `--clean` to recreate both folders);
repeatable native customizations should be
represented in config plugins before doing so.

## Check

```bash
npm run lint
npx tsc --noEmit
npx expo export --platform ios
npx expo export --platform android
```

## Monitoring API

| View | Backend reads |
| --- | --- |
| Overview and sites | `/permissions/menu`, `/projects`, and `/telemetry/meter/:projectId?dbFallback=false` |
| Site details | `/dashboard/:projectId/summary`, `/trend`, `/energy?filter=7`, `/peak-day-gen`, and `/telemetry/inverter/:projectId/units` |

The overview totals include the number of contributing sites when coverage is
partial. Project capacity comes from the catalog. Energy counters remain visible when the
RTU reading is stale, and freshness is shown separately. The app polls current readings every 30 seconds while
the monitoring screen is in the foreground and supports pull-to-refresh.
