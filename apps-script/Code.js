// Used when a request does not say which strength it was.
const DEFAULT_STRENGTH_MG = 6;

/** Logs one pouch. Called by the phone shortcut and the laptop command. */
function doPost(e) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const log = getLog_(book);
  const sent = Number(e && e.parameter && e.parameter.strength);
  const strength = sent > 0 && sent <= 100 ? sent : DEFAULT_STRENGTH_MG;
  log.appendRow([new Date(), strength]);

  // "Today" follows the spreadsheet's time zone, the same as the charts.
  const zone = book.getSpreadsheetTimeZone();
  const day = (date) => Utilities.formatDate(date, zone, 'yyyy-MM-dd');
  const today = day(new Date());
  const count = log
    .getDataRange()
    .getValues()
    .filter((row) => row[0] instanceof Date && day(row[0]) === today).length;

  return ContentService.createTextOutput('Logged ' + strength + ' mg. ' + count + ' today.');
}

/** Builds the tabs and charts. Safe to run again: it never changes logged rows. */
function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const log = getLog_(book);
  log.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');

  const daily = resetTab_(book, 'Daily');
  daily.getRange('A1:D1').setValues([['Date', 'Pouches', 'mg', '7-day average']]);
  daily.getRange('A2:D2').setFormulas([[
    '=IF(COUNT(Log!A2:A)=0,, SEQUENCE(TODAY()-INT(MIN(Log!A2:A))+1, 1, INT(MIN(Log!A2:A))))',
    '=ARRAYFORMULA(IF(A2:A="",, COUNTIFS(Log!A:A, ">="&A2:A, Log!A:A, "<"&A2:A+1)))',
    '=ARRAYFORMULA(IF(A2:A="",, SUMIFS(Log!B:B, Log!A:A, ">="&A2:A, Log!A:A, "<"&A2:A+1)))',
    // Blank until there are seven days to average.
    '=ARRAYFORMULA(IF((A2:A="")+(A2:A<INT(MIN(Log!A2:A))+6),, COUNTIFS(Log!A:A, ">="&A2:A-6, Log!A:A, "<"&A2:A+1)/7))',
  ]]);
  daily.getRange('A:A').setNumberFormat('yyyy-mm-dd');
  daily.getRange('D:D').setNumberFormat('0.0');

  const hours = resetTab_(book, 'Hours');
  hours.getRange('A1').setFormula(
    '=QUERY(Log!A:B, "select hour(A), count(A) where A is not null group by hour(A) label hour(A) \'Hour\', count(A) \'Pouches\'", 1)'
  );

  addChart_(daily, 'Pouches per day', Charts.ChartType.COMBO, ['A:A', 'B:B', 'D:D'], 1, {
    series: { 0: { type: 'bars' }, 1: { type: 'line' } },
  });
  addChart_(daily, 'Nicotine per day (mg)', Charts.ChartType.COLUMN, ['A:A', 'C:C'], 20, {});
  addChart_(hours, 'Pouches by hour of day', Charts.ChartType.COLUMN, ['A:A', 'B:B'], 1, {});
}

function getLog_(book) {
  const log = book.getSheetByName('Log') || book.insertSheet('Log');
  if (log.getLastRow() === 0) {
    log.appendRow(['Timestamp', 'Strength (mg)']);
  } else if (log.getRange('A1').getValue() instanceof Date) {
    log.insertRowBefore(1);
    log.getRange('A1:B1').setValues([['Timestamp', 'Strength (mg)']]);
  }
  return log;
}

function resetTab_(book, name) {
  const tab = book.getSheetByName(name) || book.insertSheet(name);
  tab.getCharts().forEach((chart) => tab.removeChart(chart));
  tab.clear();
  return tab;
}

function addChart_(tab, title, type, columns, row, options) {
  let chart = tab.newChart().setChartType(type).setNumHeaders(1).setPosition(row, 6, 0, 0);
  columns.forEach((column) => (chart = chart.addRange(tab.getRange(column))));
  chart.setOption('title', title);
  Object.keys(options).forEach((key) => chart.setOption(key, options[key]));
  tab.insertChart(chart.build());
}
