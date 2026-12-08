# Zettel

Private Aufgaben-Übersicht im Stil von iOS-Notizen, als Web-App (PWA) fürs iPhone.

## Funktionen

- **Aufgaben nach Tagen**: Heute, Morgen, die nächsten Tage, spätere Tage mit Aufgaben und „Irgendwann“. Jeder Tag lässt sich einklappen. Leere Tage zeigen nur ihre Überschrift mit „+“.
- **Tippen wie in Notizen**: Return teilt die Zeile und legt die nächste Aufgabe an. Eine leere Zeile mit Return beendet die Eingabe. Backspace in einer leeren Zeile löscht sie.
- **Ziehen**: Lange drücken und ziehen ändert die Reihenfolge oder den Tag, auch auf eine eingeklappte Tagesüberschrift.
- **Wischen**: Nach rechts schiebt die Aufgabe um einen Tag (Irgendwann → Heute). Kurz nach links zeigt die Knöpfe „Details“ und „Löschen“, weit nach links löscht direkt. Verschieben und Löschen lassen sich rückgängig machen.
- **Erledigt**: Abgehakte Aufgaben landen im Bereich „Erledigt“. Ein Tipp auf den Kreis holt sie an ihren alten Platz zurück. Nach dem Abhaken bietet ein Hinweis zusätzlich „Rückgängig“ an.
- **Übertrag**: Offene Aufgaben vergangener Tage rutschen oben nach „Heute“, mit dem Hinweis „von gestern“. Ein Tipp darauf blendet den Hinweis aus.
- **Notizen zu Aufgaben**: Sie lassen sich aufklappen und direkt bearbeiten, Links sind antippbar.
- **Bereiche**: unter Einstellungen frei anlegen, umbenennen, umfärben (12 Farben), sortieren und löschen. Oben in der Liste dienen sie als Filter. Ist ein Filter aktiv, bekommen neue Aufgaben seinen Bereich.
- **Wiederholen**: täglich, werktags, wöchentlich oder monatlich. Beim Abhaken entsteht die nächste Aufgabe.
- **Suche** in Aufgaben und Notizen.
- **Notizen**: freie Notizen wie in iOS. Die erste Zeile ist der Titel. Notizen lassen sich anheften und per Wischen löschen.
- **Sicherung**: JSON-Export und -Import unter Einstellungen. Die Daten liegen nur auf dem Gerät (localStorage, Key `zettel-v1`).

## Lokal starten

```bash
python3 werkzeuge/server.py
```

Dann <http://localhost:8791> öffnen.

## Aufbau

```
app/
  index.html, manifest.webmanifest, sw.js   PWA-Hülle und Offline-Cache
  css/app.css                               Design (iOS-Notizen, hell und dunkel)
  js/app.js                                 Einstieg
  js/core.js                                Router, Event-Delegation, Toast, Bottom-Sheet
  js/store.js                               Daten und Regeln (Reihenfolge, Übertrag, Wiederholung, Zurückholen)
  js/gestures.js                            Ziehen, Wischen, langes Drücken
  js/aufgaben.js                            Aufgabenliste und Details
  js/notizen.js                             Notizenliste und Editor
  js/ordner.js                              Übersicht und Einstellungen
  js/util.js, js/icons.js                   Helfer und Symbole
werkzeuge/
  server.py                                 Entwicklungsserver ohne Cache
  icons_erzeugen.py                         erzeugt die App-Icons
```

Ohne Build-Schritt und ohne Abhängigkeiten.

## Veröffentlichen

Jeder Push auf `main` veröffentlicht `app/` automatisch über GitHub Pages (`.github/workflows/pages.yml`).
`VERSION` in `app/sw.js` bei Änderungen erhöhen, damit auch der Offline-Vorrat erneuert wird.
