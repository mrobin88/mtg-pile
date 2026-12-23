# Native builds (iOS and Android)

The React app is wrapped with [Capacitor](https://capacitorjs.com), so the same
codebase ships to the browser and both app stores. The native projects live in
`android/` and `ios/` and are committed.

## What you need installed

| Tool | Version | Why |
| --- | --- | --- |
| Node | 24+ | The Capacitor CLI requires it |
| JDK | 21 | Android Gradle build |
| Android SDK | platform 37, build-tools 37.0.0 | Matches Capacitor 9's `compileSdk` |
| Xcode | 16+ | iOS only, macOS only |

## The one setting that matters

A native webview serves the app from `capacitor://localhost` (iOS) or
`https://localhost` (Android), not from your server. Relative `/api/...` paths
therefore resolve against the webview and fail.

Set `REACT_APP_API_BASE_URL` to the deployed API origin when building for a
device:

```bash
REACT_APP_API_BASE_URL=https://api.yourdomain.com npm run build:native
npx cap sync
```

`src/utils/apiConfig.js` throws a clear error if a native build runs without
this set, rather than failing later with a confusing 404.

The API must also allow the native origins. `server.js` reads a
comma-separated `CORS_ORIGINS` allowlist, defaulting to the Capacitor origins
plus `localhost:3000`:

```bash
CORS_ORIGINS=https://api.yourdomain.com,capacitor://localhost,https://localhost
```

## Android

```bash
REACT_APP_API_BASE_URL=https://api.yourdomain.com npm run build:native
npx cap sync android
npx cap open android        # or: npm run android:open
```

Build from the command line:

```bash
cd android
./gradlew assembleDebug     # debug APK
./gradlew bundleRelease     # Play Store AAB
```

Output:
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`
- Release bundle: `android/app/build/outputs/bundle/release/app-release.aab`

### Play Store requirements

1. **Signing.** Generate an upload keystore and reference it from
   `android/app/build.gradle`. Never commit the keystore or its passwords.

   ```bash
   keytool -genkey -v -keystore upload-keystore.jks \
     -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```

2. **App bundle, not APK.** Play requires `.aab` for new apps.
3. **Target SDK.** Play requires a recent target API level each year.
   Capacitor 9 targets 37, which is current.
4. **Store listing.** Title, short description (80 chars), full description
   (4000 chars), 2–8 phone screenshots, a 512×512 icon, and a 1024×500 feature
   graphic. All are required.
5. **Privacy policy URL.** Required for any app that collects data. This app
   stores an email address and card lists, so it needs one.
6. **Data safety form.** Declare what is collected (email, user content) and
   that it is transmitted over HTTPS.

## iOS

Requires macOS with Xcode.

```bash
REACT_APP_API_BASE_URL=https://api.yourdomain.com npm run build:native
npx cap sync ios
npx cap open ios            # or: npm run ios:open
```

Then in Xcode: set the signing team, bump the version and build number, and
use Product → Archive to upload.

### App Store requirements

1. **Apple Developer Program** membership ($99/year).
2. **App icons.** Generated in `ios/App/App/Assets.xcassets/AppIcon.appiconset`,
   including the required 1024×1024 marketing icon. Icons must be opaque with no
   alpha channel — App Store Connect rejects alpha.
3. **Screenshots** for 6.7" and 6.5" iPhone, and 12.9" iPad if you support iPad.
4. **App Privacy** answers in App Store Connect, matching the privacy policy.
5. **Guideline 4.2.** Apple rejects apps that are only a repackaged website with
   no native value. This app has offline-tolerant behavior and native
   navigation, but a reviewer may still push back. Be ready to explain what it
   does that the website does not.

## What is already configured

- **Safe areas.** `App.css` pads for the notch and home indicator using
  `env(safe-area-inset-*)`.
- **Status bar.** Light background with dark content, set in
  `src/utils/nativeShell.js`.
- **Android back button.** Walks history, then exits from the root route
  instead of closing the app from any screen.
- **Splash screen.** Cream background, 1.2s, configured in
  `capacitor.config.json`.
- **Icons.** All Android densities plus adaptive icon layers, and the full iOS
  icon set.
- **Session persistence.** The app restores the logged-in user from the stored
  token on launch, so being killed by the OS does not log you out.

## Known gaps before submitting

- **No release signing config.** `android/app/build.gradle` still uses the debug
  signing key for release builds. This must be replaced before uploading.
- **No screenshots.** Both stores require them; none have been captured.
- **App ID is `com.mrobin88.mtgpile`.** Change it in `capacitor.config.json`
  before the first store upload if you want a different one, because it cannot
  be changed after publishing.
- **Trademark.** The app icon and name reference Magic: The Gathering, which is
  Wizards of the Coast's trademark. See the note in the pull request.
