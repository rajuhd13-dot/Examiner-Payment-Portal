/**
 * Google Apps Script (Code.gs) for Examiner Payment Portal
 * 
 * INSTRUCTIONS FOR DEPLOYMENT:
 * ----------------------------
 * 1. Open your target Google Sheet: https://docs.google.com/spreadsheets/d/1Y4fy4HZ6SLcY-kwFsWi8u3g-oNyMiz2WWcFfruYa9SY
 * 2. Click "Extensions" ➔ "Apps Script" in the top menu.
 * 3. Delete any default code in Code.gs and paste this entire script.
 * 4. Click the "Save" (disk) icon.
 * 5. Click "Deploy" (blue button at top-right) ➔ "New deployment".
 * 6. Select "Web app" as the deployment type (click the gear icon to choose it).
 * 7. Configure:
 *    - Description: "Examiner Payment Portal API v2"
 *    - Execute as: "Me (your-email@gmail.com)"
 *    - Who has access: "Anyone" (CRITICAL: MUST be set to "Anyone" so the website can communicate with it!)
 * 8. Click "Deploy", authorize the permissions, and copy the "Web app URL" (it starts with https://script.google.com).
 * 9. Paste this URL in your Admin Panel's Settings section in the app to activate real-time synchronization!
 */

var SPREADSHEET_ID = '1Y4fy4HZ6SLcY-kwFsWi8u3g-oNyMiz2WWcFfruYa9SY';
var SHEET_NAME = 'Payment List';
var USER_SHEET_NAME = 'Users';

// GET request handler: returns submissions or admin users as JSON
function doGet(e) {
  try {
    if (!e || !e.parameter) {
      return ContentService.createTextOutput(JSON.stringify({ status: "error", message: "Action expected" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var action = e.parameter.action;
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    if (action === 'get_submissions') {
      var results = [];
      var sheetNames = ['Payment List - Window A', 'Payment List - Window B', 'Payment List'];
      
      for (var sIdx = 0; sIdx < sheetNames.length; sIdx++) {
        var currentSheetName = sheetNames[sIdx];
        var sheet = null;
        var sheets = ss.getSheets();
        for (var i = 0; i < sheets.length; i++) {
          if (sheets[i].getName().trim().toLowerCase() === currentSheetName.trim().toLowerCase()) {
            sheet = sheets[i];
            break;
          }
        }
        if (!sheet) continue;

        var rows = sheet.getDataRange().getValues();
        if (rows.length <= 1) continue;

        var headers = rows[0].map(function(h) { return h.toString().trim(); });

        for (var i = 1; i < rows.length; i++) {
          var row = rows[i];
          if (!row || row.length === 0 || (!row[2] && !row[3] && !row[4])) continue; // Skip empty rows

          results.push({
            sl: row[0] ? Number(row[0]) : i,
            timestamp: row[1] ? String(row[1]) : '',
            email: row[2] ? String(row[2]).trim() : '',
            tPin: row[3] ? String(row[3]).trim() : '',
            fullName: row[4] ? String(row[4]).trim() : '',
            institution: row[5] ? String(row[5]).trim() : '',
            programs: row[6] ? String(row[6]).trim() : '',
            nagadNumber: row[7] ? String(row[7]).trim() : '',
            mobileNumber: row[8] ? String(row[8]).trim() : '',
            status: row[9] ? String(row[9]).trim() : 'Pending',
            activeWindow: currentSheetName === 'Payment List - Window B' ? 'Window B' : 'Window A'
          });
        }
      }

      return ContentService.createTextOutput(JSON.stringify(results))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'get_users') {
      var sheet = ss.getSheetByName(USER_SHEET_NAME);
      if (!sheet) {
        return ContentService.createTextOutput(JSON.stringify([]))
          .setMimeType(ContentService.MimeType.JSON);
      }

      var rows = sheet.getDataRange().getValues();
      if (rows.length <= 1) {
        return ContentService.createTextOutput(JSON.stringify([]))
          .setMimeType(ContentService.MimeType.JSON);
      }

      var results = [];
      for (var i = 1; i < rows.length; i++) {
        var row = rows[i];
        if (!row || row.length < 3) continue;
        results.push({
          id: row[1] ? String(row[1]).trim() : '',
          password: row[2] ? String(row[2]).trim() : ''
        });
      }

      return ContentService.createTextOutput(JSON.stringify(results))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: "Invalid action" }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// POST request handler: processes incoming payloads
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return ContentService.createTextOutput(JSON.stringify({ status: "error", message: "No post data received" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var data = JSON.parse(e.postData.contents);
    Logger.log("Received POST data: " + JSON.stringify(data));

    // 1. Array-based complete synchronization of submissions
    if (Array.isArray(data)) {
      if (data.length === 1) {
        // Handle single submission as an add_submission action to append (prevent clearing)
        var submission = data[0];
        var win = submission.activeWindow || 'Window A';
        var sheetName = win === 'Window B' ? 'Payment List - Window B' : 'Payment List - Window A';
        var sheet = ss.getSheetByName(sheetName);
        if (!sheet) {
          sheet = ss.insertSheet(sheetName);
          sheet.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status', 'Active Window']);
        }
        var lastRow = sheet.getLastRow();
        var sl = Math.max(1, lastRow);
        var programs = Array.isArray(submission.programs) ? submission.programs.join(', ') : (submission.programs || '');
        var row = [
          sl,
          submission.timestamp || new Date(),
          submission.email || '',
          submission.tPin || '',
          submission.fullName || '',
          submission.institution || '',
          programs,
          submission.nagadNumber || '',
          submission.mobileNumber || '',
          submission.status || 'Pending',
          win
        ];
        sheet.appendRow(row);
      } else {
        // Bulk sync
        syncSubmissionsHelper(ss, data);
      }
      return ContentService.createTextOutput(JSON.stringify({ status: "success", message: "Synced submissions successfully" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. Action: Sync admin logins list
    if (data && data.action === 'sync_users') {
      var sheet = ss.getSheetByName(USER_SHEET_NAME);
      if (!sheet) {
        sheet = ss.insertSheet(USER_SHEET_NAME);
      }
      sheet.clear();
      sheet.appendRow(["SL", "ID", "Password"]);
      
      var arr = data.users || [];
      for (var i = 0; i < arr.length; i++) {
        sheet.appendRow([i + 1, arr[i].email, arr[i].password]);
      }
      return ContentService.createTextOutput(JSON.stringify({ status: "success", message: "Synced admin users" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 3. Action: Change status (Approve / Reject) and notify user via email
    if (data && data.action === 'status_change') {
      var sub = data.submission;
      var newStatus = data.status;
      var foundRowIndex = -1;

      var sheetNamesToCheck = ['Payment List - Window A', 'Payment List - Window B', 'Payment List'];
      for (var sIdx = 0; sIdx < sheetNamesToCheck.length; sIdx++) {
        var sheet = ss.getSheetByName(sheetNamesToCheck[sIdx]);
        if (!sheet) continue;

        var lastRow = sheet.getLastRow();
        if (lastRow > 1) {
          var range = sheet.getRange(2, 4, lastRow - 1, 1); // Get T-PIN column (Col D)
          var tPins = range.getValues();
          for (var r = 0; r < tPins.length; r++) {
            if (tPins[r][0].toString().trim() === sub.tPin.toString().trim()) {
              var rowIndex = r + 2;
              sheet.getRange(rowIndex, 10).setValue(newStatus); // Update Status column (Col J)
              foundRowIndex = rowIndex;
              break;
            }
          }
        }
        if (foundRowIndex !== -1) break;
      }

      // Send instant automated notification email on approval or rejection
      if (sub.email && (newStatus === 'Approved' || newStatus === 'Rejected')) {
        try {
          var subject = "Examiner Payment Status Update: " + newStatus;
          
          // Plain text fallback (simple guidelines)
          var plainTextBody = "Dear " + sub.fullName + ",\n\n" +
                              "We are writing to inform you that your script evaluation payment status has been updated to: " + newStatus + "\n\n" +
                              "PAYMENT DETAILS:\n" +
                              "T-PIN: " + sub.tPin + "\n" +
                              "Institution: " + sub.institution + "\n" +
                              "Evaluating Programs: " + (Array.isArray(sub.programs) ? sub.programs.join(', ') : sub.programs) + "\n" +
                              "Nagad Wallet Number: " + sub.nagadNumber + "\n" +
                              "Contact Mobile: " + sub.mobileNumber + "\n" +
                              "Status: " + newStatus + "\n\n" +
                              (newStatus === 'Approved' 
                                ? "Your payment is approved! The payout will be processed into your Nagad Wallet shortly." 
                                : "Your payment has been marked as Rejected. Please contact portal administration if you believe this is an error.") +
                              "\n\nSincerely,\n" +
                              "Examiner Payment Portal Team\n\n" +
                              "This is an automated administrative update. Please do not reply directly to this message.";

          // Premium HTML Body - structured professionally to avoid automated spam filters completely
          var htmlBody = 
            "<div style='font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #334155; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);'>" +
              "<div style='text-align: center; margin-bottom: 25px; border-bottom: 1px solid #f1f5f9; padding-bottom: 20px;'>" +
                "<h2 style='color: #0f172a; margin: 0; font-size: 20px; font-weight: 800; tracking-tight: -0.025em;'>Examiner Payment Portal</h2>" +
                "<p style='color: #d97706; font-size: 10px; margin: 6px 0 0; font-family: monospace; font-weight: bold; letter-spacing: 0.1em; text-transform: uppercase;'>Official Transaction Statement</p>" +
              "</div>" +
              "<p style='font-size: 15px; line-height: 1.6; color: #334155;'>Dear <strong>" + sub.fullName + "</strong>,</p>" +
              "<p style='font-size: 15px; line-height: 1.6; color: #334155;'>We are writing to inform you that your script evaluation payment has been processed. Your payment status has been officially updated to: <strong style='color: " + (newStatus === 'Approved' ? '#059669' : '#dc2626') + "; font-size: 16px;'>" + newStatus + "</strong>.</p>" +
              
              "<div style='background-color: #f8fafc; border: 1px solid #f1f5f9; border-radius: 10px; padding: 18px; margin: 24px 0;'>" +
                "<h3 style='margin-top: 0; margin-bottom: 14px; font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em;'>Payment Record Summary</h3>" +
                "<table style='width: 100%; font-size: 14px; border-collapse: collapse; line-height: 1.5;'>" +
                  "<tr><td style='padding: 6px 0; color: #64748b; width: 45%; border-bottom: 1px solid #f1f5f9;'>T-PIN:</td><td style='padding: 6px 0; font-weight: 600; color: #0f172a; border-bottom: 1px solid #f1f5f9;'>" + sub.tPin + "</td></tr>" +
                  "<tr><td style='padding: 6px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;'>Institution:</td><td style='padding: 6px 0; color: #334155; border-bottom: 1px solid #f1f5f9;'>" + sub.institution + "</td></tr>" +
                  "<tr><td style='padding: 6px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;'>Evaluating Programs:</td><td style='padding: 6px 0; color: #334155; border-bottom: 1px solid #f1f5f9;'>" + (Array.isArray(sub.programs) ? sub.programs.join(', ') : sub.programs) + "</td></tr>" +
                  "<tr><td style='padding: 6px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;'>Nagad Wallet Number:</td><td style='padding: 6px 0; font-weight: 600; color: #d97706; border-bottom: 1px solid #f1f5f9;'>" + sub.nagadNumber + "</td></tr>" +
                  "<tr><td style='padding: 6px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;'>Contact Mobile:</td><td style='padding: 6px 0; color: #334155; border-bottom: 1px solid #f1f5f9;'>" + sub.mobileNumber + "</td></tr>" +
                  "<tr><td style='padding: 6px 0; color: #64748b;'>Current Status:</td><td style='padding: 6px 0; font-weight: 700; color: " + (newStatus === 'Approved' ? '#059669' : '#dc2626') + ";'>" + newStatus + "</td></tr>" +
                "</table>" +
              "</div>" +
              
              "<p style='font-size: 15px; line-height: 1.6; color: #334155;'>" + 
                (newStatus === 'Approved' 
                  ? "<strong>Congratulations!</strong> Your script evaluation payment is approved. The official payout procedure will be completed and transferred directly to your Nagad Wallet shortly." 
                  : "Please be informed that this specific payment entry was rejected. If you believe this decision is in error or requires revision, please reach out to the board's administrative desk.") + 
              "</p>" +
              
              "<p style='font-size: 14px; margin-top: 28px; line-height: 1.6; color: #64748b; margin-bottom: 0;'>Sincerely,<br/><strong style='color: #0f172a;'>Examiner Payment Portal Team</strong></p>" +
              "<div style='margin-top: 35px; padding-top: 20px; border-top: 1px solid #f1f5f9; text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.4;'>" +
                "<p style='margin: 0 0 4px;'>This is a mandatory transaction verification notification regarding your Examiner Portal registration.</p>" +
                "<p style='margin: 0;'>To preserve security and verify authenticity, emails are sent via Google Authorized workspace channels. Please do not reply directly to this message.</p>" +
              "</div>" +
            "</div>";

          // Use GmailApp instead of MailApp for high reputation authenticated envelope delivery!
          GmailApp.sendEmail(sub.email, subject, plainTextBody, {
            htmlBody: htmlBody,
            name: "Examiner Payment Portal"
          });
          Logger.log("Email successfully processed via GmailApp to: " + sub.email);
        } catch (eMailErr) {
          Logger.log("Failed to send email: " + eMailErr.toString());
        }
      }
      
      return ContentService.createTextOutput(JSON.stringify({ status: "success", rowUpdated: foundRowIndex }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 4. Action: Add new submission (Both wrapped or root-level format compatibility)
    var submission = null;
    if (data && data.action === 'add_submission' && data.submission) {
      submission = data.submission;
    } else if (data && (data.email || data.tPin || data.fullName)) {
      submission = data; // Root level submission properties
    }

    if (submission) {
      var win = submission.activeWindow || 'Window A';
      var sheetName = win === 'Window B' ? 'Payment List - Window B' : 'Payment List - Window A';
      
      // UNIQUE CHECK: Prevent duplicate registrations for the same person (based on T-PIN)
      if (submission.tPin) {
        var sheetNamesToCheck = ['Payment List - Window A', 'Payment List - Window B', 'Payment List'];
        for (var sIdx = 0; sIdx < sheetNamesToCheck.length; sIdx++) {
          var checkSheet = ss.getSheetByName(sheetNamesToCheck[sIdx]);
          if (!checkSheet) continue;
          var lastR = checkSheet.getLastRow();
          if (lastR > 1) {
            var tPinCol = checkSheet.getRange(2, 4, lastR - 1, 1).getValues();
            for (var rIndex = 0; rIndex < tPinCol.length; rIndex++) {
              if (tPinCol[rIndex][0].toString().trim().toUpperCase() === submission.tPin.toString().trim().toUpperCase()) {
                return ContentService.createTextOutput(JSON.stringify({ 
                  status: "error", 
                  message: "Duplicate registration detected: An entry with T-PIN '" + submission.tPin + "' already exists in our records." 
                })).setMimeType(ContentService.MimeType.JSON);
              }
            }
          }
        }
      }

      var sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        sheet = ss.insertSheet(sheetName);
        sheet.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status', 'Active Window']);
      }
      
      var lastRow = sheet.getLastRow();
      var sl = Math.max(0, lastRow - 1) + 1; 

      var programs = Array.isArray(submission.programs) ? submission.programs.join(', ') : (submission.programs || '');
      var row = [
        sl,
        submission.timestamp || new Date().toISOString(),
        submission.email || '',
        submission.tPin || '',
        submission.fullName || '',
        submission.institution || '',
        programs,
        submission.nagadNumber || '',
        submission.mobileNumber || '',
        submission.status || 'Pending',
        win
      ];

      sheet.appendRow(row);
      Logger.log("Successfully appended row: " + JSON.stringify(row));
      return ContentService.createTextOutput(JSON.stringify({ status: "success", sl: sl }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: "Unknown post action or invalid payload" }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Helper: syncs all local records block-by-block upwards
function syncSubmissionsHelper(ss, submissions) {
  try {
    Logger.log("Starting syncSubmissionsHelper. SPREADSHEET_ID: " + SPREADSHEET_ID);
    
    var sheetA = ss.getSheetByName('Payment List - Window A');
    if (!sheetA) {
      sheetA = ss.insertSheet('Payment List - Window A');
    }
    var sheetB = ss.getSheetByName('Payment List - Window B');
    if (!sheetB) {
      sheetB = ss.insertSheet('Payment List - Window B');
    }
    
    sheetA.clear();
    sheetA.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status', 'Active Window']);
    
    sheetB.clear();
    sheetB.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status', 'Active Window']);
    
    var slA = 1;
    var slB = 1;
    
    for (var i = 0; i < submissions.length; i++) {
      var s = submissions[i];
      var programs = Array.isArray(s.programs) ? s.programs.join(', ') : (s.programs || '');
      var win = s.activeWindow || 'Window A';
      
      var targetRow = [
        win === 'Window B' ? slB : slA,
        s.timestamp || new Date().toISOString(),
        s.email || '',
        s.tPin || '',
        s.fullName || '',
        s.institution || '',
        programs || '',
        s.nagadNumber || '',
        s.mobileNumber || '',
        s.status || 'Pending',
        win
      ];
      
      if (win === 'Window B') {
        sheetB.appendRow(targetRow);
        slB++;
      } else {
        sheetA.appendRow(targetRow);
        slA++;
      }
    }
    Logger.log("Successfully synced " + submissions.length + " submissions across two window sheets.");
  } catch (e) {
    Logger.log("Critical Error in syncSubmissionsHelper: " + e.toString());
  }
}

// Wrapper function to test sync directly from Apps Script Editor
function testSync() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var mockSubmissions = []; // Add test data here if needed
  syncSubmissionsHelper(ss, mockSubmissions);
  Logger.log("Test sync complete.");
}
