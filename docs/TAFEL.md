# Solux Tafel – Anzeige für ein Wand-Tablet (Home Assistant, Fully Kiosk)

Adresse: **https://ziege1988.github.io/Solux/tafel.html**

Eine reine Anzeige im Querformat:
- Weißlicht, Kalzium und H-Alpha nebeneinander, mit Regionsnummern, Flares und angekündigten Rückkehrern
- Uhr und Datum, Sonnenhöhe des Tages, Wetter, Seeing und Wind, Fleckengruppen und Newsroom

Die Tafel aktualisiert sich alle 15 Minuten von selbst und lädt alle 6 Stunden komplett neu.
Sie braucht keine Bedienung, hat keine Push-Mitteilungen und kein Einstellungsmenü.
Wer möchte, tippt eine Sonne an: Dann öffnet sich die Großansicht wie am Handy (zwei Finger zoomen, × schließt).
Nach 3 Minuten ohne Berührung kehrt die Tafel von selbst zur Übersicht zurück.

Standort: voreingestellt ist Unterleichtersbach. Ein anderer Ort geht über die Adresse, z. B.
`https://ziege1988.github.io/Solux/tafel.html?lat=50.28&lon=9.80&name=Hof`

## Home Assistant: Webseiten-Karte
1. Dashboard öffnen → oben rechts **Stift** (Dashboard bearbeiten).
2. Empfohlen: eine eigene Ansicht nur für Solux anlegen, **+** neben den Ansichten-Tabs →
   Titel z. B. „Sonne“ → **Ansichtstyp: Panel (eine Karte)** → Speichern.
   So füllt die Tafel den ganzen Bildschirm.
3. In dieser Ansicht **Karte hinzufügen** → **Webseite** (englisch „Webpage“).
4. Bei **URL** eintragen: `https://ziege1988.github.io/Solux/tafel.html`
   Das Seitenverhältnis bleibt in der Panel-Ansicht leer.
5. Speichern → **Fertig**.

Alternativ als YAML:
```yaml
type: iframe
url: https://ziege1988.github.io/Solux/tafel.html
```

## Fully Kiosk Browser
- Als eigene Seite: Einstellungen → **Web Content Settings** → **Start URL** = die Adresse oben.
- Im Wechsel mit dem Dashboard: **Universal Launcher** bzw. **Playlist** mit beiden Adressen.

## Falls etwas nicht klappt
- Steht unten ein roter Hinweis „Solux Tafel: …“, ein Foto davon schicken. Darin steht der Grund.
- Bleibt „Lade …“ über einer Sonne stehen, versucht die Tafel es nach 2 Minuten erneut.
