// User-facing changelog: new features and functionality changes only — never
// individual bug fixes, refactors, infrastructure work, or per-site
// configuration, which concerns whoever runs an installation rather than
// anyone reading one. Newest first, grouped by the date the change shipped
// (the footer's "Version" is that same build date, so a reader can tell what
// their build already has).
//
// One file per language under this directory, lazy-loaded by ../page-lang.js
// (and read at build time by the changelog plugin in vite.config.shared.js) so
// none of it weighs on the app's initial load. English is the fallback for any
// locale that hasn't caught up: a missing file falls back whole, and a date
// this file has but a translation lacks falls back entry by entry, so a new
// release always shows even before it has been translated.
//
// `title` is the headline, `text` the 1-3 sentence explanation. Both may carry
// simple inline HTML (<em>, <strong>, <a>) — the content is ours, so it is
// inserted as written rather than escaped.

export default [
  {
    date: '2026-12-29',
    items: [
      {
        title: "Easier to use on phones and tablets",
        text: "Result tables are easier to read on a small screen: dates stay on one line, the name and surname stay in place while you swipe through the other columns, the column headings stay visible as you scroll, and a shadow at the edge shows when there is more to the right. Wide tables no longer lose columns on a tablet, buttons and checkboxes are bigger to tap, and the search fields no longer zoom the page on an iPhone.",
      },
      {
        title: "How many records carry a surname",
        text: "In the cloud of the most common surnames, hover over a surname to see how many records carry it; on a phone or tablet, press and hold it. A click or tap still searches for the surname.",
      },
      {
        title: "Tables and sections work from the keyboard",
        text: "Sort a table by a column, or open and close a section, with the Tab and Enter keys instead of the mouse; screen readers now also announce the sort order and whether a section is open.",
      },
    ],
  },
  {
    date: '2026-12-27',
    items: [
      {
        title: "A new Statistics page",
        text: "The <strong>Statistics</strong> tab gathers the overall figures of the index and shows how it grows: month by month, in the current year, which trees grew the most and the fastest, which were updated most often and which sources are new. The totals, charts and the cloud of the most common surnames have moved there from the Sources page. A separate section highlights the genealogists whose trees link the most records to their original sources.",
      },
      {
        title: "Search types at the top of the search panel",
        text: "The navigation bar now has a single <strong>Search</strong> entry; you choose between a <strong>General</strong>, <strong>Person</strong> or <strong>Family</strong> search at the top of the search panel.",
      },
      {
        title: "See how a source has grown",
        text: "Every genealogist's page now shows how often their data has been updated and a chart of how their persons, families and links have grown over time, separately for the family tree and for each index they contributed.",
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        title: "Military sources show which family trees they appear in",
        text: "A military source published on its own, such as the list of fighters for the northern border or the lists of war casualties, now has a <em>Possible matches</em> section on its page, listing the family trees its people appear in. Open one to see the matching records side by side.",
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        title: "The AI assistant links to the records it finds",
        text: "When you use the index through an AI assistant, it can now give you a link to every record it mentions, so you can open it here and check it. It also sees at once which other genealogists have the same person, and fetches a person's parents, partners and children in a single step.",
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        title: "Easier-to-read uncertain dates",
        text: "Uncertain dates are now shown in a short form: <strong>~1850</strong> for about, <strong>&lt;1850</strong> and <strong>&gt;1850</strong> for before and after, <strong>1850–1855</strong> for a range. Hover over such a date, or tap it, to see it exactly as the genealogist recorded it and what it means.",
      },
      {
        title: "Tap the small icons on phones",
        text: "The small marks next to a surname, birth date or place (🏷, <span class=\"row-icon-badge\">~</span>, 🗒) can now be tapped on a touch screen to show their details. The baptism mark is now boxed, so it no longer looks like part of the date.",
      },
      {
        title: "Ask an AI assistant to search the index",
        text: "The index can now be connected to Claude, Gemini or ChatGPT. Ask in your own words — <em>\"who has Novaks born in Ribnica before 1850?\"</em> — and the assistant runs the searches, follows families from record to record and sums up what it found. The <a href=\"/guide#ai-assistant\">user guide</a> explains how to connect it.",
      },
    ],
  },
  {
    date: '2026-10-15',
    items: [
      {
        title: 'Matches grouped by parish and cemetery place',
        text: "On a genealogist's page, matches are now split into sections: other family trees, the Matricula index, cemeteries and military records. Matricula matches are listed by <strong>parish</strong> and cemetery matches by <strong>place</strong>, whoever indexed them, so you can review one parish or place at a time, where a family's records usually sit together.",
      },
    ],
  },
  {
    date: '2026-09-27',
    items: [
      {
        title: 'The baptism mark uses the usual genealogical symbol',
        text: 'The small mark next to a date of birth that signals a known baptism date is now <strong>~</strong>, the symbol genealogists use for a baptism, instead of the cross <strong>✝</strong>, which by convention stands for a death. It appears the same way in the CSV download.',
      },
    ],
  },
  {
    date: '2026-09-16',
    items: [
      {
        title: 'The tree comparison draws the same charts as the tree page',
        text: 'Comparing two genealogists now opens as a bowtie — the ancestors and the descendants of the matched person at once — and can be drawn as a <em>fan</em> or as a classic <em>tree</em>, with the same generation limit. Every person keeps its comparison colour in all of them.',
      },
      {
        title: 'The downloaded comparison carries its legend',
        text: 'The <strong>SVG</strong> download of a tree comparison now prints the colour key under the chart, with the count for each group. A saved or printed comparison explains itself, without the page beside it.',
      },
    ],
  },
  {
    date: '2026-09-15',
    items: [
      {
        title: 'One family tree page for every direction and chart',
        text: 'The separate ancestors and descendants views have become a single <em>Tree</em> page that opens as a bowtie, showing both at once. You can narrow it to one direction, limit it to a chosen number of generations, and download exactly what you see as SVG, CSV or GEDCOM.',
      },
      {
        title: 'A new fan chart',
        text: 'The fan draws each generation as a ring of wedges around the focus person, with the marriage dates on the bands between them — many more people on screen than a classic tree fits. Showing ancestors or descendants alone, it can be closed into a full circle.',
      },
      {
        title: 'Fewer false matches between sources',
        text: 'The rules that decide whether two records are the same person were re-tuned against hand-checked samples. Contradicting years, differing full dates, mismatched parents, placeholder names and generation slips now rule a pair out, and cemetery and parish-register sources are judged by rules of their own.',
      },
    ],
  },
  {
    date: '2026-09-08',
    items: [
      {
        title: "A genealogist's page is organised by source",
        text: 'Genealogists who contribute from more than one place — their own family tree, the Matricula index, Geneanet cemeteries, military records — now get a tab for each, and every tab carries its own figures and surname cloud.',
      },
      {
        title: 'Geneanet cemetery figures per genealogist',
        text: 'Where a genealogist has contributed grave records, their page now shows how many there are and maps the cemeteries they come from.',
      },
      {
        title: 'Counts read naturally in every language',
        text: 'Numbers in the interface now take the grammatical form the language actually calls for, including the Slovenian dual and the Croatian paucal.',
      },
    ],
  },
  {
    date: '2026-08-28',
    items: [
      {
        title: 'In memoriam',
        text: 'Genealogists who have passed away are marked with a candle next to their name wherever it appears, and their page carries a memorial panel with their name and years. Their work stays fully available in the index.',
      },
    ],
  },
  {
    date: '2026-08-20',
    items: [
      {
        title: 'Matching between sources overhauled',
        text: "The comparison that finds the same person in two genealogists' trees was rebuilt for precision, recall and speed: it finds more genuine overlaps, proposes far fewer wrong ones, and recomputes the whole index far faster.",
      },
      {
        title: 'Table filters can ask for either of two things',
        text: 'In any filter field a space still means "all of these words", but a comma now means "any of these": <em>Ramuta, Simonič</em> finds records carrying either surname, where before it looked for both at once and found nothing.',
      },
    ],
  },
  {
    date: '2026-08-19',
    items: [
      {
        title: "Narrow a genealogist's matches to one surname",
        text: 'The list of genealogists you overlap with can be scoped to a single surname. The counts re-scope with it and genealogists with no match on that surname drop out, so "who else has this surname?" is one field away.',
      },
    ],
  },
  {
    date: '2026-08-09',
    items: [
      {
        title: 'The Sources page opens instantly',
        text: 'The statistics, contribution figures and match counts behind the <em>Sources</em> tab are now kept warm on the server instead of being rebuilt on every visit.',
      },
    ],
  },
  {
    date: '2026-06-25',
    items: [
      {
        title: 'A User Guide',
        text: 'A full guide to searching and reading the index is a click away from the question mark in the top bar, or from the link in the footer — and is a page of its own, so it can be bookmarked and shared.',
      },
    ],
  },
];
