# UniVerse
Ein Projekt in Angular und Ionic von Kim Tuyen La und Leon Seeger für die Lehrveranstaltung „Webanwendungen” im Sommersemester 2025 an der Hochschule Osnabrück.
## Beschreibung
UniVerse ist eine mobile App, die digitale Vernetzung nicht als Ersatz, sondern als Brücke zu echten Begegnungen versteht und spontane Treffen und Interaktionen im Alltag aktiv unterstützt. NutzerInnen können persönliche Profile anlegen, sich unkompliziert über QR-Codes miteinander vernetzen und mithilfe von der Karte, den Standortinformationen und der Statusmeldungen spontane Aktivitäten organisieren, sodass Freunde in der Nähe direkt teilnehmen können. Unter Verwendung moderner Webtechnologien wie Ionic, Angular und Capacitor wurde eine native Anwendung entwickelt, die nicht nur die vorgegebenen Anforderungen erfüllt, sondern auch einen praktischen Mehrwert für den sozialen Alltag bietet.
## Screenshot
| Screenshot 1 | Screenshot 2 |
|:------------:|:------------:|
| ![book](./screenshots/book.webp) | ![home](./screenshots/home.webp) |
| ![login](./screenshots/login.webp) | ![map](./screenshots/map.webp) |
| ![markLocation](./screenshots/markLocation.webp) | ![status](./screenshots/status.webp) |


## Inbetriebnahme
Für die Inbetriebnahme des Projekts müssen Node.js, Ionic und Angular auf dem System installiert sein. Die jeweiligen Frameworks stellen ausführliche Installationsanleitungen zur Verfügung. Nach Abschluss der Installationen können im Projektverzeichnis mit dem Befehl npm install alle benötigten Abhängigkeiten automatisch eingerichtet werden. Anschließend lässt sich das Projekt lokal mit dem Befehl ionic serve starten. Es steht dann unter der Adresse http://localhost:8100 im Browser zur Verfügung. Darüber hinaus ist die Anwendung auch öffentlich unter https://universe-82627.web.app/login erreichbar.

Für einen iOS-Build wird das Betriebssystem macOS mit installiertem Xcode benötigt. Zusätzlich muss das Capacitor-Framework installiert werden, um native Builds zu ermöglichen. Im Verzeichnis UniConnect/ios steht bereits ein vorbereiteter Build bereit. Die Projektdatei für Xcode befindet sich unter UniConnect/ios/App/App.xcworkspace und kann direkt mit Xcode geöffnet werden.

#### 1. Projekt aufrufen
Unter https://u.leonseeger.de und https://universe-82627.web.app  ist die App erreichbar.


Datei UniConnect/ios/App/App/GoogleService-Info.plist in Xcode hineinziehen unter /App/App

#### ios Berechtigungen
In die Info.plist muss folgender Abschnitt hinzugefügt werden. Dieser muss innerhalb des <dict> </dict> erfolgen
##### Standort
```
<key>NSLocationWhenInUseUsageDescription</key>
<string>Diese App benötigt Zugriff auf Ihren Standort, um Ihre Position auf der Karte anzuzeigen</string>
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>Diese App benötigt Zugriff auf Ihren Standort, um Ihre Position auf der Karte anzuzeigen</string>
```
##### Kamera
```
 <key>NSCameraUsageDescription</key>
 <string>Diese App benötigt Kamera-Zugriff zum Scannen von QR-Codes</string>
```
