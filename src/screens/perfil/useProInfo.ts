// Fecha de renovación y enlace para administrar la suscripción de un Titular.
// SubscriptionContext no los expone: se leen aparte, solo para mostrarlos, del
// mismo módulo de compras (RevenueCat) que el contexto ya configuró. Sin el
// módulo nativo, o si la tienda no responde, no hay fecha y el enlace es la
// página de suscripciones de la tienda.
import { useEffect, useState } from 'react';
import { NativeModules, Platform } from 'react-native';

const PURCHASES_AVAILABLE = !!(NativeModules as { RNPurchases?: unknown }).RNPurchases;

export const STORE_SUBSCRIPTIONS_URL =
  Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions';

export interface ProInfo {
  /** Próximo cobro; null si no se renueva o no se sabe. */
  renewsAt: Date | null;
  manageUrl: string;
}

export function useProInfo(isPro: boolean): ProInfo {
  const [info, setInfo] = useState<ProInfo>({ renewsAt: null, manageUrl: STORE_SUBSCRIPTIONS_URL });
  useEffect(() => {
    if (!isPro || !PURCHASES_AVAILABLE) return;
    let alive = true;
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require('react-native-purchases');
        const Purchases = mod.default ?? mod;
        const ci = await Purchases.getCustomerInfo();
        const active = Object.values(ci?.entitlements?.active ?? {}) as { willRenew?: boolean; expirationDate?: string | null }[];
        const ent = active[0];
        const renewsAt = ent?.willRenew && ent.expirationDate ? new Date(ent.expirationDate) : null;
        if (alive) setInfo({ renewsAt, manageUrl: ci?.managementURL || STORE_SUBSCRIPTIONS_URL });
      } catch {
        /* sin datos de la tienda: sin fecha */
      }
    })();
    return () => {
      alive = false;
    };
  }, [isPro]);
  return info;
}
