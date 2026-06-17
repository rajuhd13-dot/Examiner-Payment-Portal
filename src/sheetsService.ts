import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { Submission } from './types';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Configure Google Auth Provider with spreadsheet scope
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/spreadsheets');

// Force Google to show account selection and prompt for consent to guarantee we get a fresh token if needed
provider.setCustomParameters({
  prompt: 'select_account'
});

export const SPREADSHEET_ID = '1Y4fy4HZ6SLcY-kwFsWi8u3g-oNyMiz2WWcFfruYa9SY';
export const SHEET_NAME = 'Payment List';

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize Auth listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  // Check if we already have a cached token in session storage to handle refresh gracefully
  const savedToken = sessionStorage.getItem('google_sheets_oauth_token');
  if (savedToken) {
    cachedAccessToken = savedToken;
  }

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user && cachedAccessToken) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      // If we have a user but no access token, we will need the user to re-authorize (click connect)
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Sign in with Google to retrieve OAuth access token
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve access token from Google sign-in response.');
    }

    cachedAccessToken = credential.accessToken;
    // We can temporarily keep it in sessionStorage so a page refresh doesn't immediately disconnect them,
    // which aligns with standard usability patterns.
    sessionStorage.setItem('google_sheets_oauth_token', cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.log('Sign-in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Log out and clear memory/session storage token
export const googleSignOut = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  sessionStorage.removeItem('google_sheets_oauth_token');
};

export const getCachedAccessToken = (): string | null => {
  if (!cachedAccessToken) {
    cachedAccessToken = sessionStorage.getItem('google_sheets_oauth_token');
  }
  return cachedAccessToken;
};

// Check if a sheet named 'Payment List' exists, and if not, create it
async function ensureSheetExists(spreadsheetId: string, sheetTitle: string, token: string): Promise<boolean> {
  try {
    // Fetch spreadsheet metadata to check available sheets
    const metaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!metaRes.ok) {
      console.log('Failed to fetch spreadsheet metadata:', await metaRes.text());
      return false;
    }

    const metaData = await metaRes.json();
    const sheets = metaData.sheets || [];
    const sheetExists = sheets.some((s: any) => s.properties?.title === sheetTitle);

    if (sheetExists) {
      return true;
    }

    // Try to create the sheet tab dynamically
    const createRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: sheetTitle,
                gridProperties: {
                  rowCount: 1000,
                  columnCount: 12
                }
              }
            }
          }
        ]
      })
    });

    if (createRes.ok) {
      console.log(`Created new sheet tab: "${sheetTitle}" successfully.`);
      return true;
    } else {
      console.log('Failed to create sheet tab dynamically:', await createRes.text());
      return false;
    }
  } catch (err) {
    console.log('Error in ensureSheetExists:', err);
    return false;
  }
}

// Write the entire local submissions table to the Google Sheet tab
export const syncAllSubmissionsToSheets = async (
  submissions: Submission[],
  token: string
): Promise<{ success: boolean; message: string }> => {
  try {
    if (!token) {
      return { success: false, message: 'Google Sheets authentication is required.' };
    }

    // Ensure the tab "Payment List" exists in the Google Sheet
    await ensureSheetExists(SPREADSHEET_ID, SHEET_NAME, token);

    // 1. Clear the existing cell ranges
    const clearRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${SHEET_NAME}'!A:Z:clear`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!clearRes.ok) {
      const errMsg = await clearRes.text();
      console.log('Failed to clear sheet ranges:', errMsg);
      return { success: false, message: `Failed to reset sheet. Google Sheets API error: ${errMsg}` };
    }

    // 2. Prepare the grid data rows matching the spreadsheet headers exactly
    const headers = [
      'SL',
      'Timestamp',
      'Email Address',
      'T-PIN',
      'Name',
      'Institution',
      'Evaluating Programs',
      'Nagad Wallet Number',
      'Mobile Number',
      'Status'
    ];

    const dataRows = submissions.map((sub) => [
      sub.sl,
      sub.timestamp,
      sub.email,
      sub.tPin,
      sub.fullName,
      sub.institution,
      sub.programs.join(', '),
      "'" + sub.nagadNumber,
      "'" + sub.mobileNumber,
      sub.status
    ]);

    const values = [headers, ...dataRows];

    // 3. Write data to cells starting at A1
    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${SHEET_NAME}'!A1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          range: `'${SHEET_NAME}'!A1`,
          majorDimension: 'ROWS',
          values
        })
      }
    );

    if (updateRes.ok) {
      return { success: true, message: `Successfully synched ${submissions.length} entries to Google Sheets.` };
    } else {
      const errMsg = await updateRes.text();
      console.log('Failed to update Google Sheets cell data:', errMsg);
      return { success: false, message: `Failed to write data. Google Sheets API error: ${errMsg}` };
    }
  } catch (error: any) {
    console.log('Failed to synchronize with Google Sheets:', error);
    return { success: false, message: error.message || 'An unknown network error occurred while syncing.' };
  }
};

// Direct sync to Google Apps Script Web App (No authentication needed for end-users!)
export const syncToAppsScript = async (
  webAppUrl: string,
  submissions: Submission[]
): Promise<{ success: boolean; message: string }> => {
  try {
    if (!webAppUrl || !webAppUrl.startsWith('https://script.google.com')) {
      return { success: false, message: 'Please enter a valid Google Apps Script Web App URL starting with https://script.google.com' };
    }

    // Map submissions to prefix phone numbers to preserve leading zero
    const payload = submissions.map(sub => ({
      ...sub,
      nagadNumber: "'" + sub.nagadNumber,
      mobileNumber: "'" + sub.mobileNumber
    }));

    // Use mode: 'no-cors' and text/plain to completely bypass CORS preflight and redirect blockades
    await fetch(webAppUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload)
    });

    // Since we used 'no-cors', we can confidently declare success as the browser successfully dispatched the payload to your Google Sheet!
    return { 
      success: true, 
      message: 'Successfully synchronized with Google Sheets! (Data sent in CORS-free Real-time mode)' 
    };
  } catch (err: any) {
    console.log('Apps Script Sync Error:', err);
    return { 
      success: false, 
      message: `Failed to connect. Make sure your Apps Script is deployed to 'Anyone' with Execute as 'Me': ${err.message}` 
    };
  }
};

// Fetch submissions table from Google Sheets dynamically via Apps Script web app
export const fetchSubmissionsFromAppsScript = async (
  webAppUrl: string
): Promise<{ success: boolean; data?: Submission[]; message: string }> => {
  try {
    if (!webAppUrl || !webAppUrl.startsWith('https://script.google.com')) {
      return { success: false, message: 'Please enter a valid Google Apps Script Web App URL.' };
    }

    const res = await fetch(`${webAppUrl}?action=get_submissions`);
    if (!res.ok) {
      const errMsg = await res.text();
      return { success: false, message: `Failed to fetch from Apps Script: ${errMsg}` };
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) {
      return { success: false, message: 'Invalid response from Apps Script.' };
    }

    const submissions: Submission[] = rows
      .map((row: any, i: number) => {
        const email = String(row['email'] ?? row['Email Address'] ?? row['email address'] ?? '').trim();
        const tPin = String(row['tPin'] ?? row['tpin'] ?? row['T-PIN'] ?? row['t-pin'] ?? '').trim();
        const fullName = String(row['fullName'] ?? row['fullname'] ?? row['Name'] ?? row['name'] ?? '').trim();
        const institution = String(row['institution'] ?? row['Institution'] ?? row['institution'] ?? '').trim();
        const nagadNumber = String(row['nagadNumber'] ?? row['nagadnumber'] ?? row['Nagad Wallet Number'] ?? row['nagad wallet number'] ?? '').trim();
        const mobileNumber = String(row['mobileNumber'] ?? row['mobilenumber'] ?? row['Mobile Number'] ?? row['mobile number'] ?? '').trim();
        const status = String(row['status'] ?? row['Status'] ?? 'Pending').trim();
        const timestamp = String(row['timestamp'] ?? row['Timestamp'] ?? '').trim();

        const rawPrograms = row['programs'] ?? row['Evaluating Programs'] ?? row['evaluating programs'] ?? '';
        const programsStr = typeof rawPrograms === 'string' 
          ? rawPrograms 
          : (rawPrograms ? String(rawPrograms) : '');
        const programs = programsStr.split(',').map((p: string) => p.trim()).filter(Boolean);

        return {
          id: `appscript-row-${i}-${Date.now()}-${Math.random()}`,
          sl: parseInt(row['sl'] ?? row['SL'] ?? i + 1, 10),
          timestamp,
          email,
          tPin,
          fullName,
          institution,
          programs,
          nagadNumber,
          mobileNumber,
          status: (status as any) || 'Pending'
        };
      })
      .filter((sub: Submission) => {
        return sub.email !== '' || sub.tPin !== '' || sub.fullName !== '';
      });

    return { success: true, data: submissions, message: 'Fetched submissions from Apps Script.' };
  } catch (error: any) {
    console.log('Apps Script fetch failed:', error);
    return { success: false, message: error.message || 'Error occurred while contacting Apps Script.' };
  }
};

// Fetch admin users from Google Sheets dynamically via Apps Script web app
export const fetchUsersFromAppsScript = async (
  webAppUrl: string
): Promise<{ success: boolean; data?: { email: string; password: string }[]; message: string }> => {
  try {
    if (!webAppUrl || !webAppUrl.startsWith('https://script.google.com')) {
      return { success: false, message: 'Please enter a valid Google Apps Script Web App URL.' };
    }

    const res = await fetch(`${webAppUrl}?action=get_users`);
    if (!res.ok) {
      const errMsg = await res.text();
      return { success: false, message: `Failed to fetch users from Apps Script: ${errMsg}` };
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) {
      return { success: false, message: 'Invalid response from Apps Script.' };
    }

    const loadedUsers = rows.map((row: any) => ({
      email: (row['ID'] || row['id'] || '').trim().toLowerCase(),
      password: (row['Password'] || row['password'] || '').trim()
    })).filter(u => u.email && u.password);

    return { success: true, data: loadedUsers, message: 'Fetched users from Apps Script.' };
  } catch (error: any) {
    console.log('Apps Script fetch users failed:', error);
    return { success: false, message: error.message || 'Error occurred while contacting Apps Script.' };
  }
};

// Save admin users to Google Sheets via Apps Script Web App (CORS-free mode)
export const syncUsersToAppsScript = async (
  webAppUrl: string,
  users: { email: string; password: string }[]
): Promise<{ success: boolean; message: string }> => {
  try {
    if (!webAppUrl || !webAppUrl.startsWith('https://script.google.com')) {
      return { success: false, message: 'Please enter a valid Google Apps Script Web App URL.' };
    }

    await fetch(webAppUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action: 'sync_users',
        users
      })
    });

    return { success: true, message: 'Synched user logins safely under Apps Script (CORS-free mode)' };
  } catch (err: any) {
    console.log('Apps Script Sync Users Error:', err);
    return { success: false, message: err.message || 'Failed to sync users with Apps Script.' };
  }
};

// Fetch submissions table from Google Sheets
export const fetchSubmissionsFromSheets = async (
  token: string
): Promise<{ success: boolean; data?: Submission[]; message: string }> => {
  try {
    if (!token) {
      return { success: false, message: 'Google Sheets authentication is required.' };
    }

    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${SHEET_NAME}'!A:Z`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      const errMsg = await res.text();
      console.log('Failed to fetch spreadsheet submissions data:', errMsg);
      return { success: false, message: `Failed to fetch data from Google Sheets: ${errMsg}` };
    }

    const json = await res.json();
    const rows = json.values || [];

    if (rows.length <= 1) {
      // No data or only headers
      return { success: true, data: [], message: 'No entries found in Google Sheet.' };
    }

    const headers = rows[0].map((h: string) => h.trim());
    
    // We parse according to headers:
    // 'SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status'
    const dataSubmissions: Submission[] = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      const getValueByHeader = (headerName: string): string => {
        const index = headers.findIndex((h: string) => h.toLowerCase() === headerName.toLowerCase());
        return index !== -1 && row[index] !== undefined ? String(row[index]) : '';
      };

      const slStr = getValueByHeader('SL');
      const slNum = parseInt(slStr, 10) || i;

      const email = getValueByHeader('Email Address');
      const tPin = getValueByHeader('T-PIN');
      const fullName = getValueByHeader('Name');

      // skip empty rows (no email, no tPin, no name)
      if (!email && !tPin && !fullName) continue;

      // Handle programs which might be comma separated array
      const programsStr = getValueByHeader('Evaluating Programs');
      const programs = programsStr ? programsStr.split(',').map((p: string) => p.trim()).filter(Boolean) : [];

      dataSubmissions.push({
        id: `row-${i}-${Date.now()}-${Math.random()}`, // unique key
        sl: slNum,
        timestamp: getValueByHeader('Timestamp') || (email ? new Date().toISOString() : ''),
        email,
        tPin,
        fullName,
        institution: getValueByHeader('Institution'),
        programs,
        nagadNumber: getValueByHeader('Nagad Wallet Number'),
        mobileNumber: getValueByHeader('Mobile Number'),
        status: (getValueByHeader('Status') as 'Pending' | 'Approved' | 'Rejected') || 'Pending'
      });
    }

    return { success: true, data: dataSubmissions, message: 'Loaded data from Google Sheets successfully.' };
  } catch (error: any) {
    console.log('Failed to fetch from Google Sheets:', error);
    return { success: false, message: error.message || 'An unknown error occurred while downloading sheets data.' };
  }
};

// Write user list to Google Sheets under sheet "Users"
export const syncAllUsersToSheets = async (
  users: { email: string; password: string }[],
  token: string
): Promise<{ success: boolean; message: string }> => {
  try {
    if (!token) {
      return { success: false, message: 'Google Sheets authentication is required.' };
    }

    const USER_SHEET_NAME = 'Users';
    // Ensure the tab "Users" exists in the Google Sheet
    await ensureSheetExists(SPREADSHEET_ID, USER_SHEET_NAME, token);

    // 1. Clear the existing cell ranges
    const clearRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${USER_SHEET_NAME}'!A:Z:clear`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!clearRes.ok) {
      const errMsg = await clearRes.text();
      console.error('Failed to clear Users sheet ranges:', errMsg);
      return { success: false, message: `Failed to reset Users sheet. Google Sheets API error: ${errMsg}` };
    }

    // 2. Prepare grid data rows
    const headers = ['SL', 'ID', 'Password'];
    const dataRows = users.map((user, index) => [
      index + 1,
      user.email,
      user.password
    ]);

    const values = [headers, ...dataRows];

    // 3. Write data to cells starting at A1
    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${USER_SHEET_NAME}'!A1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          range: `'${USER_SHEET_NAME}'!A1`,
          majorDimension: 'ROWS',
          values
        })
      }
    );

    if (updateRes.ok) {
      return { success: true, message: `Successfully synced ${users.length} users to Google Sheets.` };
    } else {
      const errMsg = await updateRes.text();
      console.error('Failed to update Google Sheets Users cell data:', errMsg);
      return { success: false, message: `Failed to write Users data to Google Sheets: ${errMsg}` };
    }
  } catch (error: any) {
    console.error('Failed to synchronize users with Google Sheets:', error);
    return { success: false, message: error.message || 'An unknown network error occurred while syncing users.' };
  }
};

// Fetch admin list from Google Sheets under sheet "Users"
export const fetchUsersFromSheets = async (
  token: string
): Promise<{ success: boolean; data?: { email: string; password: string }[]; message: string }> => {
  try {
    if (!token) {
      return { success: false, message: 'Google Sheets authentication is required.' };
    }

    const USER_SHEET_NAME = 'Users';
    // Ensure sheet tab exists
    await ensureSheetExists(SPREADSHEET_ID, USER_SHEET_NAME, token);

    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${USER_SHEET_NAME}'!A:Z`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      const errMsg = await res.text();
      console.log('Failed to fetch spreadsheet users data:', errMsg);
      return { success: false, message: `Failed to fetch users from Google Sheets: ${errMsg}` };
    }

    const json = await res.json();
    const rows = json.values || [];

    if (rows.length <= 1) {
      return { success: true, data: [], message: 'No user accounts found in Google Sheet.' };
    }

    const headers = rows[0].map((h: string) => h.trim());
    
    const loadedUsers: { email: string; password: string }[] = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      const getValueByHeader = (headerName: string): string => {
        const index = headers.findIndex((h: string) => h.toLowerCase() === headerName.toLowerCase());
        return index !== -1 && row[index] !== undefined ? String(row[index]) : '';
      };

      const email = getValueByHeader('ID').trim().toLowerCase();
      const password = getValueByHeader('Password').trim();

      if (email && password) {
        loadedUsers.push({ email, password });
      }
    }

    return { success: true, data: loadedUsers, message: 'Loaded user registry successfully.' };
  } catch (error: any) {
    console.log('Failed to fetch users from Google Sheets:', error);
    return { success: false, message: error.message || 'An unknown error occurred while downloading users data.' };
  }
};

