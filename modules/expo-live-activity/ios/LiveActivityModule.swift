// ── ExpoLiveActivity — puente ActivityKit ↔ JS ────────────────────────────────
//
// Expone a JS: isSupported / areActivitiesEnabled / getActiveMatchIds /
// getActiveActivities / startMatchActivity / updateMatchActivity /
// endMatchActivity / prepareTeamCrests / prepareCrest / getPushToStartToken /
// getActivityTokens, y emite:
//   • `onActivityPushToken` {matchId, activityId, token} — push token de una
//     tarjeta (al iniciarla, al rotar, y también de las que arrancó el
//     servidor con push-to-start: el JS lo registra en Firestore).
//   • `onActivityStarted` {matchId, activityId, sport} — apareció una tarjeta
//     (la que arrancó el servidor estando la app cerrada, o una de la app).
//   • `onPushToStartToken` {token} — iOS 17.2+: el token con el que el servidor
//     arranca solas las tarjetas de lo que la persona sigue.
// Los eventos que salen antes de que el JS escuche se pierden: por eso los
// tokens también se guardan y se pueden pedir (getActivityTokens /
// getPushToStartToken), y al empezar a escuchar se vuelven a mandar.
//
// ⚠️ CONTRATO ESPEJADO: `MatchActivityAttributes` debe coincidir NOMBRE y KEYS
// con targets/live-activity/index.swift y src/data/liveActivityContract.ts.
// ActivityKit empareja app ↔ widget por el nombre del tipo; los JSON de
// attrs/state llegan de JS como strings y se decodifican aquí con JSONDecoder.
//
// Compat: el pod compila con min iOS 15.1 (el del app); TODO uso de ActivityKit
// está detrás de #available(iOS 16.2, *) (push-to-start: iOS 17.2). En
// dispositivos < 16.2 isSupported() devuelve false y el botón nunca se muestra.

import ExpoModulesCore
import UIKit

#if canImport(ActivityKit)
import ActivityKit
#endif

// ── Contrato (copia exacta del widget: targets/live-activity/index.swift) ─────

#if canImport(ActivityKit)
@available(iOS 16.2, *)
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
#endif

// ── Escudos vía App Group ─────────────────────────────────────────────────────
// WidgetKit NO puede descargar imágenes al renderizar. El app las baja AQUÍ,
// las reduce a 128 pt y las escribe al contenedor del App Group; el widget las
// lee por convención de nombre (misma convención en index.swift):
//   crests/crest_{matchId}_{home|away}.png   — las del partido, al iniciarlo
//   crests/{key}.png                          — por equipo ('bk-145'), de lo que
//                                               sigues: las usan las automáticas

private let APP_GROUP_ID = "group.app.analistas"

private func crestsDirectory() -> URL? {
  guard let container = FileManager.default.containerURL(
    forSecurityApplicationGroupIdentifier: APP_GROUP_ID) else { return nil }
  let dir = container.appendingPathComponent("crests", isDirectory: true)
  try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
  return dir
}

/// Solo letras, cifras, «-» y «_» en el nombre del archivo.
private func safeCrestKey(_ key: String) -> String? {
  let ok = key.unicodeScalars.allSatisfy {
    CharacterSet.alphanumerics.contains($0) || $0 == "-" || $0 == "_"
  }
  return ok && !key.isEmpty && key.count <= 64 ? key : nil
}

/// Descarga → downscale 128pt (límite de memoria de widgets) → PNG al App Group.
private func downloadCrest(from urlString: String, to fileURL: URL) async -> Bool {
  guard let url = URL(string: urlString) else { return false }
  do {
    let (data, _) = try await URLSession.shared.data(from: url)
    guard let image = UIImage(data: data) else { return false }
    let side: CGFloat = 128
    let scale = min(side / max(image.size.width, 1), side / max(image.size.height, 1), 1)
    let newSize = CGSize(width: image.size.width * scale, height: image.size.height * scale)
    let renderer = UIGraphicsImageRenderer(size: newSize)
    let resized = renderer.image { _ in image.draw(in: CGRect(origin: .zero, size: newSize)) }
    guard let png = resized.pngData() else { return false }
    try png.write(to: fileURL, options: .atomic)
    return true
  } catch {
    return false
  }
}

/// [String: String] → el cuerpo que pide `sendEvent`.
private func eventBody(_ entry: [String: String]) -> [String: Any?] {
  var body: [String: Any?] = [:]
  for (k, v) in entry { body[k] = v }
  return body
}

private func hexString(_ data: Data) -> String {
  data.map { String(format: "%02x", $0) }.joined()
}

/// Tokens vistos (los eventos que salen antes de que el JS escuche se pierden).
private final class TokenStore {
  private let lock = NSLock()
  private var activityTokens: [String: [String: String]] = [:]  // activityId → {matchId, activityId, token, sport}
  private var observed = Set<String>()
  private var startToken: String?

  /// true la primera vez que se ve esta tarjeta (para no escucharla dos veces).
  func markObserved(_ activityId: String) -> Bool {
    lock.lock(); defer { lock.unlock() }
    return observed.insert(activityId).inserted
  }

  func setActivityToken(_ entry: [String: String]) {
    lock.lock(); defer { lock.unlock() }
    if let id = entry["activityId"] { activityTokens[id] = entry }
  }

  func removeActivity(_ activityId: String) {
    lock.lock(); defer { lock.unlock() }
    activityTokens[activityId] = nil
  }

  var allActivityTokens: [[String: String]] {
    lock.lock(); defer { lock.unlock() }
    return Array(activityTokens.values)
  }

  var pushToStartToken: String? {
    get { lock.lock(); defer { lock.unlock() }; return startToken }
    set { lock.lock(); defer { lock.unlock() }; startToken = newValue }
  }
}

// ── Módulo ────────────────────────────────────────────────────────────────────

public class LiveActivityModule: Module {
  private let store = TokenStore()

  public func definition() -> ModuleDefinition {
    Name("ExpoLiveActivity")

    Events("onActivityPushToken", "onActivityStarted", "onPushToStartToken")

    /// Al cargar el módulo: escuchar las tarjetas que ya corren, las que vayan
    /// apareciendo (las del servidor incluidas) y el token push-to-start.
    OnCreate {
      self.startObserving()
    }

    /// Cuando el JS empieza a escuchar, se le reenvía lo que ya se sabe.
    OnStartObserving("onActivityPushToken") {
      for entry in self.store.allActivityTokens {
        self.sendEvent("onActivityPushToken", eventBody(entry))
      }
    }
    OnStartObserving("onPushToStartToken") {
      if let token = self.store.pushToStartToken {
        self.sendEvent("onPushToStartToken", ["token": token])
      }
    }

    /// Versión del contrato de datos que entiende el widget de ESTE binario.
    /// 3 = todos los deportes (fútbol, NBA, NFL y Motor), push-to-start y
    /// escudos por equipo. 2 = rediseño de fútbol. Los binarios anteriores no
    /// tienen esta función → 1.
    Function("getContractVersion") { () -> Int in
      return 3
    }

    /// true solo en iOS 16.2+ (y por definición, solo cuando el binario trae
    /// este módulo — los runtimes viejos ni lo encuentran).
    Function("isSupported") { () -> Bool in
      if #available(iOS 16.2, *) { return true }
      return false
    }

    /// El usuario puede tener las Live Activities apagadas en Ajustes.
    Function("areActivitiesEnabled") { () -> Bool in
      #if canImport(ActivityKit)
      if #available(iOS 16.2, *) {
        return ActivityAuthorizationInfo().areActivitiesEnabled
      }
      #endif
      return false
    }

    /// matchIds con Activity ACTIVA — para que el botón refleje estado tras
    /// reinicios del app. Filtra por .active: una Activity terminada que sigue
    /// visible en lock screen (linger de dismissal) NO cuenta como "siguiendo".
    Function("getActiveMatchIds") { () -> [String] in
      #if canImport(ActivityKit)
      if #available(iOS 16.2, *) {
        return Activity<MatchActivityAttributes>.activities
          .filter { $0.activityState == .active }
          .map { $0.attributes.matchId }
      }
      #endif
      return []
    }

    /// Las tarjetas activas con su deporte (para el tope de tres).
    Function("getActiveActivities") { () -> [[String: String]] in
      #if canImport(ActivityKit)
      if #available(iOS 16.2, *) {
        return Activity<MatchActivityAttributes>.activities
          .filter { $0.activityState == .active }
          .map { ["matchId": $0.attributes.matchId, "sport": $0.attributes.sport ?? "fb", "activityId": $0.id] }
      }
      #endif
      return []
    }

    /// Push tokens conocidos de las tarjetas activas: {matchId, activityId, token, sport}.
    Function("getActivityTokens") { () -> [[String: String]] in
      return self.store.allActivityTokens
    }

    /// iOS 17.2+: token push-to-start (hex) o null si aún no llega / iOS menor.
    AsyncFunction("getPushToStartToken") { () -> String? in
      #if canImport(ActivityKit)
      if #available(iOS 17.2, *) {
        if let cached = self.store.pushToStartToken { return cached }
        if let data = Activity<MatchActivityAttributes>.pushToStartToken {
          let hex = hexString(data)
          self.store.pushToStartToken = hex
          return hex
        }
      }
      #endif
      return nil
    }

    /// Descarga los escudos al App Group ANTES de iniciar la Activity (el
    /// widget no puede hacer red). Best-effort: si falla, el widget cae al
    /// escudo por equipo, a la bandera o al círculo con siglas. Devuelve [homeOk, awayOk].
    AsyncFunction("prepareTeamCrests") { (matchId: String, homeUrl: String?, awayUrl: String?) -> [Bool] in
      guard let dir = crestsDirectory(), let key = safeCrestKey(matchId) else { return [false, false] }
      var results = [false, false]
      if let home = homeUrl, !home.isEmpty {
        results[0] = await downloadCrest(
          from: home, to: dir.appendingPathComponent("crest_\(key)_home.png"))
      }
      if let away = awayUrl, !away.isEmpty {
        results[1] = await downloadCrest(
          from: away, to: dir.appendingPathComponent("crest_\(key)_away.png"))
      }
      return results
    }

    /// Escudo por equipo (`<key>.png`, p. ej. 'bk-145'): la app guarda los de lo
    /// que sigues para que las tarjetas automáticas los tengan. Si ya está y
    /// tiene menos de 7 días, no se vuelve a bajar.
    AsyncFunction("prepareCrest") { (key: String, url: String) -> Bool in
      guard let dir = crestsDirectory(), let safe = safeCrestKey(key), !url.isEmpty else { return false }
      let file = dir.appendingPathComponent("\(safe).png")
      if let attrs = try? FileManager.default.attributesOfItem(atPath: file.path),
         let modified = attrs[.modificationDate] as? Date,
         Date().timeIntervalSince(modified) < 7 * 24 * 3600 {
        return true
      }
      return await downloadCrest(from: url, to: file)
    }

    /// Inicia la Activity. attrs/state llegan como JSON strings (contrato TS).
    /// Devuelve el activityId; el push token se emite por evento cuando
    /// ActivityKit lo entrega (asíncrono, puede rotar).
    AsyncFunction("startMatchActivity") { (attrsJson: String, stateJson: String) -> String in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else {
        throw NSError(domain: "ExpoLiveActivity", code: 1,
                      userInfo: [NSLocalizedDescriptionKey: "Live Activities requiere iOS 16.2+"])
      }
      let decoder = JSONDecoder()
      let attrs = try decoder.decode(
        MatchActivityAttributes.self, from: Data(attrsJson.utf8))
      let state = try decoder.decode(
        MatchActivityAttributes.ContentState.self, from: Data(stateJson.utf8))

      // Una sola Activity por partido: reutilizar SOLO si sigue .active.
      // Una Activity terminada (linger de dismissal en lock screen) no se puede
      // actualizar ni "revivir" — reutilizarla dejaba al usuario sin Dynamic
      // Island al reactivar (bug #3). Limpieza: cualquier resto no-activo del
      // mismo partido se descarta de inmediato antes de crear la nueva.
      for stale in Activity<MatchActivityAttributes>.activities
      where stale.attributes.matchId == attrs.matchId {
        if stale.activityState == .active {
          Task { await stale.update(ActivityContent(state: state, staleDate: nil)) }
          self.observe(stale)
          return stale.id
        }
        await stale.end(stale.content, dismissalPolicy: .immediate)
      }

      let activity = try Activity.request(
        attributes: attrs,
        content: ActivityContent(state: state, staleDate: nil),
        pushType: .token
      )
      self.observe(activity)
      return activity.id
      #else
      throw NSError(domain: "ExpoLiveActivity", code: 1,
                    userInfo: [NSLocalizedDescriptionKey: "ActivityKit no disponible"])
      #endif
    }

    /// Update local (lo usa el app en foreground; los updates remotos van por
    /// APNs directo a la Activity, sin pasar por aquí).
    AsyncFunction("updateMatchActivity") { (matchId: String, stateJson: String) in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else { return }
      let state = try JSONDecoder().decode(
        MatchActivityAttributes.ContentState.self, from: Data(stateJson.utf8))
      for activity in Activity<MatchActivityAttributes>.activities
      where activity.attributes.matchId == matchId {
        await activity.update(ActivityContent(state: state, staleDate: nil))
      }
      #endif
    }

    /// Termina la Activity del partido (estado final opcional).
    ///   immediate = true  → desaparece YA de lock screen/Isla (toggle manual
    ///                       del usuario — bug #4: antes se quedaba 30 min).
    ///   immediate = false → se queda 10 min con el marcador final (fin
    ///                       natural del partido, FT).
    AsyncFunction("endMatchActivity") { (matchId: String, finalStateJson: String?, immediate: Bool) in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else { return }
      var content: ActivityContent<MatchActivityAttributes.ContentState>? = nil
      if let json = finalStateJson,
         let state = try? JSONDecoder().decode(
           MatchActivityAttributes.ContentState.self, from: Data(json.utf8)) {
        content = ActivityContent(state: state, staleDate: nil)
      }
      let policy: ActivityUIDismissalPolicy = immediate
        ? .immediate
        : .after(Date().addingTimeInterval(10 * 60))
      for activity in Activity<MatchActivityAttributes>.activities
      where activity.attributes.matchId == matchId {
        await activity.end(content ?? activity.content, dismissalPolicy: policy)
        self.store.removeActivity(activity.id)
      }
      #endif
    }
  }

  // ── Escuchas de ActivityKit ─────────────────────────────────────────────────

  private func startObserving() {
    #if canImport(ActivityKit)
    guard #available(iOS 16.2, *) else { return }
    // Las que ya corren (p. ej. tras reiniciar la app): su token vuelve a salir.
    for activity in Activity<MatchActivityAttributes>.activities {
      observe(activity)
    }
    // Las que aparezcan: también las que arranca el servidor con push-to-start
    // (iOS despierta la app un momento para que registre su token de updates).
    Task { [weak self] in
      for await activity in Activity<MatchActivityAttributes>.activityUpdates {
        guard let self = self else { return }
        self.sendEvent("onActivityStarted", [
          "matchId": activity.attributes.matchId,
          "activityId": activity.id,
          "sport": activity.attributes.sport ?? "fb",
        ])
        self.observe(activity)
      }
    }
    if #available(iOS 17.2, *) {
      Task { [weak self] in
        for await data in Activity<MatchActivityAttributes>.pushToStartTokenUpdates {
          guard let self = self else { return }
          let hex = hexString(data)
          self.store.pushToStartToken = hex
          self.sendEvent("onPushToStartToken", ["token": hex])
        }
      }
    }
    #endif
  }

  #if canImport(ActivityKit)
  /// Stream de push tokens de una tarjeta → evento a JS (hex). Puede emitir
  /// varias veces (rotación); el JS siempre upsertea el registro en Firestore.
  @available(iOS 16.2, *)
  private func observe(_ activity: Activity<MatchActivityAttributes>) {
    guard store.markObserved(activity.id) else { return }
    let matchId = activity.attributes.matchId
    let sport = activity.attributes.sport ?? "fb"
    Task { [weak self] in
      for await tokenData in activity.pushTokenUpdates {
        guard let self = self else { return }
        let entry = [
          "matchId": matchId,
          "activityId": activity.id,
          "token": hexString(tokenData),
          "sport": sport,
        ]
        self.store.setActivityToken(entry)
        self.sendEvent("onActivityPushToken", eventBody(entry))
      }
    }
    Task { [weak self] in
      for await state in activity.activityStateUpdates {
        if state == .ended || state == .dismissed {
          self?.store.removeActivity(activity.id)
        }
      }
    }
  }
  #endif
}
