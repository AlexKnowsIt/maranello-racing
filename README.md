# Maranello Racing

Ein Rennspiel im Browser, gebaut aus den echten Straßen und Gebäuden von Maranello, Fiorano, Formigine, Sassuolo und Umgebung.

**Spielen: https://alexknowsit.github.io/maranello-racing/**

![Hauptmenü mit Autoauswahl, Lackfarben, Rennen und Sprachumschalter](docs/menue.jpg)

## Was man machen kann

### Freie Fahrt

Du startest vor dem Werkstor und fährst, wohin du willst: durch Maranello, Fiorano, Formigine und Sassuolo, hinauf in die Hügel oder über die Superstrada Richtung Modena. Das Straßenschild links zeigt immer, wo du gerade bist.

| | |
| --- | --- |
| ![Fahrt am Museo Ferrari vorbei](docs/stadt.jpg) | ![Fahrt durch die Werkshalle](docs/werkshalle.jpg) |
| **Museo Ferrari:** Straßen und Gebäude folgen den echten Kartendaten. | **Werksdurchfahrt:** mitten durch die Montagelinien. Je schneller, desto mehr Punkte. |

![Kreisel an der Via Nazionale mit Pferd, Kirche San Biagio und Wohnhäusern](docs/zentrum.jpg)

Im Zentrum sind Kreisel, San Biagio, Rathaus, Auditorium und Museumsvorplatz eigens nachgebaut. Auf den Gehwegen sind Passanten unterwegs, vor den Läden stehen Cafétische. Fußgänger weichen immer aus, angefahren wird niemand.

Unterwegs gibt es Punkte und Boost:

| Aktion | Belohnung |
| --- | --- |
| Goldene Radmutter einsammeln (100 Stück) | 200 Punkte und viel Boost |
| Ort entdecken (15 Stück, mit kurzer Info) | 500 Punkte |
| Durch die Werkshalle fahren | 100 Punkte + 3 pro km/h Spitzentempo |
| Blitzer auslösen (bis zu drei Sterne) | 50 Punkte pro Rekord + 300 pro neuem Stern |
| Driften ohne Einschlag | Punkte nach Winkel, Tempo und Dauer, dazu Boost |
| Knapp am Verkehr vorbei | 75 Punkte |
| Laternen, Bänke und Tonnen umfahren | 10 Punkte |

Mit den Punkten steigst du vom Praktikanten bis zum Campione auf (ab 90.000 Punkten). Der Spielstand liegt nur im eigenen Browser.

### Rennen

Eine Linie auf der Straße zeigt den Weg und färbt sich orange und rot, wenn du bremsen solltest. Gegen Gegner zählt der Platz, sonst die Zeit. Zu gewinnen gibt es Gold, Silber und Bronze. Dicht hinter einem Gegner fährst du im Windschatten: weniger Luftwiderstand und etwas Boost.

| Rennen | Strecke | Gegen |
| --- | --- | --- |
| Pista di Fiorano | 3 Runden Teststrecke, 2,9 km pro Runde | 5 Gegner |
| Giro di Maranello | 3 Runden durch Stadt und Werk, 2,5 km pro Runde | 5 Gegner |
| Giro del Quartiere | 5 enge Runden im Wohnviertel, 1 km pro Runde | 3 Gegner |
| Fabbrica Sprint | 1 km vom Ostkreisel durch die Werkshalle | Zeit |
| Superstrada Modena | 14,9 km im fließenden Verkehr | Zeit |
| Salita in Collina | 6,2 km hinauf in die Hügel | 4 Gegner |
| Il Gran Giro | 32 km große Runde über Modena | 5 Gegner |

| | |
| --- | --- |
| ![Formel-1-Rennen auf der Pista di Fiorano](docs/fiorano.jpg) | ![Rennen durch die Innenstadt](docs/stadtrennen.jpg) |
| Pista di Fiorano. Mit dem Formel-1-Wagen fahren auch die Gegner Formel 1. | Giro di Maranello, mitten durch den Ort. |

![Bergrennen in den Hügeln südlich von Maranello](docs/huegel.jpg)

### Autos

Alle fünf sind eigene Entwürfe ohne Originalnamen und Logos. Sie unterscheiden sich in Leistung, Gewicht, Haftung, Getriebe und Klang. Es gibt sieben Lackfarben.

| Auto | Charakter | Leistung | Spitze |
| --- | --- | --- | --- |
| Monoposto F1 | Formel 1, Hybrid-V6-Turbo, enormer Abtrieb | 760 kW | 342 km/h |
| Ibrida Mille | V8-Biturbo-Hybrid mit Allrad | 735 kW | 340 km/h |
| Dodici GT | V12-Sauger mit Frontmotor | 588 kW | 340 km/h |
| Quaranta | leichter V8-Biturbo von 1987 | 352 kW | 322 km/h |
| Testa Ottantaquattro | Zwölfzylinder von 1984, rutscht gern | 287 kW | 282 km/h |

### Karte

![Große Karte mit Orten, Radmuttern und Fiorano-Strecke](docs/karte.jpg)

`M` öffnet die große Karte. Sie zeigt Orte (rot: neu, grün: entdeckt), Radmuttern und Blitzer. Ein Klick wählt ein Ziel: Entweder springst du direkt hin oder lässt dir eine Route auf der Minikarte anzeigen.

### Tageszeit, Verkehr, Grafik, Sprache

| | |
| --- | --- |
| ![Maranello im Abendlicht](docs/abend.jpg) | ![Werkstor bei Nacht](docs/nacht.jpg) |
| Goldene Stunde | Nacht mit Scheinwerfern und beleuchteten Fenstern |

Im Menü lassen sich Tageszeit (Tag, goldene Stunde, Nacht), Verkehrsdichte, Grafikstufe und Ton einstellen. Die Sprache wechselt oben zwischen Deutsch, Italienisch und Englisch, auch per Link mit `?lang=de`, `?lang=it` oder `?lang=en`. Ruckelt es, senkt das Spiel zuerst selbst die Auflösung und schaltet Effekte ab. Danach hilft die Grafikstufe „Niedrig“.

### Handy und Tablet

![Ansicht auf dem Handy mit Touch-Tasten](docs/handy.jpg)

Auf Touch-Geräten erscheinen links eine stufenlose Lenkfläche (Finger nach links oder rechts ziehen) und rechts Tasten für Gas, Bremse, Handbremse (H) und Boost (B). Am besten im Querformat spielen.

## Steuerung

| Funktion | Tastatur | Gamepad (Xbox-Belegung) |
| --- | --- | --- |
| Lenken | A D / Pfeile | linker Stick |
| Gas, Bremse und Rückwärtsgang | W S / Pfeile | RT, LT |
| Handbremse | Leertaste | A |
| Boost | Shift | B oder RB |
| Blick zurück | B | LB |
| Kamera wechseln (4 Ansichten) | C | Y |
| Zurücksetzen | R | X |
| Karte | M | |
| Tageszeit | L | |
| Menü | Esc | Start |

Gamepads vibrieren bei Stößen, Randsteinen und rutschenden Reifen, sofern Browser und Gerät das unterstützen.

## Entwickeln

Es gibt keinen Build-Schritt. Statischer Server im Projektordner genügt:

```sh
npm start   # http://localhost:8080
npm test    # Karte, Strecken, Physik, Übersetzungen (Node ab 22.15)
```

| Datei | Aufgabe |
| --- | --- |
| `js/main.js` | Spielablauf, Eingabe, Kamera |
| `js/map.js` | Straßennetz, Höhen, Untergrund, Routen (ohne three.js) |
| `js/world.js`, `js/textures.js`, `js/env.js` | Gelände, Straßen, Häuser, Himmel, Licht; Nachladen in 240-m-Kacheln |
| `js/post.js` | Bildnachbearbeitung: HDR, Umgebungsverdeckung, Bloom, Bewegungsunschärfe |
| `js/gras.js`, `js/leben.js` | Gras rund um das Auto; Passanten und Zuschauer |
| `js/detail.js`, `js/geo.js` | Balkone, Zäune, Vorgärten, geparkte Autos, Bäume; Hilfen zum Netzbau |
| `js/landmarks.js` | Wahrzeichen und Orte |
| `js/cars.js`, `js/physics.js` | Automodelle und Fahrphysik |
| `js/race.js`, `js/traffic.js` | Rennen, Gegner, Verkehr |
| `js/hud.js`, `js/audio.js`, `js/i18n.js` | Anzeigen und Karte, Klang, Texte |

Weitere URL-Parameter: `q=low|mid|high` (Grafik), `ort=<id>` (Start an einem Ort aus `PLACES`).

### Kartendaten neu bauen

```sh
pip install pyarrow requests shapely numpy scipy pillow
python tools/fetch_overture.py ov
python tools/build_data.py ov dem data/
```

## Lizenz

© 2026 [AlexKnowsIt](https://github.com/AlexKnowsIt). Code, Automodelle, Texturen und Texte dieses Projekts stehen unter [Creative Commons Namensnennung 4.0 (CC BY 4.0)](LICENSE). Private und kommerzielle Nutzung, Veränderung und Weitergabe sind erlaubt, **wenn die Herkunft genannt wird**. Die Nennung gehört dorthin, wo Nutzer sie finden, zum Beispiel ins Menü, in den Abspann oder ins Impressum. Änderungen müssen als solche gekennzeichnet sein. Vorlage:

> Basiert auf „[Maranello Racing](https://github.com/AlexKnowsIt/maranello-racing)“ von [AlexKnowsIt](https://github.com/AlexKnowsIt), Lizenz: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de)

Nicht darunter fallen die Inhalte Dritter, für die ihre eigenen Lizenzen gelten: die Kartendaten in `data/` (© OpenStreetMap-Mitwirkende, ODbL) sowie three.js und die Schrift in `vendor/`. Einzelheiten und die bewussten Abweichungen von der Wirklichkeit stehen in [CREDITS.md](CREDITS.md). Marken- und Namensrechte Dritter, etwa von Ferrari, werden nicht mitlizenziert. Inoffizielles Fanprojekt ohne Verbindung zu Ferrari.
