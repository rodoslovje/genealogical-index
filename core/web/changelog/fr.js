// French changelog. Entries are matched to the English ones by date and
// position (mergeChangelog in lib/changelog-content.js), so keep the dates and
// the order of items inside each date identical to en.js — anything missing
// here falls back to the English original.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Plus pratique sur téléphone et tablette",
        text: "Les tableaux de résultats sont plus lisibles sur un petit écran : les dates restent sur une ligne, le prénom et le nom restent en place pendant que vous faites défiler les autres colonnes, les en-têtes restent visibles pendant le défilement, et une ombre au bord indique qu'il y a encore du contenu à droite. Sur tablette, les tableaux larges ne perdent plus de colonnes, les boutons et cases à cocher sont plus faciles à toucher, et les champs de recherche ne zooment plus la page sur iPhone.",
      },
      {
        title: "Dans combien d'enregistrements figure un nom",
        text: "Dans le nuage des noms les plus fréquents, survolez un nom avec la souris pour voir dans combien d'enregistrements il figure ; sur un téléphone ou une tablette, appuyez longuement dessus. Un clic ou un appui court lance toujours la recherche du nom.",
      },
      {
        title: "Tableaux et sections utilisables au clavier",
        text: "Triez un tableau par colonne, ou ouvrez et fermez une section, avec les touches Tab et Entrée au lieu de la souris ; les lecteurs d'écran annoncent désormais aussi l'ordre de tri et si une section est ouverte.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "Une nouvelle page Statistiques",
        text: "L'onglet <strong>Statistiques</strong> rassemble les chiffres globaux de l'index et montre sa croissance : mois par mois, dans l'année en cours, quels arbres ont le plus et le plus vite grandi, lesquels ont été mis à jour le plus souvent et quelles sources sont nouvelles. Les totaux, les graphiques et le nuage des noms les plus fréquents y ont été déplacés depuis la page Sources. Une section à part met en avant les généalogistes dont les arbres relient le plus d'enregistrements à leurs sources originales.",
      },
      {
        title: "Type de recherche en haut du panneau de recherche",
        text: "La barre de navigation n'a plus qu'une entrée <strong>Recherche</strong> ; vous choisissez entre une recherche <strong>Général</strong>, <strong>Personne</strong> ou <strong>Famille</strong> en haut du panneau de recherche.",
      },
      {
        title: "L'évolution d'une source",
        text: "La page de chaque généalogiste montre désormais à quelle fréquence ses données ont été mises à jour et un graphique de la croissance de ses personnes, familles et liens au fil du temps, séparément pour l'arbre généalogique et pour chaque index fourni.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "Les sources militaires montrent dans quels arbres elles figurent",
        text: "Une source militaire publiée à part, comme la liste des combattants pour la frontière nord ou les listes de victimes de guerre, a désormais sur sa page une section <em>Correspondances possibles</em> avec les arbres généalogiques où figurent ses personnes. Ouvrez-en un pour voir les fiches correspondantes côte à côte.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "L'assistant IA donne le lien des enregistrements trouvés",
        text: "Lorsque vous utilisez l'index via un assistant IA, il peut désormais vous donner un lien vers chaque enregistrement qu'il cite, pour l'ouvrir ici et le vérifier. Il voit aussi d'emblée quels autres généalogistes ont la même personne, et récupère les parents, conjoints et enfants d'une personne en une seule étape.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Dates incertaines plus lisibles",
        text: "Les dates incertaines sont désormais affichées sous une forme abrégée : <strong>~1850</strong> pour environ, <strong>&lt;1850</strong> et <strong>&gt;1850</strong> pour avant et après, <strong>1850–1855</strong> pour un intervalle. Survolez une telle date, ou touchez-la, pour la voir telle que le généalogiste l'a enregistrée et ce qu'elle signifie.",
      },
      {
        title: "Petites icônes à toucher",
        text: "Les petites marques à côté du nom, de la date ou du lieu de naissance (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) affichent désormais leurs détails d'un simple toucher sur un écran tactile. La marque du baptême est maintenant encadrée et ne se confond plus avec la date.",
      },
      {
        title: "Faites chercher l'index par un assistant IA",
        text: "L'index peut désormais être relié à Claude, Gemini ou ChatGPT. Posez votre question avec vos mots — <em>« qui a des Novak nés à Ribnica avant 1850 ? »</em> — et l'assistant lance les recherches, suit les familles d'un enregistrement à l'autre et résume ce qu'il a trouvé. Le <a href=\"/guide#ai-assistant\">guide d'utilisation</a> explique comment le connecter.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Correspondances regroupées par paroisse et lieu de cimetière',
        text: "Sur la page d'un généalogiste, les correspondances sont désormais réparties en sections : les autres arbres généalogiques, l'index Matricula, les cimetières et les sources militaires. Les correspondances Matricula sont listées par <strong>paroisse</strong> et celles des cimetières par <strong>lieu</strong>, quelle que soit la personne qui les a indexées, ce qui permet d'examiner une paroisse ou un lieu à la fois, là où les actes d'une famille se trouvent généralement ensemble.",
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'La marque de baptême utilise le symbole généalogique habituel',
        text: 'La petite marque à côté de la date de naissance qui signale une date de baptême connue est désormais <strong>~</strong> — le symbole que les généalogistes emploient pour un baptême — au lieu de la croix <strong>✝</strong>, qui désigne par convention le décès. Elle apparaît de la même façon dans le téléchargement CSV.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: 'La comparaison d’arbres propose les mêmes graphiques que la page de l’arbre',
        text: 'La comparaison de deux généalogistes s’ouvre désormais en sablier — les ascendants et les descendants de la personne correspondante à la fois — et peut être dessinée en <em>éventail</em> ou en <em>arbre</em> classique, avec la même limite de générations. Chaque personne conserve sa couleur de comparaison dans tous les graphiques.',
      },
      {
        title: 'La comparaison téléchargée emporte sa légende',
        text: 'Le téléchargement <strong>SVG</strong> d’une comparaison d’arbres dessine désormais la légende des couleurs sous le graphique, avec le nombre de personnes par groupe. Une comparaison enregistrée ou imprimée se comprend ainsi d’elle-même, sans la page à côté.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'Une seule page d’arbre pour toutes les directions et tous les graphiques',
        text: 'Les vues séparées des ascendants et des descendants sont devenues une unique page <em>Arbre</em>, qui s’ouvre en sablier et montre les deux à la fois. Vous pouvez la restreindre à une seule direction, la limiter à un nombre choisi de générations et télécharger exactement ce que vous voyez en SVG, CSV ou GEDCOM.',
      },
      {
        title: 'Un nouveau graphique en éventail',
        text: 'L’éventail dessine chaque génération comme un anneau de secteurs autour de la personne de départ, avec les dates de mariage sur les bandes intermédiaires — bien plus de personnes à l’écran qu’un arbre classique n’en contient. Lorsque seuls les ascendants ou les descendants sont affichés, il peut se refermer en cercle complet.',
      },
      {
        title: 'Moins de fausses correspondances entre les sources',
        text: 'Les règles qui décident si deux enregistrements désignent la même personne ont été réétalonnées sur des échantillons vérifiés à la main. Des années contradictoires, des dates complètes divergentes, des parents discordants, des noms de remplacement et des décalages de génération écartent désormais une paire, et les sources de cimetières et les registres paroissiaux sont jugés selon des règles qui leur sont propres.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: 'La page d’un généalogiste est organisée par source',
        text: 'Les généalogistes qui contribuent depuis plusieurs sources — leur propre arbre généalogique, l’index Matricula, les cimetières Geneanet, les sources militaires — disposent maintenant d’un onglet pour chacune, et chaque onglet porte ses propres chiffres et son propre nuage de noms.',
      },
      {
        title: 'Chiffres des cimetières Geneanet par généalogiste',
        text: 'Lorsqu’un généalogiste a contribué des relevés de sépultures, sa page indique désormais combien il y en a et cartographie les cimetières dont elles proviennent.',
      },
      {
        title: 'Les nombres se lisent naturellement dans chaque langue',
        text: 'Les nombres de l’interface prennent maintenant la forme grammaticale que la langue exige réellement, y compris le duel slovène et le paucal croate.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'In memoriam',
        text: 'Les généalogistes disparus sont signalés par une bougie à côté de leur nom partout où il apparaît, et leur page porte un encart commémoratif avec leur nom et leurs années. Leur travail reste pleinement disponible dans l’index.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Refonte de la mise en correspondance entre sources',
        text: 'La comparaison qui retrouve la même personne dans les arbres de deux généalogistes a été reconstruite pour la précision, le rappel et la vitesse : elle trouve davantage de recoupements réels, en propose beaucoup moins de faux et recalcule l’index entier bien plus vite.',
      },
      {
        title: 'Les filtres de tableau peuvent demander l’un ou l’autre',
        text: 'Dans n’importe quel champ de filtre, une espace signifie toujours « tous ces mots », mais une virgule signifie désormais « l’un quelconque de ceux-ci » : <em>Ramuta, Simonič</em> trouve les enregistrements portant l’un ou l’autre nom, là où auparavant les deux étaient cherchés ensemble et rien n’était trouvé.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: 'Restreindre à un seul nom les correspondances d’un généalogiste',
        text: 'La liste des généalogistes avec lesquels vous vous recoupez peut être restreinte à un seul nom de famille. Les compteurs se restreignent avec elle et les généalogistes sans correspondance sur ce nom disparaissent : « qui d’autre a ce nom ? » ne demande qu’un champ.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'La page Sources s’ouvre instantanément',
        text: 'Les statistiques, les chiffres de contribution et les compteurs de correspondances derrière l’onglet <em>Sources</em> sont désormais tenus prêts sur le serveur au lieu d’être recalculés à chaque visite.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'Un guide d’utilisation',
        text: 'Un guide complet pour chercher dans l’index et lire les enregistrements est à un clic — depuis le point d’interrogation de la barre supérieure ou le lien en pied de page — et constitue une page à part entière, que l’on peut mettre en favori et partager.',
      },
    ],
  },
];
