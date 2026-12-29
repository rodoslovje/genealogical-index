// German changelog. Entries are matched to the English ones by date and
// position (mergeChangelog in lib/changelog-content.js), so keep the dates and
// the order of items inside each date identical to en.js — anything missing
// here falls back to the English original.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Besser auf Smartphones und Tablets",
        text: "Ergebnistabellen sind auf kleinen Bildschirmen übersichtlicher: Daten bleiben in einer Zeile, Vor- und Nachname bleiben stehen, während Sie durch die übrigen Spalten wischen, die Spaltenüberschriften bleiben beim Scrollen sichtbar, und ein Schatten am Rand zeigt, dass rechts noch mehr kommt. Breite Tabellen verlieren auf dem Tablet keine Spalten mehr, Schaltflächen und Kontrollkästchen sind größer, und die Suchfelder vergrößern auf dem iPhone nicht mehr die Seite.",
      },
      {
        title: "In wie vielen Einträgen ein Nachname vorkommt",
        text: "Zeigen Sie in der Wolke der häufigsten Nachnamen mit der Maus auf einen Nachnamen, um zu sehen, in wie vielen Einträgen er vorkommt; auf einem Smartphone oder Tablet halten Sie ihn gedrückt. Ein Klick oder Tippen sucht weiterhin nach dem Nachnamen.",
      },
      {
        title: "Tabellen und Abschnitte per Tastatur bedienbar",
        text: "Sortieren Sie eine Tabelle nach einer Spalte oder klappen Sie einen Abschnitt auf und zu – mit Tab und Eingabetaste statt mit der Maus; Bildschirmleser nennen jetzt auch die Sortierung und ob ein Abschnitt geöffnet ist.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "Eine neue Statistikseite",
        text: "Der Reiter <strong>Statistik</strong> bündelt die Gesamtzahlen des Index und zeigt sein Wachstum: Monat für Monat, im laufenden Jahr, welche Stammbäume am stärksten und am schnellsten gewachsen sind, welche am häufigsten aktualisiert wurden und welche Quellen neu sind. Dorthin sind auch die Gesamtzahlen, die Diagramme und die Wolke der häufigsten Nachnamen von der Seite Quellen umgezogen. Ein eigener Abschnitt hebt die Genealogen hervor, deren Stammbäume die meisten Einträge mit den Originalquellen verlinken.",
      },
      {
        title: "Suchart oben in der Suchleiste",
        text: "Die Navigationsleiste hat jetzt einen einzigen Eintrag <strong>Suche</strong>; zwischen <strong>Allgemein</strong>, <strong>Person</strong> und <strong>Familie</strong> wählen Sie oben in der Suchleiste.",
      },
      {
        title: "Wie eine Quelle gewachsen ist",
        text: "Die Seite jedes Genealogen zeigt jetzt, wie oft seine Daten aktualisiert wurden, und ein Diagramm, wie seine Personen, Familien und Links im Lauf der Zeit gewachsen sind – getrennt für den Stammbaum und für jeden beigetragenen Index.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "Militärquellen zeigen, in welchen Stammbäumen sie vorkommen",
        text: "Eine eigenständige Militärquelle, etwa die Liste der Kämpfer für die Nordgrenze oder die Listen der Kriegsopfer, hat auf ihrer Seite jetzt einen Abschnitt <em>Mögliche Übereinstimmungen</em> mit den Stammbäumen, in denen ihre Personen vorkommen. Öffnen Sie einen, um die übereinstimmenden Einträge nebeneinander zu sehen.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "Der KI-Assistent verlinkt die gefundenen Einträge",
        text: "Wenn Sie den Index über einen KI-Assistenten nutzen, kann er Ihnen jetzt zu jedem erwähnten Eintrag einen Link geben, damit Sie ihn hier öffnen und prüfen können. Er sieht außerdem sofort, welche anderen Genealogen dieselbe Person haben, und holt Eltern, Partner und Kinder einer Person in einem Schritt.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Unsichere Daten leichter lesbar",
        text: "Unsichere Daten werden jetzt in Kurzform angezeigt: <strong>~1850</strong> für ungefähr, <strong>&lt;1850</strong> und <strong>&gt;1850</strong> für vor und nach, <strong>1850–1855</strong> für einen Zeitraum. Fahren Sie mit der Maus über ein solches Datum oder tippen Sie darauf, um es so zu sehen, wie der Genealoge es erfasst hat, und was es bedeutet.",
      },
      {
        title: "Kleine Symbole antippen",
        text: "Die kleinen Zeichen neben Nachname, Geburtsdatum oder -ort (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) zeigen ihre Details jetzt auch beim Antippen auf einem Touchscreen. Das Taufzeichen ist jetzt umrahmt und sieht nicht mehr wie ein Teil des Datums aus.",
      },
      {
        title: "Den Index von einem KI-Assistenten durchsuchen lassen",
        text: "Der Index lässt sich jetzt mit Claude, Gemini oder ChatGPT verbinden. Fragen Sie in eigenen Worten — <em>„wer hat Novaks, die vor 1850 in Ribnica geboren wurden?“</em> — und der Assistent führt die Suchen aus, folgt Familien von Eintrag zu Eintrag und fasst zusammen, was er gefunden hat. Wie man ihn verbindet, erklärt das <a href=\"/guide#ai-assistant\">Benutzerhandbuch</a>.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Übereinstimmungen nach Pfarrei und Friedhofsort gruppiert',
        text: 'Auf der Seite eines Genealogen sind die Übereinstimmungen jetzt in Abschnitte gegliedert: andere Stammbäume, der Matricula-Index, Friedhöfe und Militärquellen. Matricula-Übereinstimmungen werden nach <strong>Pfarrei</strong> und Friedhofs-Übereinstimmungen nach <strong>Ort</strong> aufgeführt, unabhängig davon, wer sie indexiert hat. So prüfen Sie eine Pfarrei oder einen Ort nach dem anderen, wo die Einträge einer Familie meist beisammen liegen.',
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'Das Taufzeichen verwendet das übliche genealogische Symbol',
        text: 'Das kleine Zeichen neben dem Geburtsdatum, das ein bekanntes Taufdatum anzeigt, ist jetzt <strong>~</strong> — das Symbol, das Genealogen für eine Taufe verwenden — anstelle des Kreuzes <strong>✝</strong>, das herkömmlich für den Tod steht. Im CSV-Download erscheint es genauso.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: 'Der Stammbaum-Vergleich kennt dieselben Darstellungen wie die Stammbaum-Seite',
        text: 'Der Vergleich zweier Genealogen öffnet sich nun als Sanduhr — mit den Vorfahren und den Nachkommen der übereinstimmenden Person zugleich — und lässt sich als <em>Fächer</em> oder als klassischer <em>Baum</em> zeichnen, mit derselben Generationengrenze. Jede Person behält in allen Darstellungen ihre Vergleichsfarbe.',
      },
      {
        title: 'Der heruntergeladene Vergleich bringt seine Legende mit',
        text: 'Der <strong>SVG</strong>-Download eines Stammbaum-Vergleichs zeichnet die Farblegende nun unter die Darstellung, mit der Anzahl je Gruppe. Ein gespeicherter oder gedruckter Vergleich erklärt sich damit von selbst, auch ohne die Seite daneben.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'Eine Stammbaum-Seite für jede Richtung und jede Darstellung',
        text: 'Aus den getrennten Ansichten für Vorfahren und Nachkommen ist eine einzige <em>Baum</em>-Seite geworden, die sich als Sanduhr öffnet und beides zugleich zeigt. Sie lässt sich auf eine Richtung einschränken, auf eine gewählte Anzahl Generationen begrenzen und genau so, wie sie zu sehen ist, als SVG, CSV oder GEDCOM herunterladen.',
      },
      {
        title: 'Eine neue Fächerdarstellung',
        text: 'Der Fächer zeichnet jede Generation als Ring von Segmenten um die Ausgangsperson, mit den Heiratsdaten auf den Bändern dazwischen — deutlich mehr Personen auf dem Bildschirm, als in einen klassischen Baum passen. Werden nur Vorfahren oder nur Nachkommen gezeigt, lässt er sich zu einem vollen Kreis schließen.',
      },
      {
        title: 'Weniger falsche Übereinstimmungen zwischen Quellen',
        text: 'Die Regeln, die entscheiden, ob zwei Einträge dieselbe Person sind, wurden an handgeprüften Stichproben neu justiert. Widersprüchliche Jahre, abweichende vollständige Daten, nicht übereinstimmende Eltern, Platzhalternamen und Generationsversätze schließen ein Paar nun aus, und Friedhofs- und Matrikelquellen werden nach eigenen Regeln beurteilt.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: 'Die Seite eines Genealogen ist nach Quellen gegliedert',
        text: 'Genealogen, die aus mehreren Quellen beitragen — dem eigenen Stammbaum, dem Matricula-Index, Geneanet-Friedhöfen, Militärquellen — erhalten nun für jede einen eigenen Reiter, und jeder Reiter trägt seine eigenen Zahlen und seine eigene Nachnamenwolke.',
      },
      {
        title: 'Geneanet-Friedhofszahlen je Genealoge',
        text: 'Wo ein Genealoge Grabeinträge beigetragen hat, zeigt seine Seite nun, wie viele es sind, und kartiert die Friedhöfe, aus denen sie stammen.',
      },
      {
        title: 'Zahlen lesen sich in jeder Sprache natürlich',
        text: 'Zahlen in der Oberfläche nehmen jetzt die grammatische Form an, die die jeweilige Sprache tatsächlich verlangt, einschließlich des slowenischen Duals und des kroatischen Paukals.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'In memoriam',
        text: 'Verstorbene Genealogen sind überall, wo ihr Name erscheint, mit einer Kerze gekennzeichnet, und ihre Seite trägt eine Gedenktafel mit Namen und Lebensjahren. Ihre Arbeit bleibt im Index vollständig verfügbar.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Der Abgleich zwischen Quellen wurde überarbeitet',
        text: 'Der Vergleich, der dieselbe Person in den Bäumen zweier Genealogen findet, wurde auf Genauigkeit, Vollständigkeit und Geschwindigkeit hin neu gebaut: Er findet mehr echte Überschneidungen, schlägt weit weniger falsche vor und berechnet den gesamten Index erheblich schneller neu.',
      },
      {
        title: 'Tabellenfilter können nach dem einen oder dem anderen fragen',
        text: 'In jedem Filterfeld bedeutet ein Leerzeichen weiterhin „alle diese Wörter“, ein Komma nun aber „eines davon“: <em>Ramuta, Simonič</em> findet Einträge mit einem der beiden Nachnamen, während zuvor beide zugleich gesucht wurden und nichts gefunden wurde.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: 'Die Übereinstimmungen eines Genealogen auf einen Nachnamen eingrenzen',
        text: 'Die Liste der Genealogen, mit denen Sie sich überschneiden, lässt sich auf einen einzigen Nachnamen eingrenzen. Die Zahlen grenzen sich mit ein, und Genealogen ohne Übereinstimmung bei diesem Namen fallen heraus, sodass „wer hat diesen Namen noch?“ nur ein Feld entfernt ist.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'Die Seite Quellen öffnet sich sofort',
        text: 'Die Statistiken, Beitragszahlen und Übereinstimmungszahlen hinter dem Reiter <em>Quellen</em> werden nun auf dem Server vorgehalten, statt bei jedem Besuch neu berechnet zu werden.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'Ein Benutzerhandbuch',
        text: 'Eine vollständige Anleitung zum Suchen im Index und zum Lesen der Einträge ist einen Klick entfernt — beim Fragezeichen in der oberen Leiste oder beim Link in der Fußzeile — und ist eine eigene Seite, die sich als Lesezeichen speichern und weitergeben lässt.',
      },
    ],
  },
];
