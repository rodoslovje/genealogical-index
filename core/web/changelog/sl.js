// Slovenian changelog. Entries are matched to the English ones by date and
// position (mergeChangelog in lib/changelog-content.js), so keep the dates and
// the order of items inside each date identical to en.js — anything missing
// here falls back to the English original.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Lažja uporaba na telefonih in tablicah",
        text: "Tabele z rezultati so na majhnem zaslonu bolj pregledne: datumi ostanejo v eni vrstici, ime in priimek ostaneta na mestu, ko s prstom pregledujete druge stolpce, naslovi stolpcev ostanejo vidni med pomikanjem, senca ob robu pa pokaže, da je desno še več. Široke tabele na tablici ne izgubijo več stolpcev, gumbi in potrditvena polja so večji za dotik, iskalna polja pa na iPhonu ne povečajo več strani.",
      },
      {
        title: "V koliko zapisih se pojavi priimek",
        text: "V oblaku najpogostejših priimkov se z miško ustavite nad priimkom in prikaže se, v koliko zapisih se pojavi; na telefonu ali tablici ga pridržite. Klik ali dotik priimek še vedno poišče.",
      },
      {
        title: "Tabele in razdelki delujejo s tipkovnico",
        text: "Tabelo lahko razvrstite po stolpcu ter razdelek odprete ali zaprete s tipkama Tab in Enter, brez miške; bralniki zaslona zdaj povedo tudi vrstni red razvrščanja in ali je razdelek odprt.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "Nova stran Statistika",
        text: "Zavihek <strong>Statistika</strong> zbira skupne številke indeksa in kaže, kako raste: po mesecih, v tekočem letu, katera drevesa so najbolj in najhitreje zrasla, katera so bila najpogosteje posodobljena in kateri viri so novi. Tja so se s strani Viri preselili tudi skupni seštevki, grafi in oblak najpogostejših priimkov. Poseben razdelek izpostavi rodoslovce, katerih drevesa imajo največ zapisov povezanih z izvirnimi viri.",
      },
      {
        title: "Vrsta iskanja na vrhu iskalnika",
        text: "Navigacijska vrstica ima zdaj en sam vnos <strong>Iskanje</strong>; med iskanjem <strong>Splošno</strong>, <strong>Oseba</strong> in <strong>Družina</strong> izberete na vrhu iskalnika.",
      },
      {
        title: "Rast vira skozi čas",
        text: "Na strani vsakega rodoslovca je zdaj vidno, kako pogosto so bili njegovi podatki posodobljeni, in graf rasti števila oseb, družin in povezav skozi čas, posebej za rodovnik in za vsak indeks, ki ga je prispeval.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "Vojaški viri pokažejo, v katerih rodovnikih se pojavijo",
        text: "Samostojen vojaški vir, na primer seznam borcev za severno mejo ali seznami žrtev vojn, ima zdaj na svoji strani razdelek <em>Možna ujemanja</em> z rodovniki, v katerih se pojavijo njegove osebe. Odprite enega, da ujemajoče se zapise vidite enega ob drugem.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "AI pomočnik poda povezave do najdenih zapisov",
        text: "Kadar indeks uporabljate prek AI pomočnika, vam ta zdaj lahko da povezavo do vsakega zapisa, ki ga omeni, da ga odprete tukaj in preverite. Takoj tudi vidi, kateri drugi rodoslovci imajo isto osebo, starše, partnerje in otroke osebe pa pridobi v enem koraku.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Preglednejši negotovi datumi",
        text: "Negotovi datumi so zdaj prikazani v kratki obliki: <strong>~1850</strong> za približno, <strong>&lt;1850</strong> in <strong>&gt;1850</strong> za pred in po, <strong>1850–1855</strong> za razpon. Z miško nad takim datumom ali z dotikom nanj vidite, kako ga je zapisal rodoslovec, in kaj pomeni.",
      },
      {
        title: "Male ikone se odzovejo na dotik",
        text: "Male oznake ob priimku, datumu ali kraju rojstva (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) zdaj na zaslonu na dotik pokažejo podrobnosti, ko se jih dotaknete. Oznaka krsta je zdaj v okvirčku, da je ni več mogoče zamenjati z delom datuma.",
      },
      {
        title: "Iskanje po indeksu z AI pomočnikom",
        text: "Indeks lahko zdaj povežete s Claudom, Geminijem ali ChatGPT-jem. Vprašajte s svojimi besedami — <em>„kdo ima Novake, rojene v Ribnici pred letom 1850?“</em> — pomočnik pa sam opravi iskanja, sledi družinam od zapisa do zapisa in povzame, kaj je našel. Kako ga povežete, pojasnjujejo <a href=\"/guide#ai-assistant\">navodila za uporabo</a>.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Ujemanja, razvrščena po župnijah in krajih pokopališč',
        text: 'Na strani rodoslovca so ujemanja zdaj razdeljena na razdelke: drugi rodovniki, indeks Matricula, pokopališča in vojaški viri. Ujemanja z Matriculo so navedena po <strong>župnijah</strong>, ujemanja s pokopališči pa po <strong>krajih</strong>, ne glede na to, kdo jih je indeksiral, zato lahko pregledujete po eno župnijo ali kraj naenkrat, kjer so zapisi ene družine običajno skupaj.',
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'Oznaka za krst uporablja običajni rodoslovni simbol',
        text: 'Majhna oznaka ob datumu rojstva, ki pomeni, da je znan tudi datum krsta, je zdaj <strong>~</strong> — simbol, ki ga rodoslovci uporabljajo za krst — namesto križa <strong>✝</strong>, ki po ustaljeni rabi pomeni smrt. Enako je zapisana tudi v prenosu CSV.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: 'Primerjava dreves pozna enake prikaze kot stran z drevesom',
        text: 'Primerjava dveh rodoslovcev se zdaj odpre kot metuljček — hkrati s predniki in potomci ujemajoče se osebe — nariše pa se lahko kot <em>pahljača</em> ali klasično <em>drevo</em>, z enako omejitvijo generacij. Vsaka oseba v vseh prikazih ohrani svojo barvo primerjave.',
      },
      {
        title: 'Prenesena primerjava s seboj nosi legendo',
        text: 'Prenos primerjave dreves v obliki <strong>SVG</strong> zdaj pod prikaz izriše še barvno legendo s številom oseb v vsaki skupini. Shranjena ali natisnjena primerjava tako govori sama zase, tudi brez strani ob njej.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'Ena stran z rodovniškim drevesom za vse smeri in prikaze',
        text: 'Ločena prikaza prednikov in potomcev sta postala ena sama stran <em>Drevo</em>, ki se odpre kot metuljček in prikaže oboje hkrati. Omejite ga lahko na eno smer, omejite na izbrano število generacij in prenesete natanko to, kar vidite, kot SVG, CSV ali GEDCOM.',
      },
      {
        title: 'Nov prikaz s pahljačo',
        text: 'Pahljača nariše vsako generacijo kot obroč izsekov okrog izhodiščne osebe, z datumi porok na vmesnih pasovih — na zaslon spravi precej več ljudi kot klasično drevo. Kadar so prikazani samo predniki ali samo potomci, se lahko sklene v polni krog.',
      },
      {
        title: 'Manj napačnih ujemanj med viri',
        text: 'Pravila, ki odločajo, ali sta dva zapisa ista oseba, so bila znova umerjena na ročno pregledanih vzorcih. Nasprotujoča si leta, različni polni datumi, neujemajoči se starši, nadomestna imena in generacijski zamiki par zdaj izločijo, pokopališki in matični viri pa se presojajo po svojih pravilih.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: 'Stran rodoslovca je urejena po virih',
        text: 'Rodoslovci, ki prispevajo iz več virov — lastnega rodovniškega drevesa, indeksa Matricula, pokopališč Geneanet, vojaških virov — imajo zdaj za vsakega svoj zavihek, vsak zavihek pa svoje podatke in oblak priimkov.',
      },
      {
        title: 'Podatki o pokopališčih Geneanet po rodoslovcih',
        text: 'Kadar je rodoslovec prispeval zapise o grobovih, je na njegovi strani zdaj prikazano, koliko jih je, in zemljevid pokopališč, s katerih izvirajo.',
      },
      {
        title: 'Števila se berejo naravno v vseh jezikih',
        text: 'Števila v vmesniku zdaj privzamejo slovnično obliko, ki jo jezik dejansko zahteva, vključno s slovensko dvojino in hrvaškim paukalom.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'V spomin',
        text: 'Rodoslovci, ki so preminuli, so povsod, kjer se pojavi njihovo ime, označeni s svečko, na njihovi strani pa je spominski zapis z imenom in letnicami. Njihovo delo ostaja v indeksu v celoti na voljo.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Prenovljeno ujemanje med viri',
        text: 'Primerjava, ki poišče isto osebo v drevesih dveh rodoslovcev, je bila prenovljena glede natančnosti, priklica in hitrosti: najde več resničnih prekrivanj, predlaga bistveno manj napačnih in znatno hitreje preračuna celoten indeks.',
      },
      {
        title: 'Filtri tabel lahko vprašajo po enem ali drugem',
        text: 'V katerem koli filtrirnem polju presledek še vedno pomeni »vse te besede«, vejica pa zdaj pomeni »katero koli od teh«: <em>Ramuta, Simonič</em> najde zapise s katerim koli od obeh priimkov, prej pa je iskal oba hkrati in ni našel ničesar.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: 'Omejite ujemanja rodoslovca na en priimek',
        text: 'Seznam rodoslovcev, s katerimi se prekrivate, lahko omejite na en sam priimek. Števila se omejijo z njim, rodoslovci brez ujemanja pri tem priimku pa izpadejo, tako da je vprašanje »kdo še ima ta priimek?« oddaljeno eno polje.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'Stran Viri se odpre takoj',
        text: 'Statistika, podatki o prispevkih in števila ujemanj za zavihkom <em>Viri</em> so zdaj na strežniku pripravljeni vnaprej, namesto da bi se ob vsakem obisku izračunali znova.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'Navodila za uporabo',
        text: 'Celotna navodila za iskanje po indeksu in branje zapisov so en klik stran — pri vprašaju v zgornji vrstici ali pri povezavi v nogi — in so samostojna stran, ki jo lahko shranite med zaznamke ali delite z drugimi.',
      },
    ],
  },
];
