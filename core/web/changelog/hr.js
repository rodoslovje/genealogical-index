// Croatian changelog. Entries are matched to the English ones by date and
// position (mergeChangelog in lib/changelog-content.js), so keep the dates and
// the order of items inside each date identical to en.js — anything missing
// here falls back to the English original.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Lakše korištenje na mobitelima i tabletima",
        text: "Tablice s rezultatima preglednije su na malom zaslonu: datumi ostaju u jednom retku, ime i prezime ostaju na mjestu dok prstom pregledavate ostale stupce, nazivi stupaca ostaju vidljivi tijekom pomicanja, a sjena uz rub pokazuje da desno ima još sadržaja. Široke tablice na tabletu više ne gube stupce, gumbi i potvrdni okviri veći su za dodir, a polja za pretraživanje na iPhoneu više ne povećavaju stranicu.",
      },
      {
        title: "U koliko se zapisa pojavljuje prezime",
        text: "U oblaku najčešćih prezimena zadržite miš iznad prezimena i prikazat će se u koliko se zapisa pojavljuje; na mobitelu ili tabletu pritisnite ga i zadržite. Klik ili dodir i dalje pretražuje to prezime.",
      },
      {
        title: "Tablice i odjeljci rade s tipkovnicom",
        text: "Tablicu možete poredati po stupcu te otvoriti ili zatvoriti odjeljak tipkama Tab i Enter, bez miša; čitači zaslona sada najavljuju i redoslijed sortiranja te je li odjeljak otvoren.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "Nova stranica Statistika",
        text: "Kartica <strong>Statistika</strong> okuplja ukupne brojke indeksa i pokazuje kako raste: po mjesecima, u tekućoj godini, koja su stabla najviše i najbrže narasla, koja su najčešće ažurirana i koji su izvori novi. Onamo su sa stranice Izvori preseljeni i ukupni zbrojevi, grafikoni i oblak najčešćih prezimena. Poseban odjeljak ističe rodoslovce čija stabla imaju najviše zapisa povezanih s izvornim izvorima.",
      },
      {
        title: "Vrsta pretraživanja na vrhu tražilice",
        text: "Navigacijska traka sada ima jedan unos <strong>Pretraživanje</strong>; između pretraživanja <strong>Opće</strong>, <strong>Osoba</strong> i <strong>Obitelj</strong> birate na vrhu tražilice.",
      },
      {
        title: "Rast izvora kroz vrijeme",
        text: "Stranica svakog rodoslovca sada pokazuje koliko su često njegovi podaci ažurirani te grafikon rasti broja osoba, obitelji i poveznica kroz vrijeme, zasebno za obiteljsko stablo i za svaki indeks koji je pridonio.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "Vojni izvori pokazuju u kojim se rodoslovnim stablima pojavljuju",
        text: "Samostalan vojni izvor, na primjer popis boraca za sjevernu granicu ili popisi žrtava ratova, sada na svojoj stranici ima odjeljak <em>Moguća podudaranja</em> s rodoslovnim stablima u kojima se pojavljuju njegove osobe. Otvorite jedno da podudarne zapise vidite jedan uz drugi.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "AI pomoćnik daje poveznice na pronađene zapise",
        text: "Kad indeks koristite putem AI pomoćnika, on vam sada može dati poveznicu na svaki zapis koji spomene, da ga otvorite ovdje i provjerite. Odmah vidi i koji drugi rodoslovci imaju istu osobu, a roditelje, partnere i djecu osobe dohvaća u jednom koraku.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Pregledniji nesigurni datumi",
        text: "Nesigurni datumi sada su prikazani u kratkom obliku: <strong>~1850</strong> za približno, <strong>&lt;1850</strong> i <strong>&gt;1850</strong> za prije i nakon, <strong>1850–1855</strong> za raspon. Prelaskom mišem preko takvog datuma ili dodirom vidite kako ga je rodoslovac zabilježio i što znači.",
      },
      {
        title: "Male ikone reagiraju na dodir",
        text: "Male oznake uz prezime, datum ili mjesto rođenja (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) sada na zaslonu osjetljivom na dodir prikazuju pojedinosti kad ih dodirnete. Oznaka krštenja sada je uokvirena, pa više ne izgleda kao dio datuma.",
      },
      {
        title: "Pretraživanje indeksa s AI pomoćnikom",
        text: "Indeks sada možete povezati s Claudeom, Geminijem ili ChatGPT-om. Pitajte svojim riječima — <em>„tko ima Novake rođene u Ravnoj Gori prije 1850.?“</em> — a pomoćnik sam obavlja pretraživanja, prati obitelji od zapisa do zapisa i sažima što je pronašao. Kako ga povezati, objašnjavaju <a href=\"/guide#ai-assistant\">upute za korištenje</a>.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Podudaranja razvrstana po župama i mjestima groblja',
        text: 'Na stranici rodoslovca podudaranja su sada podijeljena na odjeljke: druga rodoslovna stabla, indeks Matricula, groblja i vojni izvori. Podudaranja s Matriculom navedena su po <strong>župama</strong>, a podudaranja s grobljima po <strong>mjestima</strong>, bez obzira na to tko ih je indeksirao, pa možete pregledavati jednu po jednu župu ili mjesto, gdje su zapisi jedne obitelji obično zajedno.',
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'Oznaka za krštenje koristi uobičajeni rodoslovni simbol',
        text: 'Mala oznaka uz datum rođenja koja znači da je poznat i datum krštenja sada je <strong>~</strong> — simbol koji rodoslovci koriste za krštenje — umjesto križa <strong>✝</strong>, koji po uobičajenoj uporabi znači smrt. Isto tako je zapisana i u CSV preuzimanju.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: 'Usporedba stabala poznaje iste prikaze kao i stranica sa stablom',
        text: 'Usporedba dvaju rodoslovaca sada se otvara kao leptir — istodobno s precima i potomcima podudarne osobe — a može se nacrtati kao <em>lepeza</em> ili klasično <em>stablo</em>, uz isto ograničenje generacija. Svaka osoba u svim prikazima zadržava svoju boju usporedbe.',
      },
      {
        title: 'Preuzeta usporedba nosi svoju legendu',
        text: 'Preuzimanje usporedbe stabala u obliku <strong>SVG</strong> sada ispod prikaza iscrtava i legendu boja s brojem osoba u svakoj skupini. Spremljena ili ispisana usporedba tako govori sama za sebe, i bez stranice uz nju.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'Jedna stranica s rodoslovnim stablom za sve smjerove i prikaze',
        text: 'Odvojeni prikazi predaka i potomaka postali su jedna jedina stranica <em>Stablo</em>, koja se otvara kao leptir i prikazuje oboje odjednom. Možete je ograničiti na jedan smjer, ograničiti na odabrani broj generacija i preuzeti točno ono što vidite kao SVG, CSV ili GEDCOM.',
      },
      {
        title: 'Novi prikaz lepezom',
        text: 'Lepeza crta svaku generaciju kao prsten isječaka oko ishodišne osobe, s datumima vjenčanja na pojasevima između njih — na zaslon stane znatno više ljudi nego u klasično stablo. Kada su prikazani samo preci ili samo potomci, može se zatvoriti u puni krug.',
      },
      {
        title: 'Manje lažnih podudaranja među izvorima',
        text: 'Pravila koja odlučuju jesu li dva zapisa ista osoba ponovno su ugođena na ručno provjerenim uzorcima. Proturječne godine, različiti puni datumi, nepodudarni roditelji, zamjenska imena i generacijski pomaci sada isključuju par, a groblja i matične knjige prosuđuju se po vlastitim pravilima.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: 'Stranica rodoslovca uređena je po izvorima',
        text: 'Rodoslovci koji doprinose iz više izvora — vlastitog rodoslovnog stabla, indeksa Matricula, groblja Geneanet, vojnih izvora — sada za svaki dobivaju zasebnu karticu, a svaka kartica nosi vlastite podatke i oblak prezimena.',
      },
      {
        title: 'Podaci o grobljima Geneanet po rodoslovcu',
        text: 'Ondje gdje je rodoslovac pridonio zapise o grobovima, na njegovoj se stranici sada vidi koliko ih je i karta groblja s kojih potječu.',
      },
      {
        title: 'Brojevi se čitaju prirodno na svakom jeziku',
        text: 'Brojevi u sučelju sada poprimaju gramatički oblik koji jezik doista traži, uključujući slovensku dvojinu i hrvatski paukal.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'U spomen',
        text: 'Rodoslovci koji su preminuli označeni su svijećom uz ime gdje god se ono pojavi, a na njihovoj je stranici spomen-zapis s imenom i godinama. Njihov rad ostaje u cijelosti dostupan u indeksu.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Obnovljeno podudaranje među izvorima',
        text: 'Usporedba koja pronalazi istu osobu u stablima dvaju rodoslovaca obnovljena je radi preciznosti, odziva i brzine: pronalazi više stvarnih preklapanja, predlaže znatno manje pogrešnih i mnogo brže preračunava cijeli indeks.',
      },
      {
        title: 'Filtri tablica mogu tražiti jedno ili drugo',
        text: 'U bilo kojem polju filtra razmak i dalje znači „sve ove riječi”, a zarez sada znači „bilo koju od ovih”: <em>Ramuta, Simonič</em> pronalazi zapise s bilo kojim od dvaju prezimena, dok je prije tražio oba odjednom i nije pronalazio ništa.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: 'Ograničite podudaranja rodoslovca na jedno prezime',
        text: 'Popis rodoslovaca s kojima se preklapate možete ograničiti na jedno jedino prezime. Brojevi se ograničavaju zajedno s njim, a rodoslovci bez podudaranja na tom prezimenu ispadaju, pa je pitanje „tko još ima ovo prezime?” udaljeno jedno polje.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'Stranica Izvori otvara se odmah',
        text: 'Statistika, podaci o doprinosima i brojevi podudaranja iza kartice <em>Izvori</em> sada se na poslužitelju drže pripremljenima umjesto da se pri svakom posjetu iznova izračunavaju.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'Upute za korištenje',
        text: 'Cjelovite upute za pretraživanje indeksa i čitanje zapisa udaljene su jedan klik — kod upitnika u gornjoj traci ili poveznice u podnožju — i zasebna su stranica, pa ih možete spremiti u zabilješke ili podijeliti s drugima.',
      },
    ],
  },
];
