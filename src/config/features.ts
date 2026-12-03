/**
 * Feature flags — compile-time switches for gating features that aren't ready
 * for a given release.
 */
import { NativeModules, Platform } from 'react-native';

/**
 * Master switch for the premium / subscription feature (the HazteTitular
 * paywall and every entry point that leads to it).
 *
 * ⚠️  Kept FALSE for the v1.0 launch. Apple (App Store Review Guideline 3.1.1 /
 * 2.3.1) and Google both require a *working* In-App Purchase before an app may
 * surface any paywall or "upgrade to premium" UI. Showing plans/prices with no
 * purchasable product is a guaranteed rejection.
 *
 * Flip to TRUE in v1.1 ONLY AFTER:
 *   1. App Store Connect: subscription products created + "Ready to Submit".
 *   2. Google Play Console: subscription products created + active.
 *   3. Client: StoreKit / Play Billing purchase flow wired into HazteTitularScreen.
 *
 * When false, the Perfil screen hides: the level/tier badge, the app-icon
 * premium row, the "Es hora del cambio" promo banner, and the odds-lock upsell
 * (odds become a free toggle). HazteTitular becomes unreachable from the UI.
 */
// Master intent for premium. The publish "dance" toggles THIS per runtime —
// set false for the 1.2.x public builds that lack the native purchases module.
export const PREMIUM_MASTER_ENABLED = true;

// Deliberate per-platform launch switch. Android's 1.3.0 binary DOES contain
// the native purchases module (built from the shared codebase), so the
// native-presence guard alone would turn premium ON in Android production the
// moment this bundle ships via OTA — before a single Play Billing purchase has
// ever been tested and with the Play payments profile still incomplete (KYC).
// Flip to true as a conscious launch decision (it's OTA-able anytime).
const PREMIUM_ANDROID_LAUNCHED = false;

// Effective flag used across the app. This JS bundle is shared via OTA across
// EVERY runtime — a platform check alone would surface a non-purchasable
// paywall on old binaries without the native purchases module (the exact
// store-rejection this flag exists to prevent), so we key off the NATIVE
// MODULE actually being present (same guard as SubscriptionContext's
// PURCHASES_AVAILABLE). On Android, the additional launch switch above must
// also be flipped — presence of the module isn't a launch decision.
export const PREMIUM_ENABLED =
  PREMIUM_MASTER_ENABLED &&
  !!(NativeModules as { RNPurchases?: unknown }).RNPurchases &&
  (Platform.OS === 'ios' || PREMIUM_ANDROID_LAUNCHED);

/**
 * Master switch for betting / gambling content: the Caliente.mx banner ads, the
 * betting odds ("momios") display, and the AI predictions (which include betting
 * markets like "Doble Oportunidad" 1X/X2/12).
 *
 * ⚠️  Kept FALSE for the v1.0 launch. Apple rejected v1.0 under Guideline 2.3.6
 * because betting-odds + prediction content "related to real money gambling"
 * forces a "Yes" Gambling age rating (17+). We also have no signed Caliente
 * agreement yet. So for v1.0 we ship a clean scores+news app with NO betting
 * content → stays 13+, no gambling declaration.
 *
 * Flip to TRUE in v1.1 ONCE the Caliente agreement is signed — and at that point
 * ALSO set Gambling = Yes in the App Store Connect age rating (→ 17+) and declare
 * it on Google Play. When false: no Caliente banners, no momios/odds, no AI
 * predictions. Free community predictions (PredictionsCarousel) stay — they're a
 * poll, not real-money gambling.
 */
export const BETTING_CONTENT_ENABLED = false;

/**
 * Master switch for the "Redeem a code" / "Canjea un código" promo-code feature
 * in Perfil (the gift row + the code-entry modal).
 *
 * ⚠️  Kept FALSE for the v1.0 launch. Apple rejected v1.0 (Build 28) under
 * Guideline 3.1.1 because the app "uses promo codes to unlock digital content",
 * which must go through In-App Purchase. Since premium is off (PREMIUM_ENABLED),
 * there is nothing legitimate to unlock anyway.
 *
 * Flip to TRUE only if/when the unlocked content is delivered via a compliant
 * mechanism (e.g. an Offer Code tied to an IAP subscription), NOT a free-form
 * promo code that grants digital content. When false: the gift row and the
 * redeem modal are hidden entirely.
 */
export const REDEEM_CODE_ENABLED = false;

/**
 * Master switch for Google AdMob banner ads.
 *
 * Independent of BETTING_CONTENT_ENABLED — AdMob serves general ads, not
 * gambling content. Uses non-personalized ads only (no ATT prompt needed).
 * Ad Unit IDs live in src/components/AdMobBanner.tsx.
 */
export const ADMOB_ENABLED = true;

/**
 * Anuncio fijo al pie de Partidos, del partido y de Noticias.
 *
 * Apagado en la versión 2 (dueño, 3-dic-2026): el anuncio quedaba pegado
 * encima de la barra de vidrio y detrás de ella solo se veía negro. Los
 * anuncios que van dentro de las listas siguen igual. Dónde van los anuncios
 * de la 2.0 se define al rediseñar cada pantalla.
 */
export const FIXED_BOTTOM_AD_ENABLED = false;

/**
 * Master switch for Modo Rival (the 😈 "rival bad-news" feature).
 *
 * Kept FALSE until the full feature is complete: Cloud Functions detectors
 * (loss / big loss / red card / missed penalty / eliminated), the per-event
 * settings toggles, and the discovery card. The client foundation (the button
 * in TeamDetailScreen, the rival FCM topics, and the rival state in
 * FavoritesContext) ships DORMANT in the binary so the remaining pieces can be
 * switched on later via an EAS Update (OTA) — no new App Store submission.
 *
 * Flip to TRUE (via OTA) once detectors are deployed + settings/discovery land.
 */
export const MODO_RIVAL_ENABLED = true;

/**
 * Master switch for AdMob App Open ads.
 *
 * Shows a full-screen ad when the user brings the app to the foreground
 * (background → active). Capped at 1 show per 4 hours. Uses non-personalized
 * ads only (no ATT prompt needed).
 *
 * ⚠️  Before flipping to TRUE: create two "App Open" ad units in AdMob
 *      (one iOS, one Android) and paste their IDs into AppOpenAdManager.tsx.
 *
 * Flip to TRUE via OTA (eas update --channel production) — no new build needed.
 */
export const APPOPEN_ENABLED = false;
