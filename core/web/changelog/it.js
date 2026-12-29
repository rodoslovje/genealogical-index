// Italian changelog. Entries are matched to the English ones by date and
// position (mergeChangelog in lib/changelog-content.js), so keep the dates and
// the order of items inside each date identical to en.js — anything missing
// here falls back to the English original.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Più comodo su telefoni e tablet",
        text: "Le tabelle dei risultati sono più leggibili su uno schermo piccolo: le date restano su una riga, nome e cognome restano fermi mentre scorrete le altre colonne, le intestazioni restano visibili durante lo scorrimento e un'ombra sul bordo indica che a destra c'è altro. Sul tablet le tabelle larghe non perdono più colonne, pulsanti e caselle di controllo sono più grandi da toccare e su iPhone i campi di ricerca non ingrandiscono più la pagina.",
      },
      {
        title: "In quanti record compare un cognome",
        text: "Nella nuvola dei cognomi più frequenti, passate con il mouse su un cognome per vedere in quanti record compare; su telefono o tablet, tenetelo premuto. Un clic o un tocco continua a cercare il cognome.",
      },
      {
        title: "Tabelle e sezioni utilizzabili da tastiera",
        text: "Ordinate una tabella per colonna, o aprite e chiudete una sezione, con i tasti Tab e Invio invece del mouse; gli screen reader ora annunciano anche l'ordinamento e se una sezione è aperta.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "Una nuova pagina Statistiche",
        text: "La scheda <strong>Statistiche</strong> raccoglie i dati complessivi dell'indice e mostra come cresce: mese per mese, nell'anno in corso, quali alberi sono cresciuti di più e più rapidamente, quali sono stati aggiornati più spesso e quali fonti sono nuove. Vi sono stati spostati dalla pagina Fonti anche i totali, i grafici e la nuvola dei cognomi più frequenti. Una sezione a parte mette in evidenza i genealogisti i cui alberi collegano più record alle fonti originali.",
      },
      {
        title: "Tipo di ricerca in cima al pannello di ricerca",
        text: "La barra di navigazione ha ora un'unica voce <strong>Ricerca</strong>; la ricerca <strong>Generale</strong>, <strong>Persona</strong> o <strong>Famiglia</strong> si sceglie in cima al pannello di ricerca.",
      },
      {
        title: "Come è cresciuta una fonte",
        text: "La pagina di ogni genealogista mostra ora quanto spesso i suoi dati sono stati aggiornati e un grafico della crescita di persone, famiglie e link nel tempo, separatamente per l'albero genealogico e per ogni indice che ha contribuito.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "Le fonti militari mostrano in quali alberi compaiono",
        text: "Una fonte militare autonoma, come l'elenco dei combattenti per il confine settentrionale o gli elenchi delle vittime di guerra, ha ora nella sua pagina la sezione <em>Possibili corrispondenze</em> con gli alberi genealogici in cui compaiono le sue persone. Apritene uno per vedere i record corrispondenti fianco a fianco.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "L'assistente IA fornisce i link ai record trovati",
        text: "Quando usate l'indice tramite un assistente IA, ora può darvi un link a ogni record che cita, così potete aprirlo qui e verificarlo. Vede inoltre subito quali altri genealogisti hanno la stessa persona e recupera genitori, partner e figli di una persona in un solo passaggio.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Date incerte più leggibili",
        text: "Le date incerte sono ora mostrate in forma breve: <strong>~1850</strong> per circa, <strong>&lt;1850</strong> e <strong>&gt;1850</strong> per prima e dopo, <strong>1850–1855</strong> per un intervallo. Passando con il mouse su una di queste date, o toccandola, la si vede come l'ha registrata il genealogista, con il suo significato.",
      },
      {
        title: "Icone piccole toccabili",
        text: "I piccoli segni accanto a cognome, data o luogo di nascita (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) ora mostrano i dettagli anche toccandoli su uno schermo touch. Il segno del battesimo è ora incorniciato, così non sembra più parte della data.",
      },
      {
        title: "Chiedete a un assistente IA di cercare nell'indice",
        text: "L'indice può ora essere collegato a Claude, Gemini o ChatGPT. Chiedete con parole vostre — <em>“chi ha dei Novak nati a Ribnica prima del 1850?”</em> — e l'assistente esegue le ricerche, segue le famiglie da un record all'altro e riassume ciò che ha trovato. La <a href=\"/guide#ai-assistant\">guida utente</a> spiega come collegarlo.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Corrispondenze raggruppate per parrocchia e luogo del cimitero',
        text: "Nella pagina di un genealogista le corrispondenze sono ora divise in sezioni: altri alberi genealogici, l'indice Matricula, i cimiteri e le fonti militari. Le corrispondenze con Matricula sono elencate per <strong>parrocchia</strong> e quelle con i cimiteri per <strong>luogo</strong>, chiunque le abbia indicizzate, così potete esaminare una parrocchia o un luogo alla volta, dove i record di una famiglia si trovano di solito insieme.",
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'Il segno del battesimo usa il simbolo genealogico consueto',
        text: 'Il piccolo segno accanto alla data di nascita che indica una data di battesimo nota è ora <strong>~</strong> — il simbolo che i genealogisti usano per il battesimo — invece della croce <strong>✝</strong>, che per convenzione indica la morte. Compare allo stesso modo nel download CSV.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: "Il confronto degli alberi usa gli stessi grafici della pagina dell'albero",
        text: 'Il confronto fra due genealogisti si apre ora come una clessidra — con gli antenati e i discendenti della persona corrispondente insieme — e può essere disegnato come <em>ventaglio</em> o come <em>albero</em> classico, con lo stesso limite di generazioni. Ogni persona mantiene il proprio colore di confronto in tutti i grafici.',
      },
      {
        title: 'Il confronto scaricato porta con sé la legenda',
        text: 'Il download in <strong>SVG</strong> di un confronto fra alberi disegna ora la legenda dei colori sotto il grafico, con il numero di persone per ogni gruppo. Un confronto salvato o stampato si spiega così da solo, anche senza la pagina accanto.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'Una sola pagina dell’albero per ogni direzione e ogni grafico',
        text: 'Le viste separate di antenati e discendenti sono diventate un’unica pagina <em>Albero</em>, che si apre come clessidra e mostra entrambi insieme. Si può restringere a una sola direzione, limitare a un numero scelto di generazioni e scaricare esattamente ciò che si vede come SVG, CSV o GEDCOM.',
      },
      {
        title: 'Un nuovo grafico a ventaglio',
        text: 'Il ventaglio disegna ogni generazione come un anello di spicchi attorno alla persona di partenza, con le date di matrimonio sulle fasce intermedie: sullo schermo entrano molte più persone di quante ne contenga un albero classico. Mostrando solo gli antenati o solo i discendenti, può chiudersi in un cerchio completo.',
      },
      {
        title: 'Meno corrispondenze errate fra le fonti',
        text: 'Le regole che decidono se due record sono la stessa persona sono state ritarate su campioni verificati a mano. Anni contraddittori, date complete discordanti, genitori non corrispondenti, nomi segnaposto e scarti di generazione ora escludono una coppia, e le fonti cimiteriali e i registri parrocchiali sono giudicati con regole proprie.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: 'La pagina di un genealogista è organizzata per fonte',
        text: 'I genealogisti che contribuiscono da più fonti — il proprio albero genealogico, l’indice Matricula, i cimiteri Geneanet, le fonti militari — hanno ora una scheda per ciascuna, e ogni scheda porta i propri dati e la propria nuvola di cognomi.',
      },
      {
        title: 'Dati sui cimiteri Geneanet per genealogista',
        text: 'Dove un genealogista ha contribuito con registrazioni di sepolture, la sua pagina mostra ora quante sono e mappa i cimiteri da cui provengono.',
      },
      {
        title: 'I numeri si leggono in modo naturale in ogni lingua',
        text: 'I numeri nell’interfaccia assumono ora la forma grammaticale che la lingua richiede davvero, compresi il duale sloveno e il paucale croato.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'In memoriam',
        text: 'I genealogisti scomparsi sono contrassegnati da una candela accanto al nome ovunque esso compaia, e la loro pagina porta un riquadro commemorativo con il nome e gli anni. Il loro lavoro resta pienamente disponibile nell’indice.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Rinnovato il confronto fra le fonti',
        text: 'Il confronto che individua la stessa persona negli alberi di due genealogisti è stato ricostruito per precisione, completezza e velocità: trova più sovrapposizioni reali, ne propone molte meno sbagliate e ricalcola l’intero indice assai più rapidamente.',
      },
      {
        title: 'I filtri delle tabelle possono chiedere l’uno o l’altro',
        text: 'In qualsiasi campo di filtro uno spazio significa ancora «tutte queste parole», ma una virgola significa ora «una qualsiasi di queste»: <em>Ramuta, Simonič</em> trova i record con l’uno o l’altro cognome, mentre prima li cercava entrambi insieme e non trovava nulla.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: 'Restringere a un cognome le corrispondenze di un genealogista',
        text: 'L’elenco dei genealogisti con cui ci si sovrappone può essere ristretto a un solo cognome. I conteggi si restringono con esso e i genealogisti senza corrispondenze su quel cognome scompaiono, così «chi altro ha questo cognome?» dista un campo.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'La pagina Fonti si apre all’istante',
        text: 'Le statistiche, i dati sui contributi e i conteggi delle corrispondenze dietro la scheda <em>Fonti</em> sono ora tenuti pronti sul server invece di essere ricalcolati a ogni visita.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'Una guida utente',
        text: 'Una guida completa alla ricerca nell’indice e alla lettura dei record dista un clic — dal punto interrogativo nella barra superiore o dal collegamento a piè di pagina — ed è una pagina a sé, quindi può essere aggiunta ai segnalibri e condivisa.',
      },
    ],
  },
];
