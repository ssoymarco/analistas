// Pestaña Equipos del partido de básquetbol (`paneStats` del prototipo): las
// estadísticas de cada equipo frente a frente, al terminar. Lo que el proveedor
// no da se esconde (tiros de campo, si faltan, con su nota); nunca ceros.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Blk, Note, Sides } from '../../../../ui/v2/Blk';
import type { BkTeamBox } from '../../../../services/basketball/types';
import type { BkPaneProps } from '../ctx';
import { boxOf, startersOf } from '../model';
import { LiveNote, NoBox } from '../pieces/Bits';
import { CmpRows, type CmpItem } from '../pieces/Rows';
import { asTeam } from './ResumenPane';

const pc = (m: number, a: number) => (a ? `${Math.round((m / a) * 100)}%` : '—');

export function EquiposPane(p: BkPaneProps) {
  const { t } = useTranslation();
  const { view, detail } = p;
  const a = detail?.awayBox ?? null;
  const b = detail?.homeBox ?? null;
  if (view.status !== 'final' || !a || !b) return view.status === 'final' ? <NoBox startTs={view.game.timestamp} /> : <LiveNote />;

  const shot = (key: string, label: string, m: (x: BkTeamBox) => number | null, att: (x: BkTeamBox) => number | null): CmpItem | null => {
    const am = m(a), aa = att(a), bm = m(b), ba = att(b);
    if (am == null || aa == null || bm == null || ba == null) return null;
    return { key, label, av: `${am}/${aa}`, bv: `${bm}/${ba}`, as: pc(am, aa), bs: pc(bm, ba), an: am / (aa || 1), bn: bm / (ba || 1) };
  };
  const num = (key: string, label: string, x: number | null | undefined, y: number | null | undefined, lowWins?: boolean): CmpItem | null =>
    x == null || y == null ? null : { key, label, av: String(x), bv: String(y), an: x, bn: y, lowWins };
  const bench = (side: 'home' | 'away') => boxOf(detail, side).reduce((s, x) => s + (x.starter ? 0 : x.pts), 0);
  const anySt = startersOf(detail, 'away').length > 0 && startersOf(detail, 'home').length > 0;

  const fg = shot('fg', t('bkm.fieldGoals'),
    x => (x.fg2m == null ? null : x.fg2m + x.tpm),
    x => (x.fg2a == null ? null : x.fg2a + x.tpa));
  const all = [
    fg,
    shot('tp', t('bkm.threesRow'), x => x.tpm, x => x.tpa),
    shot('ft', t('bkm.freeThrows'), x => x.ftm, x => x.fta),
    num('reb', t('bkm.rebounds'), a.reb, b.reb),
    num('ast', t('bkm.assists'), a.ast, b.ast),
    num('stl', t('bkm.steals'), a.stl, b.stl),
    num('blk', t('bkm.blocks'), a.blk, b.blk),
    num('tov', t('bkm.turnovers'), a.tov, b.tov, true),
    anySt ? num('bench', t('bkm.benchPoints'), bench('away'), bench('home')) : null,
  ];
  const rows = all.filter((r): r is CmpItem => !!r);
  return (
    <>
      <Blk>
        <Sides home={asTeam(view.L)} away={asTeam(view.R)} colors={{ home: p.colL, away: p.colR }} />
        <CmpRows rows={rows} colL={p.colL} colR={p.colR} />
      </Blk>
      {!fg && <Note strong={t('bkm.hiddenRowStrong')}>{t('bkm.hiddenRowBody')}</Note>}
    </>
  );
}
