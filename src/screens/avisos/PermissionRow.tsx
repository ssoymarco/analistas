// Aviso de que el teléfono tiene apagadas las notificaciones de la app (no está
// en el prototipo: sin ese permiso ningún interruptor sirve). Va con el renglón
// del prototipo (`.mrw.nrow`) y abre los Ajustes del teléfono.
import React from 'react';
import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { NavRow, Sec } from './parts';
import { useSystemPermission } from './data';

export function PermissionRow() {
  const { t } = useTranslation();
  const status = useSystemPermission();
  if (status !== 'denied') return null;
  return (
    <Sec>
      <NavRow icon="🔕" label={t('ax.permOff')} desc={t('ax.permOffDesc')} onPress={() => { Linking.openSettings().catch(() => {}); }} last />
    </Sec>
  );
}
