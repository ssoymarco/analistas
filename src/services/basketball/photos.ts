// Fotos de jugadores de la NBA. El proveedor no da ninguna, así que las más conocidas las
// entrega el dueño (9-dic-2026; no se toman de NBA.com) y van dentro de la app, una por id de
// jugador (`assets/nba/<id>.webp`, 300×300 con fondo transparente). Los demás siguen con iniciales.
// Para agregar una: guardar el archivo con el id del jugador y sumarlo aquí.
const PHOTOS: Record<string, number> = {
  '526': require('../../../assets/nba/526.webp'),
  '608': require('../../../assets/nba/608.webp'),
  '612': require('../../../assets/nba/612.webp'),
  '621': require('../../../assets/nba/621.webp'),
  '661': require('../../../assets/nba/661.webp'),
  '722': require('../../../assets/nba/722.webp'),
  '730': require('../../../assets/nba/730.webp'),
  '745': require('../../../assets/nba/745.webp'),
  '747': require('../../../assets/nba/747.webp'),
  '762': require('../../../assets/nba/762.webp'),
  '793': require('../../../assets/nba/793.webp'),
  '804': require('../../../assets/nba/804.webp'),
  '807': require('../../../assets/nba/807.webp'),
  '820': require('../../../assets/nba/820.webp'),
  '856': require('../../../assets/nba/856.webp'),
  '878': require('../../../assets/nba/878.webp'),
  '910': require('../../../assets/nba/910.webp'),
  '932': require('../../../assets/nba/932.webp'),
  '939': require('../../../assets/nba/939.webp'),
  '985': require('../../../assets/nba/985.webp'),
};

/** La foto de un jugador de básquetbol, si la tenemos (para `CaraJugador source`). */
export function bkPlayerPhoto(playerId: string | number | null | undefined): number | undefined {
  return playerId == null ? undefined : PHOTOS[String(playerId)];
}
