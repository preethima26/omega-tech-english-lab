# Omega Tech English Lab — Android & Google Play Store Build Guide

The native Capacitor Android project is generated and synced at `android/` with:
- **App Name:** `Omega Tech English Lab`
- **App ID / Package Name:** `in.omegatech.englishlab`
- **Web Assets:** Bundled locally inside `android/app/src/main/assets/public` (does NOT load a remote Vercel WebView)
- **Permissions:** `INTERNET`, `ACCESS_NETWORK_STATE`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`
- **Branding:** Custom Omega Tech launcher icons (`mipmap-mdpi` → `xxxhdpi`), `#3b0764` splash screen, `#5b21b6` status bar, hardware back-button handler, and HTTPS-only enforcement (`usesCleartextTraffic="false"`).

---

## Prerequisites on Build Machine
Install **Android Studio** (includes JDK 17/21 JBR + Android SDK Platform 35):
- https://developer.android.com/studio

---

## 1. Build Debug APK (for Testing on Android Phones)
```powershell
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```
**Output:** `android/app/build/outputs/apk/debug/app-debug.apk`

---

## 2. Generate Your Play Store Release Keystore (One-Time)
```powershell
cd android\app
keytool -genkey -v -keystore omega-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias omega-english-lab
```
Copy `android/keystore.properties.example` → `android/keystore.properties` (gitignored) and enter your keystore password & key password.

---

## 3. Build Signed Release APK & Signed AAB (Google Play Store)
```powershell
cd android
.\gradlew.bat assembleRelease
.\gradlew.bat bundleRelease
```
- **Signed Release APK:** `android/app/build/outputs/apk/release/app-release.apk`
- **Signed Play Store AAB:** `android/app/build/outputs/bundle/release/app-release.aab`

*(Or open in Android Studio via `npx cap open android` → **Build → Generate Signed Bundle / APK**.)*

---

## 4. Google Play Console Checklist
1. **Play Console Account:** Register / sign in at https://play.google.com/console.
2. **Create App:** Name `Omega Tech English Lab`, Package `in.omegatech.englishlab`, Category `Education`.
3. **Store Listing Assets:**
   - App Icon: `public/assets/icon-512.png` (512×512 PNG)
   - Feature Graphic (1024×500 PNG) + Phone & Tablet screenshots
4. **Privacy Policy URL:** Required because the app uses `RECORD_AUDIO` and serves students/minors (state clearly that voice speech-to-text transcripts are used for pronunciation scoring and raw audio is never recorded or stored).
5. **Data Safety & Families Policy:** Declare Firebase Firestore storage (name, grade, mobile/parent mobile, learning progress) and complete the Target Audience & Content Rating questionnaires.
6. **Upload `app-release.aab`:** Create an Internal / Closed Testing track first, verify on real Android devices, then promote to Production.
