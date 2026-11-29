// ============================================================================
// Dog Crap Workout Tracker - Google Drive & Google Sheets Auto-Sync (Code.gs)
// ============================================================================
// Speichert bei jedem Sync:
// 1. Die komplette JSON-Backup-Datei `dogcrap_cloud_sync.json` in Google Drive
// 2. Falls das Skript aus einer Google-Sheets-Tabelle heraus erstellt wurde
//    (Erweiterungen -> Apps Script), füllt es automatisch das Tabellenblatt
//    übersichtlich mit allen Workouts und Sätzen von Denis & Chris!
// ============================================================================

const FILE_NAME = 'dogcrap_cloud_sync.json';

function doGet() {
  const files = DriveApp.getFilesByName(FILE_NAME);
  if (!files.hasNext()) {
    return ContentService.createTextOutput(JSON.stringify({ data: { workouts: [] } }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const content = files.next().getBlob().getDataAsString();
  return ContentService.createTextOutput(content)
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const content = e.postData.contents;
  const files = DriveApp.getFilesByName(FILE_NAME);
  if (files.hasNext()) {
    files.next().setContent(content);
  } else {
    DriveApp.createFile(FILE_NAME, content, MimeType.PLAIN_TEXT);
  }

  // Optional: Falls das Skript an eine Google-Sheets-Tabelle gebunden ist,
  // aktualisiere automatisch auch die Zeilen in der Tabelle!
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      const payload = JSON.parse(content);
      const workouts = (payload.data && payload.data.workouts) || [];
      const sheet = ss.getSheets()[0];
      sheet.clearContents();

      const rows = [
        ['Date', 'User', 'Plan', 'Muscle Group', 'Exercise', 'Set #', 'Weight (kg)', 'Reps', 'Volume (kg)', 'Notes']
      ];

      workouts.forEach(function (w) {
        const exercises = w.exercises || [];
        if (exercises.length === 0) {
          rows.push([w.date, w.user_id, w.plan, '', '', '', '', '', '', w.notes || '']);
        } else {
          exercises.forEach(function (ex) {
            const sets = ex.sets || [];
            sets.forEach(function (s, idx) {
              const weight = Number(s.weight_kg) || 0;
              const reps = Number(s.reps) || 0;
              rows.push([
                w.date,
                w.user_id,
                w.plan,
                ex.muscle_group,
                ex.exercise_name,
                s.set_number || idx + 1,
                weight,
                reps,
                weight * reps,
                w.notes || ''
              ]);
            });
          });
        }
      });

      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    }
  } catch (err) {
    // Ignorieren, falls das Skript als eigenständiges Drive-Skript ohne Sheet läuft
  }

  return ContentService.createTextOutput(
    JSON.stringify({ status: 'ok', updatedAt: new Date().toISOString() })
  ).setMimeType(ContentService.MimeType.JSON);
}
