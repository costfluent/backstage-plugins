/**
 * The card's German text, every key of the English messages. A plain object, because typing it
 * through the translation ref would make the ref's type depend on itself and lose its placeholders.
 */
const de = {
  'card.title': 'Kosten',
  'card.lastDays': 'Letzte 30 Tage, bis {{end}}',
  'card.reportWindow': '{{start}} bis {{end}}',
  'card.link': 'In Costfluent öffnen',
  'total.label': 'Summe',
  'total.byCurrency': 'In mehreren Währungen',
  'change.label': 'Veränderung',
  'change.against': 'gegenüber {{start}} bis {{end}}',
  'change.none': 'Keine früheren Kosten zum Vergleich',
  'change.through':
    'Verglichen bis {{date}}, dem letzten Tag, dessen Kosten vollständig sind',
  dataThrough: 'Daten bis {{date}}',
  'chart.title': 'Tägliche Kosten',
  'chart.summary':
    'Tägliche Kosten über {{days}} Tage, am höchsten {{high}} am {{date}}',
  'chart.day': 'Tag',
  'chart.cost': 'Kosten',
  'chart.arriving': '(trifft noch ein)',
  'models.title': 'KI-Modelle mit Veränderung',
  'models.model': 'Modell',
  'models.change': 'Veränderung',
  'unitCost.title': 'Stückkosten',
  'unitCost.value': '{{amount}} je {{scale}} {{unit}}',
  'owner.title': 'Zuständig',
  'owner.segment': 'Segment',
  'owner.team': 'Team',
  'owner.product': 'Produkt',
  'owner.costCentre': 'Kostenstelle',
  'owner.noTeam': 'Kein Team',
  'note.title': 'Neueste Notiz',
  'note.link': 'Link öffnen',
  'empty.title': 'Keine Kosten in diesem Zeitraum',
  'empty.description':
    'Costfluent hat im Zeitraum keine Kosten für den Bereich dieser Entität erfasst. Prüfen Sie die Annotation und ob die Verbindungen des Bereichs synchronisiert sind.',
  'error.title': 'Die Kosten konnten nicht gelesen werden',
  'error.retry': 'Erneut versuchen',
};

export default de;
