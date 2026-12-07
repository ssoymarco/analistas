// ── Analistas — Live Activity de partido (Widget Extension) ──────────────────
//
// Pantalla de bloqueo + Dynamic Island de fútbol, NBA, NFL, béisbol y Motor (F1).
// Copia de la maqueta aprobada por el dueño el 5-dic-2026: `la.js` (`card()` e
// `island()`) y `la.css` del prototipo (docs/prototipos/f1/). Las medidas de
// aquí son las de la.css (px de la maqueta = pt): tarjeta ≤ 160 pt, isla
// expandida ≤ 160 pt.
//
// ⚠️ CONTRATO ESPEJADO: `MatchActivityAttributes` debe coincidir NOMBRE y KEYS
// exactas con:
//   • modules/expo-live-activity/ios/LiveActivityModule.swift (el puente)
//   • src/data/liveActivityContract.ts  +  functions/src/live-activity-contract.ts
// ActivityKit empareja la Activity entre app y extensión por el NOMBRE del tipo
// y decodifica el `content-state` de los push con estas keys JSON literales.
// Un rename aquí rompe la Activity en silencio. Todo lo nuevo (v3) es opcional:
// un `content-state` de fútbol v2 (sin `sport`) se sigue dibujando.
//
// Lados: `home` es el equipo de la IZQUIERDA y `away` el de la DERECHA. En
// fútbol, local y visitante; en NBA, NFL y béisbol, al revés (lo arma quien envía).
//
// Reloj: solo fútbol lleva reloj, y corre LOCAL con Text(timerInterval:)
// anclado a periodStartedAt (misma semántica que Match.liveClock en la app).
// NBA y NFL muestran solo el cuarto (decisión del dueño, 5-dic-2026).

import ActivityKit
import SwiftUI
import UIKit
import WidgetKit

// ── Contrato ──────────────────────────────────────────────────────────────────

struct MatchActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var homeScore: Int
    var awayScore: Int
    /// Fútbol: 'pre' | '1H' | 'HT' | '2H' | 'ET' | 'PEN' | 'SUSP' | 'FT'.
    /// NBA, NFL, béisbol y F1 (v3): 'pre' | 'LIVE' | 'BRK' | 'SUSP' | 'FT'.
    var phase: String
    /// Unix seconds del arranque del período actual (ausente si la fase no corre).
    var periodStartedAt: Double?
    /// 0 (1T) | 45 (2T) | 90 (TE1) | 105 (TE2)
    var periodMinuteOffset: Int?
    /// Fallback sin ancla: último minuto conocido del servidor (estático).
    var minute: Int?
    /// Unix seconds del inicio — cuenta regresiva en phase 'pre'.
    var kickoffAt: Double?
    /// Tanda de penales — «Penales · 4-2» (en vivo) / «Final · 4-2 pen».
    var penHome: Int?
    var penAway: Int?
    /// Fútbol, vuelta de una eliminatoria: el marcador global (la ida más este partido).
    var aggHome: Int?
    var aggAway: Int?
    /// Lo último que pasó (una línea), ya redactado. Antes de empezar: el estadio.
    var lastEventText: String?
    // ── v2 (fútbol) ──
    var homeRed: Int?
    var awayRed: Int?
    /// Lo de cada lado, hasta dos renglones separados por \n.
    var homeEvents: String?
    var awayEvents: String?
    var possHome: Int?
    var sotHome: Int?
    var sotAway: Int?
    var cornersHome: Int?
    var cornersAway: Int?
    var yellowHome: Int?
    var yellowAway: Int?
    // ── v3 (todos los deportes) ──
    /// Estado ya redactado («3.er cuarto», «Medio tiempo», «Vuelta 34/58»).
    var status: String?
    /// Versión corta para la isla expandida.
    var statusShort: String?
    /// Lado que acaba de anotar (0 izquierda, 1 derecha); en F1, lugar del podio.
    var hot: Int?
    /// Franja de datos (NBA y NFL; en fútbol, opcional — si no, sale de los campos v2).
    var stats: [Stat]?
    /// «Hacia dónde se inclina»: % izquierda, empate (0 si no hay), derecha.
    var lean: [Double]?
    /// F1.
    var lap: Int?
    var laps: Int?
    var podium: [PodiumRow]?
    var mine: Mine?
    /// Béisbol: carreras por entrada [izquierda (visitante), derecha]; `null` = «×»
    /// (entrada que ese lado no batea); las que aún no llegan, no vienen.
    var inn: [[Int?]]?
    /// Béisbol: hits y errores [izquierda, derecha].
    var hits: [Int]?
    var errors: [Int]?
    /// Béisbol en vivo: el lado que batea (0 / 1); su última entrada va en verde.
    var batting: Int?
  }

  struct TeamInfo: Codable, Hashable {
    var name: String
    var shortName: String
    var colorHex: String
    var flagEmoji: String?
    /// v3 · «5.º» / «14-6».
    var sub: String?
    /// v3 · Escudo por equipo en el grupo de apps (`<crest>.png`).
    var crest: String?
  }

  /// Un dato de la franja. Los valores llegan como texto; si llegan como número
  /// también se aceptan (un tipo equivocado tiraría la tarjeta completa).
  struct Stat: Codable, Hashable {
    var k: String
    var a: String
    var b: String
    var bar: Double?

    enum CodingKeys: String, CodingKey {
      case k, a, b, bar
    }

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: Stat.CodingKeys.self)
      k = (try? c.decode(String.self, forKey: .k)) ?? ""
      a = Stat.flexible(c, .a)
      b = Stat.flexible(c, .b)
      bar = try? c.decodeIfPresent(Double.self, forKey: .bar)
    }

    private static func flexible(_ c: KeyedDecodingContainer<Stat.CodingKeys>, _ key: Stat.CodingKeys) -> String {
      if let s = try? c.decode(String.self, forKey: key) { return s }
      if let i = try? c.decode(Int.self, forKey: key) { return String(i) }
      if let d = try? c.decode(Double.self, forKey: key) { return String(d) }
      return ""
    }
  }

  struct PodiumRow: Codable, Hashable {
    var code: String
    var gap: String?
    var colorHex: String?
  }

  struct Mine: Codable, Hashable {
    var code: String
    var name: String?
    var colorHex: String?
    var pos: Int
    var gap: String?
    var gained: Int?
  }

  /// Textos fijos ya traducidos. Todos opcionales aquí: si falta uno, el widget
  /// usa el español (una key ausente no debe tirar la tarjeta).
  struct Labels: Codable, Hashable {
    var startsIn: String?
    var startsInShort: String?
    var today: String?
    var draw: String?
    var lean: String?
    var lap: String?
    var laps: String?
    var lightsIn: String?
    /// Béisbol: encabezados de la pizarra («C», «H», «E»).
    var runs: String?
    var hitsShort: String?
    var errorsShort: String?
  }

  var matchId: String
  var home: TeamInfo
  var away: TeamInfo
  var leagueName: String
  /// v3 · 'fb' | 'bk' | 'nfl' | 'f1' | 'bb'. Ausente = fútbol.
  var sport: String?
  var labels: Labels?
}

typealias LAState = MatchActivityAttributes.ContentState
typealias LAAttrs = MatchActivityAttributes
typealias LATeam = MatchActivityAttributes.TeamInfo

// ── Colores (la.css) ──────────────────────────────────────────────────────────

private struct RGB {
  var r: Double
  var g: Double
  var b: Double

  init(_ r: Double, _ g: Double, _ b: Double) { self.r = r; self.g = g; self.b = b }

  init(hex: String?) {
    let cleaned = (hex ?? "").trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
    var value: UInt64 = 0
    if cleaned.count == 6, Scanner(string: cleaned).scanHexInt64(&value) {
      self.init(Double((value >> 16) & 0xff) / 255, Double((value >> 8) & 0xff) / 255, Double(value & 0xff) / 255)
    } else {
      self.init(0.5, 0.5, 0.5)
    }
  }

  /// color-mix(in srgb, este p, otro)
  func mix(_ other: RGB, _ p: Double) -> RGB {
    RGB(r * p + other.r * (1 - p), g * p + other.g * (1 - p), b * p + other.b * (1 - p))
  }

  var color: Color { Color(red: r, green: g, blue: b) }

  static let white = RGB(1, 1, 1)
  static let black = RGB(0, 0, 0)

  /// color-mix(in srgb, este p, otro con alfa a): mezcla premultiplicada, como el navegador.
  func mix(_ other: RGB, _ p: Double, alpha a: Double) -> Color {
    let alpha = p + (1 - p) * a
    let k = (1 - p) * a
    return Color(red: (r * p + other.r * k) / alpha, green: (g * p + other.g * k) / alpha,
                 blue: (b * p + other.b * k) / alpha).opacity(alpha)
  }
}

extension Color {
  /// "#RRGGBB" → Color. Fallback gris si el hex viene malformado.
  init(hex: String) { self = RGB(hex: hex).color }
}

private enum LA {
  /// --brand #00E096
  static let brand = Color(red: 0, green: 224 / 255, blue: 150 / 255)
  /// #00b377 (inicio de la barra de vueltas)
  static let brandDeep = Color(red: 0, green: 179 / 255, blue: 119 / 255)
  /// --red #ff453a
  static let red = Color(red: 1, green: 69 / 255, blue: 58 / 255)
  /// .las.la-live → #ff8278
  static let redText = Color(red: 1, green: 130 / 255, blue: 120 / 255)
  /// Fondo de la tarjeta: rgba(14,14,16,.82)
  static let card = Color(red: 14 / 255, green: 14 / 255, blue: 16 / 255)
  /// color-mix(in srgb, var(--brand) 62%, #000)
  static let brandDim = Color(red: 0, green: 224 / 255 * 0.62, blue: 150 / 255 * 0.62)
}

// ── Letras: Geist y, para las cifras, Barlow Condensed («V2 Cifras A») ────────
// En la maqueta las cifras van con Barlow Condensed (size-adjust 112 %) y todo
// lo demás con Geist; la fuente de cifras solo cubre 0-9 % + - . : – −, así
// que un texto mixto («P8», «67'») junta las dos letras.

/// Tamaños fijos (`fixedSize`): con letra grande del sistema la tarjeta pasaría
/// de los 160 pt y iOS la cortaría.
private enum Font2 {
  static func geist(_ size: CGFloat, bold: Bool = true) -> Font {
    .custom(bold ? "Geist-Bold" : "Geist-SemiBold", fixedSize: size)
  }

  static func digits(_ size: CGFloat, bold: Bool = false) -> Font {
    .custom(bold ? "BarlowCondensed-Bold" : "BarlowCondensed-SemiBold", fixedSize: size * 1.12)
  }
}

private let digitSet = Set("0123456789%+-.:–−")

/// Texto con las cifras en Barlow y lo demás en Geist (la regla `--num` de la.css).
private func num(_ s: String, _ size: CGFloat, bold: Bool = false) -> Text {
  var out = Text("")
  var run = ""
  var runIsDigit: Bool? = nil
  func flush() {
    guard !run.isEmpty, let d = runIsDigit else { return }
    out = out + Text(run).font(d ? Font2.digits(size, bold: bold) : Font2.geist(size, bold: bold))
    run = ""
  }
  for ch in s {
    let d = digitSet.contains(ch)
    if runIsDigit != d { flush(); runIsDigit = d }
    run.append(ch)
  }
  flush()
  return out
}

// ── Lectura del contrato ──────────────────────────────────────────────────────

private extension LAAttrs {
  var sportKey: String {
    let s = sport ?? "fb"
    return s.isEmpty ? "fb" : s
  }
  var isF1: Bool { sportKey == "f1" }
  var isFootball: Bool { sportKey == "fb" }
}

private extension LAState {
  var isPre: Bool { phase == "pre" }
  var isFinal: Bool { phase == "FT" }
  /// Fases de fútbol con reloj corriendo.
  var ticks: Bool { phase == "1H" || phase == "2H" || phase == "ET" }
}

/// En vivo (punto rojo): fútbol con reloj o en penales; los demás en 'LIVE'.
private func isLive(_ attrs: LAAttrs, _ state: LAState) -> Bool {
  if attrs.isFootball { return state.ticks || state.phase == "PEN" }
  return state.phase == "LIVE"
}

/// Bandera roja (F1 detenida): la pastilla va en rojo como la de en vivo.
private func isFlag(_ attrs: LAAttrs, _ state: LAState) -> Bool {
  attrs.isF1 && (state.phase == "BRK" || state.phase == "SUSP")
}

/// Estado sin reloj, ya redactado. Fútbol arma el suyo si no viene `status`.
private func statusText(_ attrs: LAAttrs, _ state: LAState, short: Bool) -> String {
  if short, let s = state.statusShort, !s.isEmpty { return s }
  if let s = state.status, !s.isEmpty { return s }
  var base: String
  switch state.phase {
  case "HT", "BRK": base = "Medio tiempo"
  case "PEN": base = "Penales"
  case "SUSP": base = "Suspendido"
  case "FT": base = "Final"
  case "1H": base = "1T"
  case "2H": base = "2T"
  case "ET": base = "TE"
  case "LIVE": base = "En vivo"
  default: base = ""
  }
  if let ph = state.penHome, let pa = state.penAway, state.phase == "PEN" || state.phase == "FT" {
    base += state.phase == "FT" ? " · \(ph)-\(pa) pen" : " · \(ph)-\(pa)"
  }
  return base
}

/// «Global 2–1»: solo fútbol, en la vuelta de una eliminatoria a dos partidos (dueño, 6-dic-2026).
private func aggregateText(_ attrs: LAAttrs, _ state: LAState) -> String? {
  guard attrs.isFootball, let h = state.aggHome, let a = state.aggAway else { return nil }
  return "Global \(h)–\(a)"
}

/// Hora de inicio «20:00» (24 h, como la app) y si es hoy.
/// Hora de inicio en dos partes. Reloj de 24 horas: «19:00». De 12 horas: «7:00» y aparte «p.m.».
/// Con «HH:mm» a secas el sistema la reescribía a 12 horas en los teléfonos que lo usan y salía
/// «5:00 p. m.» en letra grande, que no cabe («5:00 p....», iPhone del dueño, 6-dic-2026).
private func kickoffParts(_ ts: Double) -> (clock: String, ampm: String?) {
  let date = Date(timeIntervalSince1970: ts)
  let template = DateFormatter.dateFormat(fromTemplate: "j", options: 0, locale: Locale.current) ?? ""
  let twelve = template.contains("a")
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_US_POSIX")
  f.dateFormat = twelve ? "h:mm" : "HH:mm"
  let clock = f.string(from: date)
  guard twelve else { return (clock, nil) }
  let names = DateFormatter()
  names.locale = Locale.current
  let pm = Calendar.current.component(.hour, from: date) >= 12
  return (clock, (pm ? names.pmSymbol : names.amSymbol) ?? (pm ? "PM" : "AM"))
}

/// La hora completa en una línea de texto: «19:00» o «7:00 p.m.».
private func kickoffClock(_ ts: Double) -> String {
  let k = kickoffParts(ts)
  return k.ampm.map { "\(k.clock) \($0)" } ?? k.clock
}

private func kickoffDay(_ attrs: LAAttrs, _ ts: Double) -> String {
  let date = Date(timeIntervalSince1970: ts)
  if Calendar.current.isDateInToday(date) { return attrs.labels?.today ?? "Hoy" }
  let f = DateFormatter()
  f.locale = Locale.current
  f.setLocalizedDateFormatFromTemplate("EEE d")
  return f.string(from: date)
}

/// Nombre corto si cabe en los dos equipos; si no, las siglas en ambos (`ab` de card()).
private func useCodes(_ attrs: LAAttrs) -> Bool {
  let longest = max(attrs.home.name.count, attrs.away.name.count)
  return longest > (attrs.sportKey == "bk" ? 7 : 10)
}

/// En NBA (o con tres cifras) el marcador se achica: `.la-bk .lasc, .lasc.la-3`.
private func smallScore(_ attrs: LAAttrs, _ state: LAState) -> Bool {
  attrs.sportKey == "bk" || max(state.homeScore, state.awayScore) > 99
}

/// Colores de las esquinas: los dos equipos; en F1, el líder y tu piloto.
private func glowHexes(_ attrs: LAAttrs, _ state: LAState) -> (String, String) {
  if attrs.isF1 {
    let leader = state.podium?.first?.colorHex ?? state.mine?.colorHex ?? "#00E096"
    return (leader, state.mine?.colorHex ?? leader)
  }
  return (attrs.home.colorHex, attrs.away.colorHex)
}

/// Lo de cada lado, en renglones.
private func sideLines(_ raw: String?, max n: Int) -> [String] {
  let lines = (raw ?? "").split(separator: "\n").map { String($0) }.filter { !$0.isEmpty }
  if lines.count <= n { return lines }
  // Si no caben, se juntan en el último renglón permitido.
  return Array(lines.prefix(n - 1)) + [lines.dropFirst(n - 1).joined(separator: "  ")]
}

/// Franja de datos: `stats` si vienen; en fútbol, de los campos v2.
private func stripItems(_ attrs: LAAttrs, _ state: LAState) -> [LAAttrs.Stat] {
  if let s = state.stats, !s.isEmpty { return Array(s.prefix(4)) }
  guard attrs.isFootball, let poss = state.possHome else { return [] }
  let p = min(max(poss, 0), 100)
  func pair(_ k: String, _ a: Int?, _ b: Int?) -> LAAttrs.Stat {
    LAAttrs.Stat(k: k, a: String(a ?? 0), b: String(b ?? 0), bar: nil)
  }
  return [
    LAAttrs.Stat(k: "Posesión", a: "\(p)%", b: "\(100 - p)%", bar: Double(p)),
    pair("A puerta", state.sotHome, state.sotAway),
    pair("Córners", state.cornersHome, state.cornersAway),
    pair("Amarillas", state.yellowHome, state.yellowAway),
  ]
}

extension LAAttrs.Stat {
  init(k: String, a: String, b: String, bar: Double?) {
    self.k = k
    self.a = a
    self.b = b
    self.bar = bar
  }
}

// ── Escudos desde el App Group ────────────────────────────────────────────────
// La app los guarda en group.app.analistas/crests/: por partido
// (crest_{matchId}_{home|away}.png, antes de iniciar la tarjeta) y por equipo
// ({crest}.png, los de lo que sigues: así los tienen también las automáticas
// que arranca el servidor). WidgetKit no puede bajar nada de la red.

private let APP_GROUP_ID = "group.app.analistas"

private func crestsDir() -> URL? {
  FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: APP_GROUP_ID)?
    .appendingPathComponent("crests", isDirectory: true)
}

/// Solo letras, cifras, «-» y «_» (el nombre llega del servidor).
private func safeKey(_ key: String) -> String? {
  let ok = key.unicodeScalars.allSatisfy { CharacterSet.alphanumerics.contains($0) || $0 == "-" || $0 == "_" }
  return ok && !key.isEmpty ? key : nil
}

func crestImage(_ attrs: LAAttrs, side: String) -> UIImage? {
  guard let dir = crestsDir() else { return nil }
  if let img = UIImage(contentsOfFile: dir.appendingPathComponent("crest_\(attrs.matchId)_\(side).png").path) {
    return img
  }
  let team = side == "home" ? attrs.home : attrs.away
  if let key = team.crest.flatMap(safeKey) {
    return UIImage(contentsOfFile: dir.appendingPathComponent("\(key).png").path)
  }
  return nil
}

/// Escudo PRE-MINIATURIZADO para la isla compacta y mínima. El sistema RECHAZA
/// bitmaps "grandes" en esas presentaciones y los pinta como cuadro gris
/// (confirmado en device, 4-5 jul 2026). Redibujar a los puntos exactos de la
/// ranura produce una imagen pequeña que la isla sí acepta.
func miniCrestImage(_ attrs: LAAttrs, side: String, pt: CGFloat) -> UIImage? {
  guard let full = crestImage(attrs, side: side) else { return nil }
  let canvas = CGSize(width: pt, height: pt)
  let scale = min(canvas.width / max(full.size.width, 1), canvas.height / max(full.size.height, 1))
  let drawSize = CGSize(width: full.size.width * scale, height: full.size.height * scale)
  let origin = CGPoint(x: (canvas.width - drawSize.width) / 2, y: (canvas.height - drawSize.height) / 2)
  return UIGraphicsImageRenderer(size: canvas).image { _ in
    full.draw(in: CGRect(origin: origin, size: drawSize))
  }
}

/// Escudo (`.lag`): imagen → bandera → círculo con las siglas y el color.
struct Crest: View {
  let attrs: LAAttrs
  let side: String
  let size: CGFloat
  var mini: Bool = false
  var shadow: Bool = true

  private var team: LATeam { side == "home" ? attrs.home : attrs.away }

  var body: some View {
    Group {
      if let img = mini ? miniCrestImage(attrs, side: side, pt: size) : crestImage(attrs, side: side) {
        if mini {
          Image(uiImage: img).frame(width: size, height: size)
        } else {
          Image(uiImage: img).resizable().scaledToFit().frame(width: size, height: size)
        }
      } else if let flag = team.flagEmoji, !flag.isEmpty {
        Text(flag).font(.system(size: size * 0.82)).frame(width: size, height: size)
      } else {
        ZStack {
          Circle().fill(Color(hex: team.colorHex))
          Text(team.shortName.prefix(3).uppercased())
            .font(Font2.geist(size * 0.3))
            .foregroundStyle(.white)
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .padding(.horizontal, 2)
        }
        .frame(width: size, height: size)
      }
    }
    // filter: drop-shadow(0 2px 6px rgba(0,0,0,.45)) — solo en la tarjeta.
    .shadow(color: .black.opacity(shadow ? 0.45 : 0), radius: 3, x: 0, y: 2)
  }
}

/// Tarjeta roja pegada al escudo (`.lag u`): 9 × 12, girada 8°.
struct RedCard: View {
  var body: some View {
    RoundedRectangle(cornerRadius: 2)
      .fill(LA.red)
      .frame(width: 9, height: 12)
      .overlay(RoundedRectangle(cornerRadius: 2).stroke(LA.card.opacity(0.9), lineWidth: 1.5))
      .rotationEffect(.degrees(8))
  }
}

// ── Piezas (las clases de la.css entre comillas) ──────────────────────────────

/// Fondo «.lac::before»: el color de cada lado en su esquina de arriba.
/// radial-gradient(70% 115% at esquina, color-mix(color 78%, #fff) al 44 % → transparente al 62 %).
struct CornerGlow: View {
  let leftHex: String
  let rightHex: String
  var strength: (Double, Double) = (0.44, 0.40)

  var body: some View {
    GeometryReader { g in
      let w = g.size.width
      let h = g.size.height
      ZStack {
        glow(RGB(hex: leftHex).mix(.white, 0.78).color.opacity(strength.0))
          .frame(width: 1.4 * w, height: 2.3 * h)
          .position(x: 0, y: 0)
        glow(RGB(hex: rightHex).mix(.white, 0.78).color.opacity(strength.1))
          .frame(width: 1.4 * w, height: 2.3 * h)
          .position(x: w, y: 0)
      }
    }
  }

  private func glow(_ c: Color) -> some View {
    // En el cuadro de 1.4w × 2.3h centrado en la esquina, la fracción 0.31 da
    // los radios de la.css: 0.62 × 70 % del ancho y 0.62 × 115 % del alto.
    EllipticalGradient(colors: [c, c.opacity(0)], center: .center, startRadiusFraction: 0, endRadiusFraction: 0.31)
  }
}

/// «.las»: la pastilla del estado. En vivo: fondo rojo tenue, punto rojo y letras #ff8278.
struct StatusPill: View {
  let attrs: LAAttrs
  let state: LAState
  /// En la isla, la versión corta (`pick(s)`): «En 12:34».
  var island: Bool = false

  var body: some View {
    let live = isLive(attrs, state)
    let red = live || isFlag(attrs, state)
    HStack(spacing: 5) {
      if live {
        Circle().fill(LA.red).frame(width: 6, height: 6)
      }
      content
    }
    .font(Font2.digits(11.5, bold: true))
    .tracking(0.575)
    .textCase(.uppercase)
    .foregroundStyle(red ? LA.redText : .white)
    .lineLimit(1)
    .frame(height: 18)
    .padding(.horizontal, 8)
    .background(Capsule().fill(red ? LA.red.opacity(0.26) : Color.white.opacity(0.14)))
    .fixedSize(horizontal: true, vertical: false)
  }

  @ViewBuilder private var content: some View {
    let now = Date().timeIntervalSince1970
    if state.isPre, let kickoff = state.kickoffAt, kickoff > now {
      // «Empieza en 12:34» / isla «En 12:34»; F1 «Luces en».
      let label = island
        ? (attrs.labels?.startsInShort ?? "En")
        : (attrs.isF1 ? (attrs.labels?.lightsIn ?? "Luces en") : (attrs.labels?.startsIn ?? "Empieza en"))
      HStack(spacing: 4) {
        num(label, 11.5, bold: true)
        CountdownText(to: kickoff, size: 11.5)
      }
    } else if attrs.isFootball, state.ticks, let startedAt = state.periodStartedAt {
      FootballClock(state: state, startedAt: startedAt, size: 11.5)
    } else if attrs.isFootball, state.ticks, let minute = state.minute {
      num("\(minute)'", 11.5, bold: true)
    } else {
      num(statusText(attrs, state, short: island), 11.5, bold: true)
    }
  }
}

/// Cuenta regresiva local (`Text(timerInterval:)` ocupa todo el ancho si no se
/// le pone uno: se mide por los segundos que faltan al dibujar).
struct CountdownText: View {
  let to: Double
  let size: CGFloat
  var bold: Bool = true

  var body: some View {
    let left = to - Date().timeIntervalSince1970
    Text(timerInterval: Date()...Date(timeIntervalSince1970: max(to, Date().timeIntervalSince1970 + 1)), countsDown: true)
      .font(Font2.digits(size, bold: bold))
      .monospacedDigit()
      .multilineTextAlignment(.leading)
      .frame(width: size * (left >= 3600 ? 3.7 : left >= 600 ? 2.75 : 2.3), alignment: .leading)
  }
}

/// Reloj del fútbol: minuto acumulado corriendo local, anclado al período
/// («57:12», sin reiniciar en el 2T). El rango termina en el tope nominal +25′:
/// si el cambio de fase no llegara, se congela ahí (el «196:58» de julio).
struct FootballClock: View {
  let state: LAState
  let startedAt: Double
  let size: CGFloat
  var bold: Bool = true

  var body: some View {
    let offsetMin = state.periodMinuteOffset ?? 0
    let anchor = startedAt - Double(offsetMin) * 60
    let cap = offsetMin >= 90 ? 120 : offsetMin >= 45 ? 90 : 45
    let freezeAt = anchor + Double(cap + 25) * 60
    let elapsedMin = (Date().timeIntervalSince1970 - anchor) / 60
    Text(timerInterval: Date(timeIntervalSince1970: anchor)...Date(timeIntervalSince1970: freezeAt),
         countsDown: false, showsHours: false)
      .font(Font2.digits(size, bold: bold))
      .monospacedDigit()
      .multilineTextAlignment(.leading)
      .frame(width: size * (elapsedMin >= 90 ? 3.3 : 2.75), alignment: .leading)
  }
}

/// «.lah»: liga y estado.
struct Header: View {
  let attrs: LAAttrs
  let state: LAState

  var body: some View {
    HStack(spacing: 6) {
      Text(attrs.leagueName)
        .font(Font2.geist(10))
        .tracking(0.7)
        .textCase(.uppercase)
        .foregroundStyle(.white.opacity(0.72))
        .lineLimit(1)
        .truncationMode(.tail)
        .frame(maxWidth: .infinity, alignment: .leading)
      StatusPill(attrs: attrs, state: state)
    }
    .frame(height: 18)
  }
}

/// «.lat»: escudo de 36 con nombre y lugar o récord. El de la derecha va al revés.
struct TeamSide: View {
  let attrs: LAAttrs
  let state: LAState
  let right: Bool

  var body: some View {
    let team = right ? attrs.away : attrs.home
    let bk = attrs.sportKey == "bk"
    let red = attrs.isFootball && ((right ? state.awayRed : state.homeRed) ?? 0) > 0
    let crest = ZStack(alignment: right ? .topLeading : .topTrailing) {
      Crest(attrs: attrs, side: right ? "away" : "home", size: 36)
      if red { RedCard().offset(x: right ? -3 : 3, y: -2) }
    }
    let names = VStack(alignment: right ? .trailing : .leading, spacing: 0) {
      Text(useCodes(attrs) ? team.shortName : team.name)
        .font(Font2.geist(bk ? 14.5 : 15))
        .tracking(-0.15)
        .lineLimit(1)
        .frame(height: 18)
      if let sub = team.sub, !sub.isEmpty {
        num(sub, 10.5)
          .foregroundStyle(.white.opacity(0.62))
          .lineLimit(1)
          .frame(height: 13)
      }
    }
    .foregroundStyle(.white)
    HStack(spacing: bk ? 7 : 8) {
      if right {
        names
        crest
      } else {
        crest
        names
      }
    }
    .frame(maxWidth: .infinity, alignment: right ? .trailing : .leading)
  }
}

/// Un número del marcador (`.lasc b`): se enciende con el color de quien anota;
/// al final, el que perdió va apagado.
struct ScoreNumber: View {
  let attrs: LAAttrs
  let state: LAState
  let right: Bool
  let size: CGFloat
  let pad: CGFloat
  var radius: CGFloat = 9

  var body: some View {
    let mineScore = right ? state.awayScore : state.homeScore
    let other = right ? state.homeScore : state.awayScore
    let hot = state.hot == (right ? 1 : 0)
    let lost = state.isFinal && mineScore < other
    let hex = right ? attrs.away.colorHex : attrs.home.colorHex
    num("\(mineScore)", size)
      .monospacedDigit()
      .lineLimit(1)
      .fixedSize(horizontal: true, vertical: false)
      .foregroundStyle(lost && !hot ? Color.white.opacity(0.5) : .white)
      .padding(.horizontal, pad)
      .background(
        RoundedRectangle(cornerRadius: radius)
          .fill(hot ? RGB(hex: hex).mix(.black, 0.76).color : .clear)
      )
  }
}

/// «.lasc»: el marcador grande, o la hora antes de empezar.
struct ScoreCenter: View {
  let attrs: LAAttrs
  let state: LAState

  var body: some View {
    if state.isPre {
      VStack(spacing: 0) {
        if let ts = state.kickoffAt {
          let k = kickoffParts(ts)
          HStack(alignment: .firstTextBaseline, spacing: 3) {
            num(k.clock, 30)
            if let ap = k.ampm {
              Text(ap).font(Font2.geist(10)).foregroundStyle(.white.opacity(0.6))
            }
          }
          .frame(height: 30)
          Text(kickoffDay(attrs, ts))
            .font(Font2.geist(9.5))
            .tracking(0.76)
            .textCase(.uppercase)
            .foregroundStyle(.white.opacity(0.6))
            .frame(height: 11)
        } else {
          num("VS", 30).foregroundStyle(.white.opacity(0.6))
        }
      }
      .foregroundStyle(.white)
      // Ancho propio, como el marcador. Con reloj de 12 horas la hora va grande y «p.m.» chico a
      // su lado (ver kickoffParts): entera en letra grande no cabía ni dejaba sitio a los nombres.
      .lineLimit(1)
      .fixedSize(horizontal: true, vertical: false)
      .layoutPriority(1)
    } else {
      let small = smallScore(attrs, state)
      // Con global, el marcador baja a 30 y el global va debajo, en el mismo sitio y con la misma
      // letra que «HOY» antes de empezar: la fila sigue midiendo 42 y la tarjeta no crece.
      let agg = aggregateText(attrs, state)
      let size: CGFloat = agg != nil ? 30 : (small ? 35 : 40)
      VStack(spacing: 0) {
        HStack(spacing: small || agg != nil ? 3 : 5) {
          ScoreNumber(attrs: attrs, state: state, right: false, size: size, pad: small || agg != nil ? 2 : 4)
          num("–", agg != nil ? 18 : 22).foregroundStyle(.white.opacity(0.4)).offset(y: -2)
          ScoreNumber(attrs: attrs, state: state, right: true, size: size, pad: small || agg != nil ? 2 : 4)
        }
        .frame(height: agg != nil ? 30 : 42)
        if let agg = agg {
          Text(agg)
            .font(Font2.geist(9.5))
            .tracking(0.76)
            .textCase(.uppercase)
            .foregroundStyle(.white.opacity(0.6))
            .lineLimit(1)
            .frame(height: 11)
        }
      }
      // Ancho propio: sin esto el sistema reparte la fila en tercios y, con tres cifras de
      // cada lado (117–103, ~120 pt), recortaba el número de la izquierda a «…» (iPhone del
      // dueño, 5-dic-2026). Los nombres ceden el espacio.
      .fixedSize(horizontal: true, vertical: false)
      .layoutPriority(1)
      .frame(height: 42)
    }
  }
}

/// «.lasd»: lo de cada lado.
struct Sides: View {
  let state: LAState
  let lines: Int

  var body: some View {
    let l = sideLines(state.homeEvents, max: lines)
    let r = sideLines(state.awayEvents, max: lines)
    if !l.isEmpty || !r.isEmpty {
      HStack(alignment: .top, spacing: 10) {
        VStack(alignment: .leading, spacing: 0) {
          ForEach(Array(l.enumerated()), id: \.offset) { _, s in
            num(s, 10.5, bold: false).lineLimit(1).frame(height: 13)
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        VStack(alignment: .trailing, spacing: 0) {
          ForEach(Array(r.enumerated()), id: \.offset) { _, s in
            num(s, 10.5, bold: false).lineLimit(1).frame(height: 13)
          }
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
      }
      .foregroundStyle(.white.opacity(0.84))
      .padding(.top, 4)
    }
  }
}

/// «.laev»: lo último. Si acaba de anotar alguien, se tiñe con su color.
struct EventLine: View {
  let text: String
  let hotHex: String?
  var leading: Bool = false
  var dim: Bool = false
  var top: CGFloat = 3

  var body: some View {
    let hot = hotHex != nil
    let c = RGB(hex: hotHex)
    num(text, 11.5, bold: hot)
      .foregroundStyle(.white.opacity(dim ? 0.7 : 0.9))
      .lineLimit(1)
      .frame(height: 16)
      .padding(.horizontal, hot ? 10 : (leading ? 2 : 0))
      .background(
        RoundedRectangle(cornerRadius: 8)
          .fill(hot ? c.mix(RGB(18 / 255, 18 / 255, 20 / 255), 0.4, alpha: 0.9) : .clear)
      )
      .overlay(
        RoundedRectangle(cornerRadius: 8)
          .strokeBorder(hot ? c.color.opacity(0.62) : .clear, lineWidth: 1)
      )
      .frame(maxWidth: .infinity, alignment: leading ? .leading : .center)
      .padding(.top, top)
  }
}

/// «.lax»: la franja del dato de cada deporte.
struct Strip: View {
  let items: [LAAttrs.Stat]
  let leftHex: String
  let rightHex: String

  var body: some View {
    HStack(spacing: 0) {
      ForEach(Array(items.enumerated()), id: \.offset) { i, it in
        if i > 0 {
          Rectangle().fill(Color.white.opacity(0.1)).frame(width: 1)
        }
        cell(it)
          .frame(maxWidth: .infinity)
          .layoutPriority(it.bar != nil ? 1 : 0)
      }
    }
    .padding(.vertical, 3)
    .padding(.horizontal, 2)
    .frame(height: 30)
    .background(RoundedRectangle(cornerRadius: 11).fill(Color.black.opacity(0.3)))
    .padding(.top, 5)
  }

  @ViewBuilder private func cell(_ it: LAAttrs.Stat) -> some View {
    VStack(spacing: 0) {
      Text(it.k)
        .font(Font2.geist(8.5))
        .tracking(0.6)
        .textCase(.uppercase)
        .foregroundStyle(.white.opacity(0.58))
        .lineLimit(1)
        .frame(height: 10)
      if let bar = it.bar {
        HStack(spacing: 5) {
          num(it.a, 14).monospacedDigit()
          PossessionBar(pct: bar, leftHex: leftHex, rightHex: rightHex)
          num(it.b, 14).monospacedDigit()
        }
        .frame(height: 14)
      } else {
        HStack(spacing: 2) {
          num(it.a, 14).monospacedDigit()
          num("–", 14).foregroundStyle(.white.opacity(0.4))
          num(it.b, 14).monospacedDigit()
        }
        .frame(height: 14)
      }
    }
    .foregroundStyle(.white)
    .padding(.horizontal, 6)
    // `.la-w` es 1.7 veces más ancha que las demás (≈ 122 de 352 pt).
    .frame(minWidth: it.bar != nil ? 122 : 0)
  }
}

/// «.laxb»: barra de 4 pt con el color de cada lado y un corte oscuro entre los dos.
struct PossessionBar: View {
  let pct: Double
  let leftHex: String
  let rightHex: String

  var body: some View {
    GeometryReader { g in
      let w = g.size.width * CGFloat(min(max(pct, 0), 100) / 100)
      ZStack(alignment: .leading) {
        Rectangle().fill(RGB(hex: rightHex).mix(.white, 0.78).color)
        Rectangle().fill(LA.card.opacity(0.9)).frame(width: min(w + 1.5, g.size.width))
        Rectangle().fill(RGB(hex: leftHex).mix(.white, 0.78).color).frame(width: w)
      }
    }
    .frame(height: 4)
    .clipShape(RoundedRectangle(cornerRadius: 2))
  }
}

/// «.lap»: hacia dónde se inclina, antes de empezar.
struct LeanBar: View {
  let attrs: LAAttrs
  let lean: [Double]
  var top: CGFloat = 9

  var body: some View {
    let l = lean.count > 0 ? lean[0] : 0
    let d = lean.count > 2 ? lean[1] : 0
    let r = lean.count > 2 ? lean[2] : (lean.count > 1 ? lean[1] : 0)
    let total = max(l + d + r, 1)
    VStack(spacing: 4) {
      GeometryReader { g in
        let gaps: CGFloat = d > 0 ? 4 : 2
        let w = max(g.size.width - gaps, 0)
        HStack(spacing: 2) {
          Rectangle().fill(RGB(hex: attrs.home.colorHex).mix(.white, 0.78).color)
            .frame(width: w * CGFloat(l / total))
          if d > 0 {
            Rectangle().fill(Color.white.opacity(0.3)).frame(width: w * CGFloat(d / total))
          }
          Rectangle().fill(RGB(hex: attrs.away.colorHex).mix(.white, 0.78).color)
            .frame(width: w * CGFloat(r / total))
        }
      }
      .frame(height: 6)
      .clipShape(RoundedRectangle(cornerRadius: 3))
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        (num("\(Int(l.rounded()))%", 14).foregroundColor(.white) + Text(" ") + Text(attrs.home.shortName))
        Spacer(minLength: 0)
        if d > 0 {
          (num("\(Int(d.rounded()))%", 14).foregroundColor(.white) + Text(" ") + Text(attrs.labels?.draw ?? "Empate"))
        } else {
          Text(attrs.labels?.lean ?? "Hacia dónde se inclina")
            .font(Font2.geist(9))
            .tracking(0.63)
            .textCase(.uppercase)
        }
        Spacer(minLength: 0)
        (Text(attrs.away.shortName) + Text(" ") + num("\(Int(r.rounded()))%", 14).foregroundColor(.white))
      }
      .font(Font2.geist(10.5, bold: false))
      .foregroundStyle(.white.opacity(0.72))
      .lineLimit(1)
      .frame(height: 16)
    }
    .padding(.top, top)
  }
}

// ── Motor (F1) ────────────────────────────────────────────────────────────────

/// «.lalp»: barra de avance de la carrera.
struct LapBar: View {
  let state: LAState
  var top: CGFloat = 7

  var body: some View {
    let total = max(state.laps ?? 0, 1)
    let frac = min(max(Double(state.lap ?? 0) / Double(total), 0), 1)
    GeometryReader { g in
      ZStack(alignment: .leading) {
        Capsule().fill(Color.white.opacity(0.14))
        Capsule()
          .fill(LinearGradient(colors: [LA.brandDeep, LA.brand], startPoint: .leading, endPoint: .trailing))
          .frame(width: g.size.width * CGFloat(frac))
      }
    }
    .frame(height: 4)
    .padding(.top, top)
  }
}

/// «.lapd»: el podio en tres tarjetas (o en renglones bajos, en la isla).
struct Podium: View {
  let state: LAState
  var mini: Bool = false

  var body: some View {
    let rows = Array((state.podium ?? []).prefix(3))
    HStack(spacing: 6) {
      ForEach(Array(rows.enumerated()), id: \.offset) { i, row in
        cell(i, row).frame(maxWidth: .infinity)
      }
    }
    .padding(.top, mini ? 6 : 7)
  }

  private func cell(_ i: Int, _ row: LAAttrs.PodiumRow) -> some View {
    let c = RGB(hex: row.colorHex)
    let hot = state.hot == i
    return Group {
      if mini {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
          num("P\(i + 1)", 12).foregroundStyle(.white.opacity(0.6))
          Text(row.code).font(Font2.geist(15)).tracking(0.3)
          Spacer(minLength: 0)
          num(row.gap ?? "", 12).foregroundStyle(.white.opacity(hot ? 1 : 0.72))
        }
        .lineLimit(1)
        .padding(.leading, 11)
        .padding(.trailing, 8)
        .frame(height: 24)
      } else {
        VStack(alignment: .leading, spacing: 0) {
          HStack(alignment: .firstTextBaseline, spacing: 6) {
            num("P\(i + 1)", 12).foregroundStyle(.white.opacity(0.6))
            Text(row.code).font(Font2.geist(18)).tracking(0.36)
          }
          .frame(height: 17)
          num(row.gap ?? "", 12.5)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(hot ? 1 : 0.72))
            .frame(height: 14)
        }
        .lineLimit(1)
        .padding(.leading, 12)
        .padding(.trailing, 9)
        .padding(.vertical, 5)
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
    .foregroundStyle(.white)
    .background(
      ZStack(alignment: .leading) {
        RoundedRectangle(cornerRadius: 11)
          .fill(hot ? c.mix(.black, 0.42, alpha: 0.4) : Color.black.opacity(0.32))
        Rectangle().fill(c.color).frame(width: 4)
      }
      .clipShape(RoundedRectangle(cornerRadius: 11))
    )
    .overlay(
      RoundedRectangle(cornerRadius: 11).strokeBorder(hot ? c.color.opacity(0.7) : .clear, lineWidth: 1)
    )
  }
}

/// «.lame»: el renglón del piloto que sigues.
struct MineRow: View {
  let mine: LAAttrs.Mine

  var body: some View {
    let c = RGB(hex: mine.colorHex)
    HStack(spacing: 7) {
      Text("★").font(.system(size: 11)).foregroundStyle(c.color)
      num("P\(mine.pos)", 17, bold: true)
      Text(mine.name ?? mine.code).font(Font2.geist(12, bold: false)).lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
      if let g = mine.gained, g > 0 {
        num("▲\(g)", 12.5).foregroundStyle(LA.brand)
      }
      num(mine.gap ?? "", 14).monospacedDigit().foregroundStyle(.white.opacity(0.85))
    }
    .foregroundStyle(.white)
    .padding(.leading, 9)
    .padding(.trailing, 10)
    .frame(height: 28)
    .background(RoundedRectangle(cornerRadius: 11).fill(c.mix(.black, 0.26, alpha: 0.3)))
    .overlay(RoundedRectangle(cornerRadius: 11).strokeBorder(c.color.opacity(0.55), lineWidth: 1))
    .padding(.top, 6)
  }
}

/// Línea de lo último en F1: pegada a la izquierda; si es jugada, con fondo blanco tenue.
struct F1Event: View {
  let state: LAState

  var body: some View {
    if let ev = state.lastEventText, !ev.isEmpty {
      let hot = state.hot != nil
      num(ev, 11.5, bold: hot)
        .foregroundStyle(.white.opacity(0.9))
        .lineLimit(1)
        .frame(height: 16)
        .padding(.leading, hot ? 10 : 2)
        .padding(.trailing, hot ? 10 : 0)
        .background(RoundedRectangle(cornerRadius: 8).fill(Color.white.opacity(hot ? 0.12 : 0)))
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 3)
    }
  }
}

// ── Béisbol ───────────────────────────────────────────────────────────────────

/// «.labx»: la pizarra por entradas con C-H-E. Nueve columnas como mínimo; las
/// entradas extra agregan columnas (se angostan, el ancho total no cambia). La
/// entrada en curso del que batea va en verde (`.la-now`); «×» la que ese lado no
/// batea; el total de carreras se enciende con el color de quien acaba de anotar.
struct Innings: View {
  let attrs: LAAttrs
  let state: LAState
  let inn: [[Int?]]

  var body: some View {
    let n = max(9, inn[0].count, inn[1].count)
    // Con más de 12 entradas las cifras bajan un punto para que quepan dos.
    let size: CGFloat = n > 12 ? 12 : 13
    VStack(spacing: 0) {
      HStack(spacing: 0) {
        Color.clear.frame(width: 40, height: 14)
        ForEach(0..<n, id: \.self) { j in
          num("\(j + 1)", 9.5).foregroundStyle(.white.opacity(0.5)).frame(maxWidth: .infinity)
        }
        totals(attrs.labels?.runs ?? "C", attrs.labels?.hitsShort ?? "H", attrs.labels?.errorsShort ?? "E")
      }
      .frame(height: 14)
      row(0, n: n, size: size)
      row(1, n: n, size: size)
    }
    .background(RoundedRectangle(cornerRadius: 11).fill(Color.black.opacity(0.3)))
    .clipShape(RoundedRectangle(cornerRadius: 11))
    .padding(.top, 6)
  }

  private func row(_ k: Int, n: Int, size: CGFloat) -> some View {
    let team = k == 1 ? attrs.away : attrs.home
    let runs = inn[k]
    let live = state.phase == "LIVE"
    let hot = state.hot == k
    let score = k == 1 ? state.awayScore : state.homeScore
    let hits = state.hits.flatMap { $0.count > k ? $0[k] : nil }
    let errs = state.errors.flatMap { $0.count > k ? $0[k] : nil }
    return HStack(spacing: 0) {
      Text(team.shortName)
        .font(Font2.geist(10.5))
        .foregroundStyle(.white)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .padding(.leading, 10)
        .frame(width: 40, alignment: .leading)
      ForEach(0..<n, id: \.self) { j in
        let now = live && state.batting == k && j == runs.count - 1
        let text = j < runs.count ? (runs[j].map { String($0) } ?? "×") : ""
        num(text, size)
          .monospacedDigit()
          .foregroundStyle(now ? Color(red: 13 / 255, green: 13 / 255, blue: 13 / 255) : Color.white.opacity(0.86))
          .frame(maxWidth: .infinity)
          .frame(height: 15)
          .background(RoundedRectangle(cornerRadius: 5).fill(now ? LA.brand : .clear))
      }
      Rectangle().fill(Color.white.opacity(0.12)).frame(width: 1)
      num("\(score)", 14, bold: true)
        .monospacedDigit()
        .foregroundStyle(.white)
        .frame(width: 27, height: 15)
        .background(
          RoundedRectangle(cornerRadius: 5)
            .fill(hot ? RGB(hex: team.colorHex).mix(.black, 0.76).color : .clear)
        )
      num(hits.map { String($0) } ?? "", size).monospacedDigit().foregroundStyle(.white.opacity(0.62))
        .frame(width: 21)
      num(errs.map { String($0) } ?? "", size).monospacedDigit().foregroundStyle(.white.opacity(0.62))
        .frame(width: 21)
    }
    .frame(height: 15)
  }

  /// Encabezados «C H E» (la primera fila, en gris chico).
  private func totals(_ r: String, _ h: String, _ e: String) -> some View {
    HStack(spacing: 0) {
      Rectangle().fill(Color.white.opacity(0.12)).frame(width: 1)
      Text(r).font(Font2.geist(9.5, bold: false)).frame(width: 27)
      Text(h).font(Font2.geist(9.5, bold: false)).frame(width: 21)
      Text(e).font(Font2.geist(9.5, bold: false)).frame(width: 21)
    }
    .foregroundStyle(.white.opacity(0.5))
    .lineLimit(1)
  }
}

// ── Cuerpo común bajo el marcador (tarjeta e isla expandida) ──────────────────

/// Antes: hacia dónde se inclina y el estadio. En juego: lo de cada lado, lo
/// último y la franja (béisbol: la pizarra por entradas y lo último). Cabe en 160 pt: con lo último y la franja, un renglón
/// por lado; sin una de las dos, dos.
struct Below: View {
  let attrs: LAAttrs
  let state: LAState
  var island: Bool = false

  var body: some View {
    let hotHex: String? = state.hot == 0 ? attrs.home.colorHex : state.hot == 1 ? attrs.away.colorHex : nil
    VStack(spacing: 0) {
    if state.isPre {
      if let lean = state.lean, lean.count >= 2 {
        LeanBar(attrs: attrs, lean: lean)
      }
      if let ev = preEvent {
        EventLine(text: ev, hotHex: nil, dim: state.lean != nil, top: state.lean != nil ? 5 : 8)
      }
    } else if attrs.sportKey == "bb", let inn = state.inn, inn.count == 2 {
      // Béisbol: la pizarra por entradas y lo último (`grid(d, s) + evline(s)`).
      Innings(attrs: attrs, state: state, inn: inn)
      if let ev = eventText {
        EventLine(text: ev, hotHex: hotHex)
      }
    } else {
      let items = stripItems(attrs, state)
      let ev = eventText
      let lines = (ev != nil && !items.isEmpty) ? 1 : 2
      Sides(state: state, lines: lines)
      if let ev = ev {
        EventLine(text: ev, hotHex: hotHex)
      }
      if !items.isEmpty {
        Strip(items: items, leftHex: attrs.home.colorHex, rightHex: attrs.away.colorHex)
      }
    }
    }
  }

  /// En la isla: «Hoy 20:00 · Estadio».
  private var preEvent: String? {
    let place0 = state.lastEventText.flatMap { $0.isEmpty ? nil : $0 }
    // Antes de empezar el global es el resultado de la ida: va junto al estadio.
    let venue: String? = {
      guard let agg = aggregateText(attrs, state) else { return place0 }
      return place0.map { "\($0) · \(agg)" } ?? agg
    }()
    guard island else { return venue }
    guard let ts = state.kickoffAt else { return venue }
    let place = venue.map { " · " + ($0.components(separatedBy: " · ").first ?? $0) } ?? ""
    return "\(kickoffDay(attrs, ts)) \(kickoffClock(ts))\(place)"
  }

  /// Fútbol ya pone sus goles por lado: lo último solo va al final, antes, o si
  /// no hay nada por lado (el servidor v2 repite ahí el último gol).
  private var eventText: String? {
    guard let ev = state.lastEventText, !ev.isEmpty else { return nil }
    if attrs.isFootball {
      let hasSides = !(state.homeEvents ?? "").isEmpty || !(state.awayEvents ?? "").isEmpty
      if hasSides && !state.isFinal { return nil }
    }
    return ev
  }
}

// ── Pantalla de bloqueo (`card()`) ────────────────────────────────────────────

struct LockScreenView: View {
  let context: ActivityViewContext<MatchActivityAttributes>

  var body: some View {
    let attrs = context.attributes
    let state = context.state
    let glow = glowHexes(attrs, state)
    VStack(spacing: 0) {
      Header(attrs: attrs, state: state)
      if attrs.isF1 {
        LapBar(state: state)
        Podium(state: state)
        if let mine = state.mine { MineRow(mine: mine) }
        F1Event(state: state)
      } else {
        HStack(spacing: 8) {
          TeamSide(attrs: attrs, state: state, right: false)
          ScoreCenter(attrs: attrs, state: state)
          TeamSide(attrs: attrs, state: state, right: true)
        }
        .frame(height: 42)
        .padding(.top, 6)
        Below(attrs: attrs, state: state)
      }
    }
    .padding(.top, 10)
    .padding(.horizontal, 14)
    .padding(.bottom, 11)
    .frame(maxWidth: .infinity)
    .foregroundStyle(.white)
    .background { CornerGlow(leftHex: glow.0, rightHex: glow.1) }
    .activityBackgroundTint(LA.card.opacity(0.82))
    .activitySystemActionForegroundColor(.white)
    .widgetURL(deepLinkURL(attrs, state))
  }
}

// ── Dynamic Island (`island()`) ───────────────────────────────────────────────
// Siempre negra. Compacta: escudo y marcador a cada lado de la cámara (Motor:
// tu piloto y la vuelta). Expandida: lo mismo en grande a los lados de la
// cámara, el estado justo debajo y abajo lo último y la franja. Mínima: solo
// el marcador (Motor: «P8»). Nada se dibuja sobre la cámara: el sistema pone
// cada región a su lado o debajo.

/// Piloto de la isla: el tuyo o, si no sigues a nadie, el líder.
private func islandDriver(_ state: LAState) -> (code: String, name: String, hex: String, pos: Int, gained: Int?) {
  if let m = state.mine {
    return (m.code, m.name ?? m.code, m.colorHex ?? "#00E096", m.pos, m.gained)
  }
  let lead = state.podium?.first
  return (lead?.code ?? "", lead?.code ?? "", lead?.colorHex ?? "#00E096", 1, nil)
}

/// «.la-compact b»: número de 17 en la isla compacta, encendido si acaba de anotar.
struct CompactScore: View {
  let attrs: LAAttrs
  let state: LAState
  let right: Bool

  var body: some View {
    let hot = state.hot == (right ? 1 : 0)
    let hex = right ? attrs.away.colorHex : attrs.home.colorHex
    num("\(right ? state.awayScore : state.homeScore)", 17, bold: true)
      .monospacedDigit()
      .foregroundStyle(.white)
      .padding(.horizontal, 3)
      .frame(height: 21)
      .background(RoundedRectangle(cornerRadius: 6).fill(hot ? RGB(hex: hex).mix(.black, 0.76).color : .clear))
  }
}

struct CompactLeading: View {
  let attrs: LAAttrs
  let state: LAState

  var body: some View {
    if attrs.isF1 {
      let d = islandDriver(state)
      HStack(spacing: 4) {
        RoundedRectangle(cornerRadius: 2).fill(Color(hex: d.hex)).frame(width: 4, height: 18)
        num("P\(d.pos)", 17, bold: true)
        Text(d.code).font(Font2.geist(11.5)).tracking(0.35).foregroundStyle(.white.opacity(0.62))
      }
      .foregroundStyle(.white)
      .padding(.leading, 2)
    } else {
      HStack(spacing: 4) {
        Crest(attrs: attrs, side: "home", size: 21, mini: true, shadow: false)
        if state.isPre {
          Crest(attrs: attrs, side: "away", size: 21, mini: true, shadow: false)
        } else {
          CompactScore(attrs: attrs, state: state, right: false)
        }
      }
      .padding(.leading, 2)
    }
  }
}

struct CompactTrailing: View {
  let attrs: LAAttrs
  let state: LAState

  var body: some View {
    if attrs.isF1 {
      Group {
        if let lap = state.lap, lap > 0 {
          num("\(lap)", 17, bold: true).foregroundColor(LA.brand)
            + num("/\(state.laps ?? 0)", 13, bold: true).foregroundColor(LA.brandDim)
        } else if let ts = state.kickoffAt, ts > Date().timeIntervalSince1970 {
          CountdownText(to: ts, size: 17).foregroundStyle(LA.brand)
        } else {
          num("\(state.laps ?? 0)", 17, bold: true).foregroundColor(LA.brand)
        }
      }
      .padding(.trailing, 2)
    } else if state.isPre {
      num(state.kickoffAt.map { kickoffParts($0).clock } ?? "VS", 17, bold: true)
        .foregroundStyle(.white)
        .padding(.trailing, 2)
    } else {
      HStack(spacing: 4) {
        CompactScore(attrs: attrs, state: state, right: true)
        Crest(attrs: attrs, side: "away", size: 21, mini: true, shadow: false)
      }
      .padding(.trailing, 2)
    }
  }
}

struct MinimalView: View {
  let attrs: LAAttrs
  let state: LAState

  var body: some View {
    if attrs.isF1 {
      num("P\(islandDriver(state).pos)", 15, bold: true).foregroundStyle(.white)
    } else if state.isPre {
      Crest(attrs: attrs, side: "home", size: 22, mini: true, shadow: false)
    } else {
      VStack(spacing: -1) {
        num("\(state.homeScore)", 13.5, bold: true)
          .foregroundStyle(RGB(hex: attrs.home.colorHex).mix(.white, 0.62).color)
        num("\(state.awayScore)", 13.5, bold: true)
          .foregroundStyle(RGB(hex: attrs.away.colorHex).mix(.white, 0.62).color)
      }
      .monospacedDigit()
    }
  }
}

/// «.laxs»: un lado de la isla expandida — escudo de 30 con siglas, y el número grande.
struct ExpandedSide: View {
  let attrs: LAAttrs
  let state: LAState
  let right: Bool

  var body: some View {
    let team = right ? attrs.away : attrs.home
    let red = attrs.isFootball && ((right ? state.awayRed : state.homeRed) ?? 0) > 0
    let small = smallScore(attrs, state)
    let crest = VStack(spacing: 1) {
      Crest(attrs: attrs, side: right ? "away" : "home", size: 30, shadow: false)
      Text(team.shortName)
        .font(Font2.geist(10.5))
        .tracking(0.5)
        .foregroundStyle(.white.opacity(0.8))
        .lineLimit(1)
        .frame(height: 13)
    }
    let number = Group {
      if state.isPre {
        num(team.sub ?? "", 15).foregroundStyle(.white.opacity(0.7))
      } else {
        ScoreNumber(attrs: attrs, state: state, right: right, size: small ? 31 : 36, pad: small ? 3 : 4)
      }
    }
    ZStack(alignment: right ? .topTrailing : .topLeading) {
      HStack(spacing: 6) {
        if right {
          number
          Spacer(minLength: 0)
          crest
        } else {
          crest
          Spacer(minLength: 0)
          number
        }
      }
      // Ancho fijo: las regiones de los lados de la isla expandida se miden por su
      // contenido, y con el Spacer el sistema las encogía al escudo (el marcador no
      // salía y las siglas quedaban en «W…»; iPhone del dueño, 5-dic-2026).
      // `.laxt` del prototipo: 1fr · 122 · 1fr sobre ~371 pt → ~110 pt por lado.
      .frame(width: 110, height: 46)
      if red { RedCard().offset(x: right ? -22 : 22, y: 0) }
    }
    .foregroundStyle(.white)
  }
}

/// F1 expandida: a la izquierda tu piloto (barra de color, «★ Pérez», P9 ▲5); a la derecha la vuelta.
struct ExpandedF1Left: View {
  let state: LAState

  var body: some View {
    let d = islandDriver(state)
    HStack(spacing: 8) {
      RoundedRectangle(cornerRadius: 2).fill(Color(hex: d.hex)).frame(width: 4, height: 34)
      VStack(alignment: .leading, spacing: 0) {
        Text("★ \(d.name)")
          .font(Font2.geist(9.5))
          .tracking(0.57)
          .textCase(.uppercase)
          .foregroundStyle(.white.opacity(0.62))
          .lineLimit(1)
          .frame(height: 12)
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          num("P\(d.pos)", 27, bold: true)
          if let g = d.gained, g > 0 {
            num("▲\(g)", 13).foregroundStyle(LA.brand)
          }
        }
        .frame(height: 28)
      }
      Spacer(minLength: 0)
    }
    .foregroundStyle(.white)
    .frame(width: 110, height: 46)
  }
}

struct ExpandedF1Right: View {
  let attrs: LAAttrs
  let state: LAState

  var body: some View {
    let lap = state.lap ?? 0
    HStack {
      Spacer(minLength: 0)
      VStack(alignment: .trailing, spacing: 0) {
        Text(lap > 0 ? (attrs.labels?.lap ?? "Vuelta") : (attrs.labels?.laps ?? "Vueltas"))
          .font(Font2.geist(9.5))
          .tracking(0.57)
          .textCase(.uppercase)
          .foregroundStyle(.white.opacity(0.62))
          .lineLimit(1)
          .frame(height: 12)
        Group {
          if lap > 0 {
            num("\(lap)", 27, bold: true).foregroundColor(LA.brand)
              + num("/\(state.laps ?? 0)", 17, bold: true).foregroundColor(LA.brandDim)
          } else {
            num("\(state.laps ?? 0)", 27, bold: true).foregroundColor(.white)
          }
        }
        .frame(height: 28)
      }
    }
    .frame(width: 110, height: 46)
  }
}

func matchDynamicIsland(_ context: ActivityViewContext<MatchActivityAttributes>) -> DynamicIsland {
  let attrs = context.attributes
  let state = context.state
  return DynamicIsland {
    DynamicIslandExpandedRegion(.leading) {
      Group {
        if attrs.isF1 {
          ExpandedF1Left(state: state)
        } else {
          ExpandedSide(attrs: attrs, state: state, right: false)
        }
      }
      .padding(.leading, 6)
    }
    DynamicIslandExpandedRegion(.trailing) {
      Group {
        if attrs.isF1 {
          ExpandedF1Right(attrs: attrs, state: state)
        } else {
          ExpandedSide(attrs: attrs, state: state, right: true)
        }
      }
      .padding(.trailing, 6)
    }
    DynamicIslandExpandedRegion(.center) {
      // `.laxm`: el estado justo debajo de la cámara.
      StatusPill(attrs: attrs, state: state, island: true)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
    }
    DynamicIslandExpandedRegion(.bottom) {
      VStack(spacing: 0) {
        if attrs.isF1 {
          LapBar(state: state, top: 4)
          Podium(state: state, mini: true)
          F1Event(state: state)
        } else {
          Below(attrs: attrs, state: state, island: true)
        }
      }
      .foregroundStyle(.white)
      .padding(.horizontal, 6)
      .padding(.bottom, 4)
    }
  } compactLeading: {
    CompactLeading(attrs: attrs, state: state)
  } compactTrailing: {
    CompactTrailing(attrs: attrs, state: state)
  } minimal: {
    MinimalView(attrs: attrs, state: state)
  }
  .widgetURL(deepLinkURL(attrs, state))
  .keylineTint(LA.brand)
}

// ── Toque: abre el partido ────────────────────────────────────────────────────
/// Fútbol: `analistas://match/{id}?home=..&away=..&hs=..&as=..&phase=..` (como
/// antes; src/utils/deepLinks.ts lo traduce). Los demás deportes:
/// `analistas://la/{matchId}` con la clave del contrato ('bk-123', 'bb-77', 'f1-<sesión>').
private func deepLinkURL(_ attrs: LAAttrs, _ state: LAState) -> URL? {
  var comps = URLComponents()
  // «Analistas Beta» (identificador terminado en .beta) registra su propio
  // esquema para que el toque no abra la app de la tienda si las dos conviven.
  let isBeta = (Bundle.main.bundleIdentifier ?? "").contains(".beta")
  comps.scheme = isBeta ? "analistasbeta" : "analistas"
  if attrs.isFootball {
    comps.host = "match"
    comps.path = "/\(attrs.matchId)"
    comps.queryItems = [
      URLQueryItem(name: "home", value: attrs.home.name),
      URLQueryItem(name: "away", value: attrs.away.name),
      URLQueryItem(name: "hs", value: String(state.homeScore)),
      URLQueryItem(name: "as", value: String(state.awayScore)),
      URLQueryItem(name: "phase", value: state.phase),
    ]
  } else {
    comps.host = "la"
    comps.path = "/\(attrs.matchId)"
  }
  return comps.url
}

// ── Familia .small (CarPlay + Apple Watch Smart Stack, iOS 18+) ───────────────
// Sin adopción explícita el sistema compone las vistas compactas de la isla
// (sin minuto; foto del dueño, 13 jul 2026). Con `.small` hay tarjeta propia:
// escudos, marcador y la pastilla del estado (con el reloj del fútbol).

@available(iOS 18.0, *)
struct SmallFamilyView: View {
  let context: ActivityViewContext<MatchActivityAttributes>

  var body: some View {
    let attrs = context.attributes
    let state = context.state
    VStack(spacing: 5) {
      HStack(spacing: 6) {
        CompactLeading(attrs: attrs, state: state)
        Spacer(minLength: 2)
        CompactTrailing(attrs: attrs, state: state)
      }
      StatusPill(attrs: attrs, state: state, island: true)
    }
    .padding(.vertical, 6)
    .padding(.horizontal, 8)
    .foregroundStyle(.white)
    .activityBackgroundTint(LA.card.opacity(0.85))
    .activitySystemActionForegroundColor(.white)
    .widgetURL(deepLinkURL(attrs, state))
  }
}

/// .small (CarPlay/Watch) → tarjeta compacta; lo demás → pantalla de bloqueo.
@available(iOS 18.0, *)
struct FamilyAwareLockView: View {
  @Environment(\.activityFamily) private var family
  let context: ActivityViewContext<MatchActivityAttributes>

  var body: some View {
    switch family {
    case .small:
      SmallFamilyView(context: context)
    default:
      LockScreenView(context: context)
    }
  }
}

// ── Widget (Activity) ─────────────────────────────────────────────────────────

/// Widget clásico — iOS 16.2–17.x (sin familias suplementarias).
struct MatchLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: MatchActivityAttributes.self) { context in
      LockScreenView(context: context)
    } dynamicIsland: { context in
      matchDynamicIsland(context)
    }
  }
}

/// Widget moderno — iOS 18+: misma isla + familia .small para CarPlay/Watch.
@available(iOS 18.0, *)
struct MatchLiveActivityModern: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: MatchActivityAttributes.self) { context in
      FamilyAwareLockView(context: context)
    } dynamicIsland: { context in
      matchDynamicIsland(context)
    }
    .supplementalActivityFamilies([.small])
  }
}

// ── Bundle ────────────────────────────────────────────────────────────────────

@main
struct AnalistasLiveActivityBundle: WidgetBundle {
  var body: some Widget {
    // Indirección necesaria: WidgetBundleBuilder NO soporta if/#available.
    // Una función con retorno opaco SÍ admite ramas de disponibilidad con
    // tipos subyacentes distintos (Swift 5.8+).
    widgetForOSVersion()
  }

  private func widgetForOSVersion() -> some Widget {
    if #available(iOS 18.0, *) {
      return MatchLiveActivityModern()
    } else {
      return MatchLiveActivity()
    }
  }
}
