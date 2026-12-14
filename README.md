# Vensar Solar mobile app

Expo SDK 58 / React Native app. New users see a branded splash, three swipeable
onboarding pages, and sign in. Mobile sign-in verifies the password, then prompts for consent before scanning a selfie. Browser sign-in uses a six-digit email code.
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

Use a native development build to run Firebase Messaging on iOS or Android.

Auth and monitoring requests default to the same development API as the website:
`https://solar-energy.vensar.in/api/v1`. Set `EXPO_PUBLIC_API_BASE_URL` to use
another environment. On device, enter a registered 10-digit mobile number and
password, then center your face in the front-camera guide and blink once. Use a physical phone to test face detection and capture. The app keeps the session in SecureStore
and refreshes it at launch or when an API rejects an expired access token.
Onboarding is shown once. Use an account with a configured email address.

Navigation uses React Navigation. The generated `ios/` and `android/` projects
are intentionally not ignored, so they can be committed and edited in Xcode
and Android Studio. The Android application ID is `com.solar.vensar` and the iOS bundle identifier is
`com.vensar.solar`.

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

## Android release APK

The local release signing key and passwords are stored in the ignored `.signing/`
folder. Back up **both files** there securely before distributing an APK. Keep this
key for future updates; a newly generated key cannot update an existing install.
If the app is already on Google Play, use its existing upload key instead.

From the project root, build a signed, compressed APK with:

```bash
cd android
JAVA_HOME='/Applications/Android Studio.app/Contents/jbr/Contents/Home' ./gradlew :app:assembleRelease
```

The result is `android/app/build/outputs/apk/release/app-release.apk` (version
1.0.0). The local key is separate from any EAS managed key. To use EAS for store
releases, configure EAS to use the same upload key so signatures remain consistent.

## Push notifications

On a native build, complete mobile sign-in and allow notifications. The app
registers its Firebase token with the backend for the current session and
refreshes the registration when the token changes. You can retry from
**Account → Enable notifications**. Sessions issued before the push registration
update require a fresh mobile sign-in. The Firebase Apple app also needs an APNs
authentication key configured in Firebase Console, and its Apple signing profile
must include Push Notifications for `com.vensar.solar`.

The backend sends push notifications for new Critical and High inverter alarms
to sessions with project access. Tap the push or its inbox row to open that
alarm's detail sheet. The app saves read status locally, and iOS builds with the
badge module sync it to the backend so incoming alarm pushes carry the unread
count. Enable **Badges** in the iPhone's notification settings to display it on
the Home Screen. Marking the inbox as read clears the badge. Signing out removes
the server registration for that session. Configure Firebase Admin credentials
on the backend before enabling push delivery.

If Xcode selects `iOS Team Provisioning Profile: *`, enable **Push Notifications**
on the explicit `com.vensar.solar` App ID in the Apple Developer team. In the
`VensarSolar` target's **Signing & Capabilities**, select that team and let Xcode
refresh the development profile with automatic signing.

The client config files in `config/firebase/` are the source for Expo prebuild.
If you replace either file, update its copy in the corresponding native project
or regenerate the native files before building. Keep APNs keys and Firebase
service-account keys outside the mobile app.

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

## App Store account and privacy links

The Account screen opens the [Solar Energy Privacy Policy](https://solar-energy.vensar.in/privacy-policy.html)
and [Terms & Conditions](https://solar-energy.vensar.in/terms-and-conditions.html) directly.
Use the same privacy policy URL in App Store Connect.

Confirm which account details, face photos and templates, and push device
identifiers are collected or retained before completing App Privacy. Give
App Review access to an account that can complete sign-in and reach the
monitoring screens. The account-deletion request currently opens the Vensar
contact page. If the app supports account creation, use a dedicated deletion
flow or a direct link to the page where users can initiate deletion.
