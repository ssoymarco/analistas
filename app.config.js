// Dynamic Expo config layered on top of app.json.
//
// app.json stays the single source of truth; Expo passes its parsed contents in
// as `config` and this file only adjusts two things:
//
// 1. ANDROID: drops the `expo-dynamic-app-icon` config plugin. The custom
//    app-icon picker is a PREMIUM feature, and premium is disabled on Android
//    for now (no Play Billing / RevenueCat Android yet), so the plugin adds zero
//    user-facing value there — and it was breaking the Android Gradle build
//    under Expo SDK 54. iOS keeps the plugin (premium is live on iOS).
//
// 2. BETA (APP_VARIANT=beta): turns the app into «Analistas Beta», a separate
//    app (its own identifier, name, icon and link scheme) that installs next to
//    the store app without replacing it. See docs/V2_CONSTRUCCION.md.
const fs = require('fs');
const path = require('path');

const BETA_ID = 'app.analistas.beta';
const BETA_IOS_FIREBASE = './firebase/beta/GoogleService-Info.plist';
const BETA_ANDROID_FIREBASE = './firebase/beta/google-services.json';

const pluginName = (p) => (Array.isArray(p) ? p[0] : p);

/** Value of a <key>…</key><string>…</string> pair in a .plist file. */
function plistString(file, key) {
  const text = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const m = text.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`));
  return m ? m[1].trim() : null;
}

function missingFirebaseFile(file, platform) {
  return new Error(
    `Falta ${file}. Es el archivo de Firebase de «Analistas Beta» para ${platform} ` +
      `(app registrada con el identificador ${BETA_ID}). Cómo obtenerlo: docs/V2_CONSTRUCCION.md.`
  );
}

function applyBeta(config) {
  // Which platform is being built (EAS sets it). Locally (prebuild, export,
  // update) it is unset and both files are needed.
  const platform = process.env.EAS_BUILD_PLATFORM;
  const needsIos = platform !== 'android';
  const needsAndroid = platform !== 'ios';
  const hasIos = fs.existsSync(path.join(__dirname, BETA_IOS_FIREBASE));
  const hasAndroid = fs.existsSync(path.join(__dirname, BETA_ANDROID_FIREBASE));
  if (needsIos && !hasIos) throw missingFirebaseFile(BETA_IOS_FIREBASE, 'iPhone');
  if (needsAndroid && !hasAndroid) throw missingFirebaseFile(BETA_ANDROID_FIREBASE, 'Android');

  config.name = 'Analistas Beta';
  config.scheme = 'analistasbeta';
  config.icon = './assets/beta/icon.png';
  config.extra = { ...config.extra, variant: 'beta' };

  config.ios = { ...config.ios, bundleIdentifier: BETA_ID };
  if (hasIos) {
    const plistBundle = plistString(BETA_IOS_FIREBASE, 'BUNDLE_ID');
    if (plistBundle !== BETA_ID) {
      throw new Error(`${BETA_IOS_FIREBASE} es de la app «${plistBundle}», no de ${BETA_ID}.`);
    }
    config.ios.googleServicesFile = BETA_IOS_FIREBASE;

    // Google sign-in returns to the app through a link scheme that belongs to
    // each Firebase iOS app, so the Beta needs its own (it is in its .plist).
    const googleScheme = plistString(BETA_IOS_FIREBASE, 'REVERSED_CLIENT_ID');
    const infoPlist = { ...config.ios.infoPlist };
    if (googleScheme) {
      infoPlist.CFBundleURLTypes = [{ CFBundleURLSchemes: [googleScheme] }, { CFBundleURLSchemes: [config.scheme] }];
      config.plugins = config.plugins.map((p) =>
        pluginName(p) === '@react-native-google-signin/google-signin'
          ? [pluginName(p), { ...(Array.isArray(p) ? p[1] : {}), iosUrlScheme: googleScheme }]
          : p
      );
    } else {
      // Firebase project without an iOS Google client for the Beta: the app
      // still builds; only «Continuar con Google» is unavailable on iPhone.
      console.warn(`[beta] ${BETA_IOS_FIREBASE} no trae REVERSED_CLIENT_ID: Google no funcionará en iPhone.`);
      infoPlist.CFBundleURLTypes = [{ CFBundleURLSchemes: [config.scheme] }];
      config.plugins = config.plugins.filter(
        (p) => pluginName(p) !== '@react-native-google-signin/google-signin'
      );
    }
    config.ios.infoPlist = infoPlist;
  }

  config.android = {
    ...config.android,
    package: BETA_ID,
    adaptiveIcon: {
      ...config.android.adaptiveIcon,
      foregroundImage: './assets/beta/adaptive-foreground.png',
    },
  };
  if (hasAndroid) {
    const json = JSON.parse(fs.readFileSync(path.join(__dirname, BETA_ANDROID_FIREBASE), 'utf8'));
    const packages = (json.client ?? []).map((c) => c.client_info?.android_client_info?.package_name);
    if (!packages.includes(BETA_ID)) {
      throw new Error(`${BETA_ANDROID_FIREBASE} no incluye la app ${BETA_ID} (trae: ${packages.join(', ')}).`);
    }
    config.android.googleServicesFile = BETA_ANDROID_FIREBASE;
  }
  return config;
}

module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PLATFORM === 'android' && Array.isArray(config.plugins)) {
    config.plugins = config.plugins.filter((p) => {
      const name = pluginName(p);
      return !(typeof name === 'string' && name.includes('dynamic-app-icon'));
    });
  }
  if (process.env.APP_VARIANT === 'beta') return applyBeta(config);
  return config;
};
