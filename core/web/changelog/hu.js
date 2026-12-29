// Hungarian changelog. Entries are matched to the English ones by date and
// position (mergeChangelog in lib/changelog-content.js), so keep the dates and
// the order of items inside each date identical to en.js — anything missing
// here falls back to the English original.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Kényelmesebb telefonon és táblagépen",
        text: "A találati táblázatok kis képernyőn is áttekinthetőbbek: a dátumok egy sorban maradnak, a kereszt- és vezetéknév a helyén marad, miközben a többi oszlopot lapozza, az oszlopfejlécek görgetés közben is láthatók, és a szélén megjelenő árnyék jelzi, ha jobbra még van tartalom. Táblagépen a széles táblázatok már nem veszítenek oszlopot, a gombok és jelölőnégyzetek nagyobbak, iPhone-on pedig a keresőmezők már nem nagyítják fel az oldalt.",
      },
      {
        title: "Hány bejegyzésben szerepel egy vezetéknév",
        text: "A leggyakoribb vezetéknevek felhőjében vigye az egeret egy vezetéknév fölé, és megjelenik, hány bejegyzésben szerepel; telefonon vagy táblagépen nyomja meg hosszan. Kattintásra vagy koppintásra továbbra is rákeres a vezetéknévre.",
      },
      {
        title: "Táblázatok és szakaszok billentyűzetről",
        text: "Egy táblázatot oszlop szerint rendezhet, egy szakaszt kinyithat vagy becsukhat a Tab és az Enter billentyűvel, egér nélkül; a képernyőolvasók most a rendezést és azt is bemondják, hogy egy szakasz nyitva van-e.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "Új Statisztika oldal",
        text: "A <strong>Statisztika</strong> lap összegyűjti az index összesített adatait, és megmutatja, hogyan növekszik: hónapról hónapra, a folyó évben, mely családfák nőttek a legtöbbet és a leggyorsabban, melyeket frissítették a leggyakrabban, és mely források újak. Ide kerültek át a Források oldalról az összesítések, a diagramok és a leggyakoribb vezetéknevek szófelhője is. Külön szakasz emeli ki azokat a genealógusokat, akiknek a családfáiban a legtöbb rekord kapcsolódik az eredeti forrásokhoz.",
      },
      {
        title: "Keresési típus a kereső tetején",
        text: "A navigációs sávban most egyetlen <strong>Keresés</strong> menüpont van; az <strong>Általános</strong>, <strong>Személy</strong> és <strong>Család</strong> keresés között a kereső tetején választhat.",
      },
      {
        title: "Egy forrás növekedése",
        text: "Minden genealógus oldala mostantól megmutatja, milyen gyakran frissültek az adatai, és egy grafikont arról, hogyan nőtt a személyek, családok és linkek száma az idő során, külön a családfára és minden általa beküldött indexre.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "A katonai források megmutatják, mely családfákban szerepelnek",
        text: "Egy önálló katonai forrás, például az északi határért harcolók listája vagy a háborús áldozatok listái, mostantól az oldalán <em>Lehetséges egyezések</em> szakaszt kap azokkal a családfákkal, amelyekben a személyei szerepelnek. Nyisson meg egyet, és egymás mellett láthatja az egyező rekordokat.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "Az MI-asszisztens hivatkozást ad a talált rekordokhoz",
        text: "Ha MI-asszisztensen keresztül használja az indexet, az mostantól minden általa említett rekordhoz hivatkozást adhat, így itt megnyithatja és ellenőrizheti. Azt is azonnal látja, mely más genealógusoknál szerepel ugyanaz a személy, és egy lépésben lekéri egy személy szüleit, házastársait és gyermekeit.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Könnyebben olvasható bizonytalan dátumok",
        text: "A bizonytalan dátumok mostantól rövid formában jelennek meg: <strong>~1850</strong> a körülbelülire, <strong>&lt;1850</strong> és <strong>&gt;1850</strong> az előtte és utána értékre, <strong>1850–1855</strong> az időszakra. Vigye az egeret egy ilyen dátum fölé, vagy érintse meg, és láthatja, hogyan rögzítette a családfakutató, és mit jelent.",
      },
      {
        title: "Érintésre nyíló kis ikonok",
        text: "A vezetéknév, a születési dátum vagy hely melletti kis jelek (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) mostantól érintőképernyőn megérintve is megmutatják a részleteket. A keresztelés jele most keretben jelenik meg, így nem tűnik a dátum részének.",
      },
      {
        title: "Kérje meg egy MI-asszisztenst, hogy keressen az indexben",
        text: "Az index mostantól összekapcsolható a Claude, a Gemini vagy a ChatGPT szolgáltatással. Kérdezzen saját szavaival — <em>„kinél vannak 1850 előtt Ribnicán született Novakok?”</em> —, az asszisztens pedig elvégzi a kereséseket, rekordról rekordra követi a családokat, és összefoglalja, mit talált. A csatlakoztatás módját a <a href=\"/guide#ai-assistant\">felhasználói kézikönyv</a> ismerteti.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Egyezések plébánia és temetőhely szerint csoportosítva',
        text: 'A genealógusok oldalán az egyezések most szakaszokra oszlanak: más családfák, a Matricula-index, temetők és katonai források. A Matricula-egyezések <strong>plébániánként</strong>, a temetői egyezések <strong>településenként</strong> szerepelnek, függetlenül attól, ki indexelte őket, így egyszerre egy plébániát vagy települést tekinthet át, ahol egy család bejegyzései általában együtt vannak.',
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'A keresztelés jele a szokásos genealógiai szimbólumot használja',
        text: 'A születési dátum melletti kis jel, amely ismert keresztelési dátumra utal, most <strong>~</strong> — a genealógusok által a kereszteléshez használt szimbólum — a <strong>✝</strong> kereszt helyett, amely a hagyomány szerint a halált jelöli. A CSV-letöltésben ugyanígy szerepel.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: 'A fák összehasonlítása ugyanazokat a rajzokat kínálja, mint a családfa oldal',
        text: 'Két családfakutató összehasonlítása mostantól homokóra nézetben nyílik meg — egyszerre az egyező személy őseivel és leszármazottaival —, és megrajzolható <em>legyezőként</em> vagy klasszikus <em>faként</em>, ugyanazzal a generációs korláttal. Minden személy mindegyik rajzon megtartja az összehasonlítási színét.',
      },
      {
        title: 'A letöltött összehasonlítás viszi magával a jelmagyarázatot',
        text: 'A fák összehasonlításának <strong>SVG</strong>-letöltése mostantól a rajz alá is kiírja a színek jelmagyarázatát, csoportonkénti darabszámmal. Az elmentett vagy kinyomtatott összehasonlítás így önmagában is érthető, az oldal nélkül.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'Egyetlen családfa oldal minden irányhoz és rajzhoz',
        text: 'Az ősök és a leszármazottak külön nézetéből egyetlen <em>Fa</em> oldal lett, amely homokóraként nyílik meg, és egyszerre mutatja mindkettőt. Leszűkíthető egyetlen irányra, korlátozható a kiválasztott számú generációra, és pontosan az tölthető le SVG, CSV vagy GEDCOM formátumban, ami látható.',
      },
      {
        title: 'Új legyező nézet',
        text: 'A legyező minden generációt cikkelyek gyűrűjeként rajzol meg a kiindulási személy köré, a köztük lévő sávokon a házassági dátumokkal — sokkal több ember fér a képernyőre, mint egy klasszikus fára. Ha csak az ősök vagy csak a leszármazottak láthatók, teljes körré zárható.',
      },
      {
        title: 'Kevesebb téves egyezés a források között',
        text: 'A szabályokat, amelyek eldöntik, hogy két bejegyzés ugyanaz a személy-e, kézzel ellenőrzött mintákon hangolták újra. Az egymásnak ellentmondó évek, az eltérő teljes dátumok, a nem egyező szülők, a helykitöltő nevek és a generációs csúszások mostantól kizárnak egy párt, a temetői és az anyakönyvi forrásokat pedig saját szabályok szerint ítéli meg a rendszer.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: 'A családfakutató oldala források szerint rendezett',
        text: 'Azok a családfakutatók, akik több forrásból is hozzájárulnak — saját családfájukból, a Matricula indexből, a Geneanet temetőkből, katonai forrásokból —, mostantól mindegyikhez külön fület kapnak, és minden fül a saját adatait és névfelhőjét hordozza.',
      },
      {
        title: 'Geneanet temetői adatok családfakutatónként',
        text: 'Ahol egy családfakutató sírbejegyzésekkel járult hozzá, az oldalán mostantól látszik, hány van belőlük, és térképen is megjelennek a temetők, ahonnan származnak.',
      },
      {
        title: 'A számok minden nyelven természetesen olvashatók',
        text: 'A felület számai mostantól azt a nyelvtani alakot veszik fel, amelyet az adott nyelv valóban megkíván, beleértve a szlovén kettes számot és a horvát paukált is.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'In memoriam',
        text: 'Az elhunyt családfakutatók nevét mindenütt gyertya jelöli, ahol csak megjelenik, az oldalukon pedig emlékező szövegdoboz áll a nevükkel és évszámaikkal. Munkájuk teljes egészében elérhető marad az indexben.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Megújult a források közötti egyeztetés',
        text: 'Az az összevetés, amely két családfakutató fájában megtalálja ugyanazt a személyt, a pontosság, a teljesség és a sebesség jegyében épült újra: több valódi átfedést talál, jóval kevesebb hibásat javasol, és sokkal gyorsabban számolja újra a teljes indexet.',
      },
      {
        title: 'A táblázatszűrők rákérdezhetnek az egyikre vagy a másikra',
        text: 'Bármelyik szűrőmezőben a szóköz továbbra is azt jelenti, hogy „mindezek a szavak”, a vessző viszont mostantól azt, hogy „bármelyik ezek közül”: a <em>Ramuta, Simonič</em> mindkét vezetéknév bármelyikét tartalmazó bejegyzéseket megtalálja, míg korábban egyszerre kereste mindkettőt, és nem talált semmit.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: 'Egy családfakutató egyezéseinek leszűkítése egyetlen vezetéknévre',
        text: 'Azoknak a családfakutatóknak a listája, akikkel átfedésben van, leszűkíthető egyetlen vezetéknévre. A számok is vele együtt szűkülnek, és kiesnek azok a családfakutatók, akiknél nincs egyezés arra a névre, így a „ki másnak van még ez a neve?” kérdés egyetlen mezőnyire van.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'A Források oldal azonnal megnyílik',
        text: 'A <em>Források</em> fül mögötti statisztikák, hozzájárulási adatok és egyezésszámok mostantól előkészítve állnak a kiszolgálón ahelyett, hogy minden látogatáskor újraszámolódnának.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'Felhasználói kézikönyv',
        text: 'Az index kereséséhez és a bejegyzések olvasásához készült teljes útmutató egyetlen kattintásra van — a felső sáv kérdőjelénél vagy a lábléc hivatkozásánál —, és önálló oldal, így könyvjelzőzhető és megosztható.',
      },
    ],
  },
];
