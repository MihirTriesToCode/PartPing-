# PartPing for Android

[Download the signed APK](release/PartPing.apk?raw=true) for Android 10 or newer. The app opens the [hosted PartPing site](https://partping-android-aab3f.vercel.app/) over HTTPS. It needs internet access. The server manages the private API keys.

## Release build on Windows

Use JDK 17, Android SDK 37 and Build Tools 37.0.0. Set ANDROID_HOME to the SDK directory. Supply PARTPING_KEYSTORE (absolute path), PARTPING_KEY_ALIAS, PARTPING_STORE_PASSWORD and PARTPING_KEY_PASSWORD through the environment. Keep the original signing key outside Git.

From the android directory run

```powershell
.\gradlew.bat :app:assembleRelease "-PdemoHost=partping-android-aab3f.vercel.app" "-PdemoPackage=app.partping.mobile"
```

Gradle writes app/build/outputs/apk/release/app-release.apk. Verify the signature before replacing release/PartPing.apk and updating release/SHA256SUMS.txt.

The hosting/.well-known/assetlinks.json file records the public certificate fingerprint served by the Android site. It must match the signing key for verified launch. The APK does not contain a copy of the website.
