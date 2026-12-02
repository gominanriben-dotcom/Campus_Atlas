/**
 * Read-only bridge for Campus Atlas.
 * Bind this script to the spreadsheet that contains BASE_ETABLISSEMENTS.
 * JSONP is used because Apps Script web-app redirects do not reliably support
 * browser CORS requests. Publish only if the sheet contains public data.
 */
function doGet(e) {
  var callback = String((e && e.parameter && e.parameter.callback) || '');
  if (callback && !/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
    return ContentService.createTextOutput('Invalid callback').setMimeType(ContentService.MimeType.TEXT);
  }

  var sheetName = String((e && e.parameter && e.parameter.sheet) || 'BASE_ETABLISSEMENTS');
  if (sheetName !== 'BASE_ETABLISSEMENTS') {
    return output_({ error: 'Only BASE_ETABLISSEMENTS is available.' }, callback);
  }

  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet && spreadsheet.getSheetByName(sheetName);
  if (!sheet) return output_({ error: 'Sheet BASE_ETABLISSEMENTS was not found.' }, callback);

  var values = sheet.getDataRange().getDisplayValues();
  if (!values.length) return output_({ updatedAt: new Date().toISOString(), records: [] }, callback);

  var headers = values.shift().map(function (value) { return String(value).trim(); });
  var records = values.filter(function (row) {
    return row.some(function (value) { return String(value).trim() !== ''; });
  }).map(function (row) {
    var record = {};
    headers.forEach(function (header, index) {
      if (header) record[header] = row[index] || '';
    });
    return record;
  });

  return output_({ updatedAt: new Date().toISOString(), records: records }, callback);
}

function output_(payload, callback) {
  var json = JSON.stringify(payload);
  var body = callback ? callback + '(' + json + ');' : json;
  return ContentService.createTextOutput(body).setMimeType(
    callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON
  );
}
