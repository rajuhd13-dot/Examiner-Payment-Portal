import React, { useState, useEffect } from 'react';
import { Submission } from './types';
import { INITIAL_SUBMISSIONS, AVAILABLE_PROGRAMS } from './data';
import FormView from './components/FormView';
import SpreadsheetView from './components/SpreadsheetView';
import AdminPanel from './components/AdminPanel';
import { 
  FileSpreadsheet, Info, Coins, ShieldCheck, RefreshCw, LogOut, CheckCircle, AlertTriangle, Cloud, Lock, X, Settings,
  Calendar, Users, Database, PlusCircle, Mail, User, Shield
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  initAuth, 
  googleSignIn, 
  googleSignOut, 
  syncAllSubmissionsToSheets, 
  syncToAppsScript,
  getCachedAccessToken, 
  SPREADSHEET_ID, 
  SHEET_NAME,
  fetchSubmissionsFromSheets,
  fetchUsersFromSheets,
  syncAllUsersToSheets,
  fetchSubmissionsFromAppsScript,
  fetchUsersFromAppsScript,
  syncUsersToAppsScript
} from './sheetsService';

export default function App() {
  // State for language: 'en' (English) or 'bn' (Bangla)
  const [lang, setLang] = useState<'en' | 'bn'>('en');

  // Submissions State loaded and synced from localStorage
  const [submissions, setSubmissions] = useState<Submission[]>(() => {
    const saved = localStorage.getItem('examiner_payment_submissions');
    return saved ? JSON.parse(saved) : INITIAL_SUBMISSIONS;
  });

  // Google Sheets states
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  // Locked to secure Apps Script Web App for seamless server-auth syncing
  const syncMethod = 'appscript';
  const setSyncMethod = () => {};
  const [appScriptUrl, setAppScriptUrl] = useState<string>(() => {
    return localStorage.getItem('google_appscript_url') || 'https://script.google.com/macros/s/AKfycbwBaURzeLUS2LAVuozKoRH9_KlGYGRfgaBfWvAFUlnrfsU2wELzEyOko44FGoVkQuR5AA/exec';
  });
  const [codeCopied, setCodeCopied] = useState(false);
  const [showSyncConfig, setShowSyncConfig] = useState(false);

  // Admin Security States
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    return localStorage.getItem('examiner_admin_active') === 'true';
  });
  const [showPasswordModal, setShowPasswordModal] = useState<boolean>(false);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');

  // Dynamic Admin User Management States
  const [users, setUsers] = useState<{ email: string; password: string }[]>(() => {
    const saved = localStorage.getItem('examiner_admin_users');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(u => u && u.email && u.email.toLowerCase() !== 'admin@gmail.com');
        }
      } catch (e) {
        console.error(e);
      }
    }
    return [
      { email: 'rajuhd13@gmail.com', password: 'Raju@2348' }
    ];
  });

  const [loggedInUser, setLoggedInUser] = useState<string>(() => {
    return localStorage.getItem('examiner_logged_in_email') || 'rajuhd13@gmail.com';
  });

  // Dynamic Form Active Schedulers (twice a month)
  const [formSettings, setFormSettings] = useState(() => {
    const saved = localStorage.getItem('examiner_form_settings');
    return saved ? JSON.parse(saved) : {
      alwaysActive: true,
      period1Start: 1,
      period1End: 15,
      period2Start: 16,
      period2End: 30
    };
  });

  // Dynamic Programs List
  const [availablePrograms, setAvailablePrograms] = useState<string[]>(() => {
    const saved = localStorage.getItem('examiner_programs');
    return saved ? JSON.parse(saved) : AVAILABLE_PROGRAMS;
  });

  useEffect(() => {
    localStorage.setItem('examiner_programs', JSON.stringify(availablePrograms));
  }, [availablePrograms]);

  // Active Admin Sub-View
  const [adminTab, setAdminTab] = useState<'manual_form' | 'data_record' | 'user_management' | 'form_settings' | 'programs_list'>('data_record');

  // User management form inputs
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [userAddError, setUserAddError] = useState('');

  // Form setting local state inputs
  const [localAlwaysActive, setLocalAlwaysActive] = useState(formSettings.alwaysActive);
  const [localP1Start, setLocalP1Start] = useState(formSettings.period1Start);
  const [localP1End, setLocalP1End] = useState(formSettings.period1End);
  const [localP2Start, setLocalP2Start] = useState(formSettings.period2Start);
  const [localP2End, setLocalP2End] = useState(formSettings.period2End);

  useEffect(() => {
    // Force clear old mock data from cache
    if (localStorage.getItem('examiner_payment_submissions') === JSON.stringify(INITIAL_SUBMISSIONS)) {
      localStorage.removeItem('examiner_payment_submissions');
    }
  }, []);
  useEffect(() => {
    setLocalAlwaysActive(formSettings.alwaysActive);
    setLocalP1Start(formSettings.period1Start);
    setLocalP1End(formSettings.period1End);
    setLocalP2Start(formSettings.period2Start);
    setLocalP2End(formSettings.period2End);
  }, [formSettings]);

  // Check if form is open to public submissions based on set calendar ranges
  const isFormActive = () => {
    const settings = formSettings;
    if (settings.alwaysActive) return true;
    const today = new Date().getDate(); // 1-31
    const inPeriod1 = today >= settings.period1Start && today <= settings.period1End;
    const inPeriod2 = today >= settings.period2Start && today <= settings.period2End;
    return inPeriod1 || inPeriod2;
  };

  // Admin state persistence to LocalStorage
  useEffect(() => {
    localStorage.setItem('examiner_admin_active', String(isAdminMode));
  }, [isAdminMode]);

  // Persist admin system users list
  useEffect(() => {
    localStorage.setItem('examiner_admin_users', JSON.stringify(users));
  }, [users]);

  // Persist form calendar settings
  useEffect(() => {
    localStorage.setItem('examiner_form_settings', JSON.stringify(formSettings));
  }, [formSettings]);

  // Sync state triggers to LocalStorage
  useEffect(() => {
    localStorage.setItem('examiner_sync_method', syncMethod);
  }, [syncMethod]);

  useEffect(() => {
    localStorage.setItem('google_appscript_url', appScriptUrl);
  }, [appScriptUrl]);

  // Save to local storage whenever state changes
  useEffect(() => {
    localStorage.setItem('examiner_payment_submissions', JSON.stringify(submissions));
  }, [submissions]);

  // Load payments from google sheet
  const handleFetchFromSheets = async (token: string | null = googleToken) => {
    if (syncMethod === 'appscript') {
      if (!appScriptUrl || !appScriptUrl.trim()) {
        // Soft exit during initialization to not annoy the user with red blocks
        return;
      }
      setSyncState('syncing');
      setSyncMessage(lang === 'en' ? 'Fetching data from Google Sheets via Apps Script...' : 'গুগল অ্যাপস স্ক্রিপ্ট দিয়ে শিট থেকে তথ্য সংগ্রহ করা হচ্ছে...');

      const res = await fetchSubmissionsFromAppsScript(appScriptUrl);
      if (res.success && res.data) {
        setSubmissions(res.data);
        setSyncState('success');
        setSyncMessage(lang === 'en' ? 'Loaded live data from Google Sheets.' : 'গুগল শিট থেকে ডেটা লোড করা হয়েছে।');
      } else if (!res.success) {
        setSyncState('error');
        setSyncMessage(res.message);
      }
      return;
    }

    const activeToken = token || getCachedAccessToken();
    if (!activeToken) return;
    
    setSyncState('syncing');
    setSyncMessage(lang === 'en' ? 'Fetching data from Google Sheets...' : 'গুগল শিট থেকে তথ্য সংগ্রহ করা হচ্ছে...');

    const res = await fetchSubmissionsFromSheets(activeToken);
    if (res.success && res.data) {
      setSubmissions(res.data);
      setSyncState('success');
      setSyncMessage(lang === 'en' ? 'Loaded live data from Google Sheets.' : 'গুগল শিট থেকে ডেটা লোড করা হয়েছে।');
    } else if (!res.success) {
      setSyncState('error');
      setSyncMessage(res.message);
    }
  };

  // Load user registrations from google sheet
  const handleFetchUsersFromSheets = async (token: string | null = googleToken) => {
    if (syncMethod === 'appscript') {
      if (!appScriptUrl || !appScriptUrl.trim()) return;
      const res = await fetchUsersFromAppsScript(appScriptUrl);
      if (res.success && res.data) {
        if (res.data.length > 0) {
          setUsers(res.data);
        } else {
          await syncUsersToAppsScript(appScriptUrl, users);
        }
      }
      return;
    }

    const activeToken = token || getCachedAccessToken();
    if (!activeToken) return;

    const res = await fetchUsersFromSheets(activeToken);
    if (res.success && res.data) {
      if (res.data.length > 0) {
        setUsers(res.data);
      } else {
        // Sheet is empty, synchronize current local users upwards to Google Sheets to seed it!
        await syncAllUsersToSheets(users, activeToken);
      }
    }
  };

  // Auto-fetch Apps Script or OAuth on load or when config changes
  useEffect(() => {
    if (appScriptUrl && appScriptUrl.trim()) {
      handleFetchFromSheets();
      handleFetchUsersFromSheets();
    }
  }, [appScriptUrl]);

  // Synchronize helper (OAuth Flow)
  const handleSyncToSheets = async (currentToken: string | null = googleToken, currentSubmissions: Submission[] = submissions) => {
    const activeToken = currentToken || getCachedAccessToken();
    if (!activeToken) {
      setSyncState('error');
      setSyncMessage(lang === 'en' ? 'Sign in to direct data to Google Sheets.' : 'গুগল শিটে ডেটা পাঠাতে আগে লগইন করুন।');
      return;
    }

    setSyncState('syncing');
    setSyncMessage(lang === 'en' ? 'Writing spreadsheet data to Google Sheets...' : 'গুগল শিটে ডাটা সংরক্ষণ করা হচ্ছে...');

    const res = await syncAllSubmissionsToSheets(currentSubmissions, activeToken);
    if (res.success) {
      setSyncState('success');
      setSyncMessage(res.message);
    } else {
      setSyncState('error');
      setSyncMessage(res.message);
    }
  };

  // Synchronize helper (Apps Script Flow)
  const handleSyncToAppsScript = async (
    url: string = appScriptUrl, 
    currentSubmissions: Submission[] = submissions,
    isBackground = false
  ) => {
    if (!url || !url.trim()) {
      if (!isBackground) {
        setSyncState('error');
        setSyncMessage(lang === 'en' ? 'Please configure your Apps Script Web App URL below.' : 'অনুগ্রহ করে নিচে আপনার গুগল অ্যাপস স্ক্রিপ্ট ওয়েব অ্যাপ URL দিন।');
      }
      return;
    }

    setSyncState('syncing');
    setSyncMessage(lang === 'en' ? 'Syncing to Google Sheet via Apps Script...' : 'অ্যাপস স্ক্রিপ্ট পাঠিয়ে গুগল শিট আপডেট করা হচ্ছে...');

    const res = await syncToAppsScript(url, currentSubmissions);
    if (res.success) {
      setSyncState('success');
      setSyncMessage(res.message);
    } else {
      if (isBackground) {
        // Safe silent state for background auto-syncs
        setSyncState('idle');
        setSyncMessage('');
      } else {
        setSyncState('error');
        setSyncMessage(res.message);
      }
    }
  };

  // For Apps Script, we rely on immediate surgical single-action syncing (form submit append, and approve/reject status change updates)
  // to prevent background clearContent() from wiping other spreadsheet data. Full sync remains available via the manual Sync Sheets button.

  // Connect Google Sheets
  const handleGoogleConnect = async () => {
    try {
      setSyncState('syncing');
      setSyncMessage(lang === 'en' ? 'Connecting to Google Sheets...' : 'গুগল শিটে সংযোগ করা হচ্ছে...');
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        setSyncState('success');
        setSyncMessage(lang === 'en' ? 'Google Account Connected successfully!' : 'গুগল অ্যাকাউন্ট সফলভাবে সংযুক্ত হয়েছে!');
        // Fetch sheets data immediately!
        await handleFetchFromSheets(result.accessToken);
        await handleFetchUsersFromSheets(result.accessToken);
      }
    } catch (err: any) {
      setSyncState('error');
      setSyncMessage(err.message || 'Authentication flow was cancelled.');
    }
  };

  // Disconnect Google Sheets
  const handleGoogleDisconnect = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setGoogleToken(null);
    setSyncState('idle');
    setSyncMessage(lang === 'en' ? 'Google Sheets integration disconnected.' : 'গুগল শিট সংযোগ বিচ্ছিন্ন করা হয়েছে।');
  };

  // Handle status update and trigger automated notification
  const handleUpdateStatus = (id: string, nextStatus: 'Pending' | 'Approved' | 'Rejected') => {
    // Find target submission details for email trigger
    const targetSub = submissions.find(sub => sub.id === id);
    
    setSubmissions(prev => 
      prev.map(sub => sub.id === id ? { ...sub, status: nextStatus } : sub)
    );

    // If Google Apps Script Web App URL is configured, trigger automatic status update with email notification if approved/rejected!
    if (targetSub && appScriptUrl && appScriptUrl.trim()) {
      const isEmailTransition = (nextStatus === 'Approved' || nextStatus === 'Rejected');
      const emailStatusName = isEmailTransition
        ? (lang === 'en' ? 'Updating status & dispatching email...' : 'স্ট্যাটাস আপডেট এবং স্বয়ংক্রিয় ইমেইল পাঠানো হচ্ছে...')
        : (lang === 'en' ? 'Updating status...' : 'স্ট্যাটাস আপডেট করা হচ্ছে...');
      
      setSyncState('syncing');
      setSyncMessage(emailStatusName);

      fetch(appScriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          action: 'status_change',
          status: nextStatus,
          submission: {
            ...targetSub,
            status: nextStatus
          }
        })
      })
      .then(() => {
        setSyncState('success');
        if (isEmailTransition) {
          setSyncMessage(lang === 'en' ? `Success! Automatic email notification triggered for ${targetSub.email}` : `সফল হয়েছে! ${targetSub.email} ঠিকানায় স্বয়ংক্রিয় নোটিফিকেশন ইমেইল পাঠানো হয়েছে `);
        } else {
          setSyncMessage(lang === 'en' ? 'Success! Status updated on Google Sheet.' : 'সফল হয়েছে! গুগল শিটে স্ট্যাটাস আপডেট করা হয়েছে।');
        }
      })
      .catch((err) => {
        console.error('Status sync background error:', err);
        setSyncState('idle');
      });
    }
  };

  // Handle delete
  const handleDeleteSubmission = async (id: string) => {
    const prev = [...submissions];
    const remaining = prev.filter(sub => sub.id !== id);
    const updatedSubmissions = remaining.map((sub, index) => ({
      ...sub,
      sl: index + 1
    }));
    
    setSubmissions(updatedSubmissions);

    // Auto sync deletion to cloud
    if (syncMethod === 'appscript' && appScriptUrl && appScriptUrl.trim() !== '') {
      setSyncState('syncing');
      setSyncMessage(lang === 'en' ? 'Syncing deletion to Google Sheets via Apps Script...' : 'লোকাল ডেটা মুছে ফেলা গুগল শিটে সিঙ্ক হচ্ছে (Apps Script)...');
      syncToAppsScript(appScriptUrl, updatedSubmissions)
        .then((res) => {
          if (res.success) {
            setSyncState('success');
            setSyncMessage(lang === 'en' ? 'Success! Entry removed locally and from Google Sheets.' : 'সফল! লোকাল এবং গুগল শিট উভয় স্থান থেকেই এন্ট্রি রিমুভ করা হয়েছে।');
          } else {
            setSyncState('error');
            setSyncMessage(lang === 'en' ? `Apps Script sync failed: ${res.message}` : `অ্যাপস স্ক্রিপ্ট ডিলেশন আপডেট ফেইল হয়েছে: ${res.message}`);
          }
        })
        .catch((err) => {
          setSyncState('error');
          setSyncMessage(lang === 'en' ? `Apps Script sync crashed: ${err.message}` : `অ্যাপস স্ক্রিপ্ট ডিলেশন ক্র্যাশ করেছে: ${err.message}`);
        });
    }
  };

  // Handle clear all
  const handleClearAllSubmissions = () => {
    setSubmissions([]);
  };

  // Add sub-admin user
  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserAddError('');
    if (!newEmail.trim() || !newPassword.trim()) return;

    if (newPassword.length < 4) {
      setUserAddError(lang === 'en' ? 'Password must be at least 4 characters long!' : 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে!');
      return;
    }

    const emailExist = users.some(u => u.email.toLowerCase() === newEmail.trim().toLowerCase());
    if (emailExist) {
      setUserAddError(lang === 'en' ? 'User with this email already exists!' : 'এই ইমেইল দিয়ে অলরেডি ইউজার তৈরি করা আছে!');
      return;
    }

    setUsers(prev => [...prev, { email: newEmail.trim().toLowerCase(), password: newPassword.trim() }]);
    setNewEmail('');
    setNewPassword('');
    alert(lang === 'en' ? 'Co-Administrator account created successfully!' : 'সহকারী এডমিন অ্যাকাউন্টটি সফলভাবে তৈরি করা হয়েছে!');
  };

  // Delete sub-admin user
  const handleDeleteUser = (email: string) => {
    if (email.toLowerCase() === loggedInUser.toLowerCase()) {
      alert(lang === 'en' ? 'You cannot delete your own logged-in session!' : 'আপনি চলন্ত এডমিন সেশন নিজে ডিলিট করতে পারবেন না!');
      return;
    }
    setUsers(prev => prev.filter(u => u.email.toLowerCase() !== email.toLowerCase()));
  };

  // Add submission from form
  const handleAddSubmission = (formData: Omit<Submission, 'sl' | 'id' | 'timestamp' | 'status'> & { activeWindow?: 'Window A' | 'Window B' }) => {
    // Current timezone-consistent local timestamp
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    // Format requested: DD.MM.YYYY
    const timestampStr = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;

    // Automatically match Period/Window based on current date and schedule
    let defaultCalculatedWindow: 'Window A' | 'Window B' = 'Window A';
    const today = now.getDate();
    if (formSettings.alwaysActive) {
      if (today > 15) {
        defaultCalculatedWindow = 'Window B';
      } else {
        defaultCalculatedWindow = 'Window A';
      }
    } else {
      if (today >= formSettings.period1Start && today <= formSettings.period1End) {
        defaultCalculatedWindow = 'Window A';
      } else if (today >= formSettings.period2Start && today <= formSettings.period2End) {
        defaultCalculatedWindow = 'Window B';
      } else {
        defaultCalculatedWindow = today > 15 ? 'Window B' : 'Window A';
      }
    }

    const assignedWindow = formData.activeWindow || defaultCalculatedWindow;

    const newSub: Submission = {
      sl: submissions.length + 1,
      id: `sub-${Date.now()}`,
      timestamp: timestampStr,
      ...formData,
      nagadNumber: formData.nagadNumber,
      mobileNumber: formData.mobileNumber,
      status: 'Pending', // Initial requests default to Pending approval
      activeWindow: assignedWindow
    };

    setSubmissions(prev => [...prev, newSub]);

    // If Google Apps Script Web App URL is configured, trigger automatic append of this single submission!
    if (appScriptUrl && appScriptUrl.trim()) {
      const pendingMessage = lang === 'en' ? 'Syncing new submission to Google Sheet...' : 'নতুন আবেদনটি গুগল শিটে পাঠানো হচ্ছে...';
      setSyncState('syncing');
      setSyncMessage(pendingMessage);

      fetch(appScriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          action: 'add_submission',
          submission: {
            ...newSub,
            nagadNumber: "'" + newSub.nagadNumber,
            mobileNumber: "'" + newSub.mobileNumber
          },
          // Support direct apps script payloads at the root level of the JSON
          sl: newSub.sl,
          timestamp: newSub.timestamp,
          email: newSub.email,
          tPin: newSub.tPin,
          fullName: newSub.fullName,
          institution: newSub.institution,
          programs: newSub.programs,
          nagadNumber: "'" + newSub.nagadNumber,
          mobileNumber: "'" + newSub.mobileNumber,
          status: newSub.status,
          activeWindow: newSub.activeWindow
        })
      })
      .then(() => {
        setSyncState('success');
        setSyncMessage(lang === 'en' ? 'Successfully added to Google Sheets (Pending status)!' : 'সফলভাবে গুগল শিটে যুক্ত হয়েছে (Pending অবস্থায়)!');
        handleFetchFromSheets(); // Refresh data from sheet
      })
      .catch((err) => {
        console.error('Single submission append error:', err);
        setSyncState('idle');
      });
    }
  };

  // Auto-generate realistic mock claim
  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col font-sans antialiased" id="portal-root-wrapper">
      {isAdminMode ? (
        <AdminPanel
          submissions={submissions}
          onUpdateStatus={handleUpdateStatus}
          onDelete={handleDeleteSubmission}
          onClearAll={handleClearAllSubmissions}
          lang={lang}
          setLang={setLang}
          setIsAdminMode={setIsAdminMode}
          appScriptUrl={appScriptUrl}
          setAppScriptUrl={setAppScriptUrl}
          syncMethod={syncMethod}
          setSyncMethod={setSyncMethod}
          handleAddSubmission={handleAddSubmission}
          googleUser={googleUser}
          googleToken={googleToken}
          syncState={syncState}
          syncMessage={syncMessage}
          handleSyncToSheets={handleSyncToSheets}
          handleGoogleConnect={handleGoogleConnect}
          handleGoogleDisconnect={handleGoogleDisconnect}
          handleSyncToAppsScript={handleSyncToAppsScript}
          handleFetchFromSheets={handleFetchFromSheets}
          availablePrograms={availablePrograms}
          setAvailablePrograms={setAvailablePrograms}
          formSettings={formSettings}
          setFormSettings={setFormSettings}
        />
      ) : (
        <div className="flex flex-col min-h-screen" id="normal-user-view">
      
      {/* Primary Top Header Ribbon */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-xs" id="applet-navigation-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            
            {/* Left Brand Identity */}
            <div className="flex items-center gap-3">
              <div className="bg-amber-500 rounded-xl p-2 text-white shadow-sm flex items-center justify-center">
                <Coins size={22} className="animate-pulse" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-gray-900 leading-tight tracking-tight flex items-center gap-1.5 font-sans">
                  <span>Examiner Payment Portal</span>
                </h1>
                <p className="text-[11px] text-gray-400 mt-0.5 hidden xs:block">
                  {lang === 'en' ? 'Online script evaluation payment claims processing system' : 'অফলাইন ও অনলাইন খাতা মূল্যায়ন সম্মানী প্রক্রিয়াকরণ'}
                </p>
              </div>
            </div>

            {/* Right Controls: Lang Toggle & Admin Cog */}
            <div className="flex items-center gap-3">
              {isAdminMode ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSyncConfig(!showSyncConfig)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      showSyncConfig
                        ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                        : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100/60'
                    }`}
                    title={lang === 'en' ? 'Toggle Spreadsheet Sync Config' : 'গুগল শিট সিঙ্ক সেটিংস চালু/বন্ধ করুন'}
                  >
                    <Settings size={13} className={showSyncConfig ? "animate-spin" : ""} />
                    <span className="hidden sm:inline">
                      {lang === 'en' ? 'Config' : 'সেটিংস'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdminMode(false);
                      setShowSyncConfig(false);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-all cursor-pointer"
                    title={lang === 'en' ? 'Log out of Admin Panel' : 'অ্যাডমিন ড্যাশবোর্ড থেকে বের হয়ে যান'}
                  >
                    <LogOut size={13} />
                    <span>
                      {lang === 'en' ? 'Exit Admin' : 'অ্যাডমিন বিদায়'}
                    </span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAdminPassword('');
                    setPasswordError('');
                    setShowPasswordModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-250 bg-white text-gray-750 hover:bg-gray-50 text-xs font-bold transition-all cursor-pointer shadow-xs"
                  title={lang === 'en' ? 'Admin authentication required to view listings' : 'আবেদনসমূহ দেখতে অ্যাডমিন পাসওয়ার্ড দিন'}
                >
                  <Lock size={13} className="text-gray-500" />
                  <span>
                    {lang === 'en' ? 'Admin Portal' : 'অ্যাডমিন পোর্টাল'}
                  </span>
                </button>
              )}

              {/* English & Bangla Toggle */}
              <div className="flex items-center border border-gray-250 bg-gray-50 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    lang === 'en' 
                      ? 'bg-white text-amber-600 shadow-xs border border-gray-200' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    lang === 'bn' 
                      ? 'bg-white text-amber-600 shadow-xs border border-gray-200' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  বাং
                </button>
              </div>

            </div>

          </div>
        </div>
      </header>

      {/* Main Container Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8" id="portal-dashboard-main">
        
        {/* Dynamic Warning Alert inside Sandbox environment */}
        {isAdminMode && (
          <div className="bg-amber-50/50 border border-amber-200/60 rounded-xl p-3 mb-6 flex gap-3 text-xs text-amber-800" id="sandbox-sync-announcement">
            <Info size={16} className="shrink-0 text-amber-600 mt-0.5" />
            <div>
              <span className="font-semibold">
                {lang === 'en' ? 'Interactive Spreadsheet Sync Simulation:' : 'স্প্রেডশিট ডেটা লাইভ সমন্বয় সিমুলেশন:'}
              </span>{' '}
              <span>
                {lang === 'en' 
                  ? 'Every time you submit the form, data is appended immediately into the spreadsheet ledger view. You can review, approve, reject, delete, or generate CSV sheets matching the Google Sheet screenshot exactly.'
                  : 'পেমেন্ট আবেদন ফর্ম জমা দিলে সেটি সাথে সাথে নিচের স্প্রেডশিট লেজারে যুক্ত হয়। আপনি যেকোনো এন্ট্রি অনুমোদন বা প্রত্যাখ্যান করতে পারেন।'}
              </span>
            </div>
          </div>
        )}

        {/* Stacked Layout on a Single Beautiful Canvas screen */}
        <div className="space-y-12">
          {/* Section 1: Payment registration claim form */}
          <div>
            <FormView 
              onSubmit={handleAddSubmission} 
              lang={lang} 
              availablePrograms={availablePrograms}
              isFormActive={isFormActive()}
              existingSubmissions={submissions}
              formSettings={formSettings}
            />
          </div>

          {/* Section 2: Interactive Real-Time Live Sync Spreadsheet Ledger */}
          {false && (
            <div className="border-t border-gray-200 pt-8" id="live-ledger-section">
            {showSyncConfig && (
              <>
                <div className="mb-4 animate-fade-in">
                  <h3 className="text-lg font-bold text-gray-900 tracking-tight flex items-center gap-2">
                    <FileSpreadsheet className="text-amber-500" size={20} />
                    <span>{lang === 'en' ? 'Active Spreadsheet Database (Live Sync)' : 'সক্রিয় স্প্রেডশিট ডাটাবেজ (লাইভ সিঙ্ক)'}</span>
                  </h3>
                  <p className="text-xs text-gray-500">
                    {lang === 'en' 
                      ? 'All form submissions are automatically synched downstream into the online spreadsheet representation below.' 
                      : 'সকল আবেদন সরাসরি নিচের স্প্রেডশিটে রিয়েল-টাইমে যুক্ত হয়ে যায়।'}
                  </p>
                </div>

                {/* Google Sheets Connection Control Card */}
                <div className="mb-6 bg-white rounded-xl border border-gray-250 shadow-xs overflow-hidden">
                  {/* Method choice Tabs */}
                  {/* Method choice Tabs removed */}
                  <div className="p-4 sm:p-6">
                    {syncMethod === 'appscript' ? (
                      <div className="space-y-4">
                        {/* Header Details */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                          <div>
                            <h4 className="text-sm font-bold text-gray-800">
                              {lang === 'en' ? 'Google Apps Script Web App Integration' : 'গুগল অ্যাপস স্ক্রিপ্ট ওয়েব অ্যাপ সমন্বয়'}
                            </h4>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {lang === 'en' 
                                ? 'Connects the form straight to your Google Sheet without prompt approvals. Perfect for public claims.' 
                                : 'এর মাধ্যমে খাতা মূল্যায়নকারী পরীক্ষকগণ সরাসরি গুগল শিটে ডেটা জমা দিতে পারবেন।'}
                            </p>
                          </div>
                          
                          {/* Live Sync Badge if URL is configured */}
                          {appScriptUrl ? (
                            <span className="self-start md:self-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-emerald-100 text-emerald-800 font-bold">
                              ● {lang === 'en' ? 'Active App Script Link' : 'সক্রিয় অ্যাপ স্ক্রিপ্ট লিংক'}
                            </span>
                          ) : (
                            <span className="self-start md:self-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-amber-50 text-amber-800 border border-amber-200 font-bold animate-pulse">
                              ⚠️ {lang === 'en' ? 'URL Configuration Needed' : 'কনফিগারেশন করা বাকি'}
                            </span>
                          )}
                        </div>

                        {/* Step-by-step Setup instructions */}
                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs text-gray-650 space-y-2.5">
                          <h5 className="font-bold text-gray-800 text-[12px] flex items-center gap-1.5">
                            <Info size={14} className="text-amber-500" />
                            <span>{lang === 'en' ? 'Google Sheets Apps Script Setup Instructions (Code.gs):' : 'গুগল স্প্রেডশিটে অ্যাপস স্ক্রিপ্ট সেটআপ করার উপায়:'}</span>
                          </h5>
                          <ol className="list-decimal pl-4.5 space-y-1.5 line-height-relaxed">
                            <li>
                              {lang === 'en' ? 'Open your targeted Google Sheet: ' : 'প্রথমে আপনার গুগল শিটটি ব্রাউজারে সাইন ইন করুন: '}
                              <a 
                                href={`https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}`} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="font-mono text-amber-600 hover:underline font-bold select-all bg-amber-50/50 px-1.5 py-0.5 rounded"
                              >
                                docs.google.com/spreadsheets/d/{SPREADSHEET_ID}
                              </a>
                            </li>
                            <li>
                              {lang === 'en' ? 'In the top menu, click ' : 'উপরের মেনুবার থেকে '}
                              <span className="font-bold text-gray-800">{lang === 'en' ? 'Extensions ➔ Apps Script' : 'Extensions ➔ Apps Script'}</span> 
                              {lang === 'en' ? ' (this opens the Google Apps Script project editor).' : ' এ ক্লিক করুন।'}
                            </li>
                            <li>
                              {lang === 'en' ? 'Delete any default script template Code, and paste the code copied below:' : 'আগের সব কোড মুছে দিয়ে নিচের কোডটি হুবহু কপি করে সেখানে পেস্ট করুন:'}
                            </li>
                          </ol>

                          {/* Code Snippet Copier */}
                          <div className="relative mt-2">
                            <pre className="bg-[#1e1e2e] text-[#cdd6f4] p-3 rounded-lg text-[10px] font-mono leading-relaxed overflow-x-auto max-h-48 border border-slate-700">
    {`function doGet(e) {
      try {
        var action = e.parameter.action;
        var ss = SpreadsheetApp.openById("${SPREADSHEET_ID}");
        if (action === "get_submissions") {
          var sheet = ss.getSheetByName("${SHEET_NAME}");
          if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
          var rows = sheet.getDataRange().getValues();
          if (rows.length <= 1) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
          var headers = rows[0].map(function(h) { return h.toString().trim(); });
          var list = [];
          for (var i = 1; i < rows.length; i++) {
            var row = rows[i];
            if (!row || row.length === 0) continue;
            var item = {};
            for (var j = 0; j < headers.length; j++) {
              item[headers[j]] = row[j];
            }
            list.push(item);
          }
          return ContentService.createTextOutput(JSON.stringify(list)).setMimeType(ContentService.MimeType.JSON);
        }
        if (action === "get_users") {
          var sheet = ss.getSheetByName("Users");
          if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
          var rows = sheet.getDataRange().getValues();
          if (rows.length <= 1) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
          var headers = rows[0].map(function(h) { return h.toString().trim(); });
          var list = [];
          for (var i = 1; i < rows.length; i++) {
            var row = rows[i];
            if (!row || row.length === 0) continue;
            var item = {};
            for (var j = 0; j < headers.length; j++) {
              item[headers[j]] = row[j];
            }
            list.push(item);
          }
          return ContentService.createTextOutput(JSON.stringify(list)).setMimeType(ContentService.MimeType.JSON);
        }
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Invalid Action" })).setMimeType(ContentService.MimeType.JSON);
      } catch (err) {
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    function doPost(e) {
      try {
        var rawData = e.postData.contents;
        var data = JSON.parse(rawData);
        var ss = SpreadsheetApp.openById("${SPREADSHEET_ID}");
        
        if (Array.isArray(data)) {
          syncSubmissionsHelper(ss, data);
          return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
        }
        
        if (data && data.action === 'sync_users') {
          var sheet = ss.getSheetByName("Users");
          if (!sheet) sheet = ss.insertSheet("Users");
          sheet.clear();
          sheet.appendRow(["SL", "ID", "Password"]);
          var arr = data.users || [];
          for (var i = 0; i < arr.length; i++) {
            sheet.appendRow([i + 1, arr[i].email, arr[i].password]);
          }
          return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
        }
        
        if (data && data.action === 'status_change') {
          var sheet = ss.getSheetByName("${SHEET_NAME}");
          if (sheet) {
            var sub = data.submission;
            var newStatus = data.status;
            var lastRow = sheet.getLastRow();
            if (lastRow > 1) {
              var range = sheet.getRange(2, 4, lastRow - 1, 1);
              var tPins = range.getValues();
              for (var r = 0; r < tPins.length; r++) {
                if (tPins[r][0] == sub.tPin) {
                  sheet.getRange(r + 2, 10).setValue(newStatus);
                  break;
                }
              }
            }
          }
          return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
        }
        
        if (data && data.action === 'add_submission') {
          var sheet = ss.getSheetByName("${SHEET_NAME}");
          if (!sheet) {
            sheet = ss.insertSheet("${SHEET_NAME}");
            sheet.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status']);
          }
          var s = data.submission;
          var programs = Array.isArray(s.programs) ? s.programs.join(', ') : s.programs;
          sheet.appendRow([
            sheet.getLastRow(),
            s.timestamp || new Date().toISOString(),
            s.email,
            s.tPin,
            s.fullName,
            s.institution,
            programs,
            s.nagadNumber,
            s.mobileNumber,
            s.status
          ]);
          return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
        }
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Unknown POST Action" })).setMimeType(ContentService.MimeType.JSON);
      } catch (err) {
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    function syncSubmissionsHelper(ss, submissions) {
      var sheet = ss.getSheetByName("${SHEET_NAME}");
      if (!sheet) sheet = ss.insertSheet("${SHEET_NAME}");
      sheet.clear();
      sheet.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status']);
      for (var i = 0; i < submissions.length; i++) {
        var s = submissions[i];
        var programs = Array.isArray(s.programs) ? s.programs.join(', ') : s.programs;
        sheet.appendRow([
          s.sl,
          s.timestamp || new Date().toISOString(),
          s.email,
          s.tPin,
          s.fullName,
          s.institution,
          programs,
          s.nagadNumber,
          s.mobileNumber,
          s.status
        ]);
      }
    }`}
                            </pre>
                            
                            <button
                                type="button"
                                onClick={() => {
                                  const code = `function doGet(e) {
  try {
    var action = e.parameter.action;
    var ss = SpreadsheetApp.openById("${SPREADSHEET_ID}");
    if (action === "get_submissions") {
      var sheet = ss.getSheetByName("${SHEET_NAME}");
      if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
      var rows = sheet.getDataRange().getValues();
      if (rows.length <= 1) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
      var headers = rows[0].map(function(h) { return h.toString().trim(); });
      var list = [];
      for (var i = 1; i < rows.length; i++) {
        var row = rows[i];
        if (!row || row.length === 0) continue;
        var item = {};
        for (var j = 0; j < headers.length; j++) {
          item[headers[j]] = row[j];
        }
        list.push(item);
      }
      return ContentService.createTextOutput(JSON.stringify(list)).setMimeType(ContentService.MimeType.JSON);
    }
    if (action === "get_users") {
      var sheet = ss.getSheetByName("Users");
      if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
      var rows = sheet.getDataRange().getValues();
      if (rows.length <= 1) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
      var headers = rows[0].map(function(h) { return h.toString().trim(); });
      var list = [];
      for (var i = 1; i < rows.length; i++) {
        var row = rows[i];
        if (!row || row.length === 0) continue;
        var item = {};
        for (var j = 0; j < headers.length; j++) {
          item[headers[j]] = row[j];
        }
        list.push(item);
      }
      return ContentService.createTextOutput(JSON.stringify(list)).setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Invalid Action" })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var rawData = e.postData.contents;
    var data = JSON.parse(rawData);
    var ss = SpreadsheetApp.openById("${SPREADSHEET_ID}");
    
    if (Array.isArray(data)) {
      syncSubmissionsHelper(ss, data);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (data && data.action === 'sync_users') {
      var sheet = ss.getSheetByName("Users");
      if (!sheet) sheet = ss.insertSheet("Users");
      sheet.clear();
      sheet.appendRow(["SL", "ID", "Password"]);
      var arr = data.users || [];
      for (var i = 0; i < arr.length; i++) {
        sheet.appendRow([i + 1, arr[i].email, arr[i].password]);
      }
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (data && data.action === 'status_change') {
      var sheet = ss.getSheetByName("${SHEET_NAME}");
      if (sheet) {
        var sub = data.submission;
        var newStatus = data.status;
        var lastRow = sheet.getLastRow();
        if (lastRow > 1) {
          var range = sheet.getRange(2, 4, lastRow - 1, 1);
          var tPins = range.getValues();
          for (var r = 0; r < tPins.length; r++) {
            if (tPins[r][0] == sub.tPin) {
              sheet.getRange(r + 2, 10).setValue(newStatus);
              break;
            }
          }
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (data && data.action === 'add_submission') {
      var sheet = ss.getSheetByName("${SHEET_NAME}");
      if (!sheet) {
        sheet = ss.insertSheet("${SHEET_NAME}");
        sheet.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status']);
      }
      var s = data.submission;
      var programs = Array.isArray(s.programs) ? s.programs.join(', ') : s.programs;
      sheet.appendRow([
        sheet.getLastRow(),
        s.timestamp || new Date().toISOString(),
        s.email,
        s.tPin,
        s.fullName,
        s.institution,
        programs,
        s.nagadNumber,
        s.mobileNumber,
        s.status
      ]);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Unknown POST Action" })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

function syncSubmissionsHelper(ss, submissions) {
  var sheet = ss.getSheetByName("${SHEET_NAME}");
  if (!sheet) sheet = ss.insertSheet("${SHEET_NAME}");
  sheet.clear();
  sheet.appendRow(['SL', 'Timestamp', 'Email Address', 'T-PIN', 'Name', 'Institution', 'Evaluating Programs', 'Nagad Wallet Number', 'Mobile Number', 'Status']);
  for (var i = 0; i < submissions.length; i++) {
    var s = submissions[i];
    var programs = Array.isArray(s.programs) ? s.programs.join(', ') : s.programs;
    sheet.appendRow([
      s.sl,
      s.timestamp || new Date().toISOString(),
      s.email,
      s.tPin,
      s.fullName,
      s.institution,
      programs,
      s.nagadNumber,
      s.mobileNumber,
      s.status
    ]);
  }
}`;
                                  navigator.clipboard.writeText(code);
                                  setCodeCopied(true);
                                  setTimeout(() => setCodeCopied(false), 2500);
                              }}
                              className="absolute top-2.5 right-2.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#313244] text-[#a6e3a1] hover:bg-[#45475a] transition cursor-pointer flex items-center gap-1 border border-slate-600"
                            >
                              <FileSpreadsheet size={12} />
                              <span>{codeCopied ? (lang === 'en' ? 'Copied! ✅' : 'কপি হয়েছে! ✅') : (lang === 'en' ? 'Copy Apps Script Code' : 'কোড কপি করুন')}</span>
                            </button>
                          </div>

                          <ol className="list-decimal pl-4.5 space-y-1.5 line-height-relaxed" start={4}>
                            <li>
                              {lang === 'en' 
                                ? "Click the blue 'Deploy' button on top ➔ select 'New deployment'." 
                                : "মেনুর উপরের কোণায় 'Deploy' বাটনে চাপ দিয়ে 'New deployment' সিলেক্ট করুন।"}
                            </li>
                            <li>
                              {lang === 'en' 
                                ? "Select gear icon ➔ 'Web App'. In settings select: 'Execute as: Me' (Authorized), and set 'Who has access: Anyone'." 
                                : "গিয়ার আইকনে ক্লিক করে 'Web App' টাইপ পছন্দ করুন। 'Execute as': Me এবং 'Who has access': Anyone দিয়ে ডিপ্লয় বাটনে দিন।"}
                            </li>
                            <li>
                              {lang === 'en' 
                                ? "Allow permissions if Google asks, then copy the generated 'Web App URL' and paste it directly in the input box below!" 
                                : "অনুমতি চাইলে আপনার গুগল অ্যাকাউন্ট দিয়ে এলাও করুন। সবশেষে জেনারেট হওয়া 'Web App URL' টি কপি করে নিচের ইনপুট বক্সে সেভ করুন!"}
                            </li>
                          </ol>
                        </div>

                        {/* Web App URL Input Form */}
                        <div className="pt-2 flex flex-col sm:flex-row items-end gap-3">
                          <div className="w-full space-y-1.5">
                            <label className="block text-xs font-semibold text-gray-700">
                              {lang === 'en' ? 'Google Apps Script Web App URL (Paste Here)' : 'গুগল অ্যাপস স্ক্রিপ্ট ওয়েব অ্যাপ URL (কপি করে এখানে দিন)'}
                            </label>
                            <input
                              type="url"
                              placeholder="https://script.google.com/macros/s/.../exec"
                              value={appScriptUrl}
                              onChange={(e) => setAppScriptUrl(e.target.value)}
                              className="w-full text-xs px-3.5 py-2.5 border border-gray-300 rounded-xl focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono text-gray-700"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSyncToAppsScript(appScriptUrl, submissions)}
                            disabled={syncState === 'syncing' || !appScriptUrl}
                            className="w-full sm:w-auto flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-xl transition shadow-xs cursor-pointer h-[38px] shrink-0"
                          >
                            <RefreshCw size={13} className={syncState === 'syncing' ? 'animate-spin' : ''} />
                            <span>{lang === 'en' ? 'Sync Sheets (Now)' : 'ম্যানুয়াল সিঙ্ক করুন'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      // Sign-in OAuth section (standard Sheets access token)
                      <div className="sm:flex sm:items-center sm:justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className={`p-2.5 rounded-xl text-white ${googleUser ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                            <Cloud size={20} className={syncState === 'syncing' ? 'animate-bounce' : ''} />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                              <span>{lang === 'en' ? 'Google Sheets Live Sync' : 'গুগল স্প্রেডশিট লাইভ সমন্বয়'}</span>
                              {googleUser ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-extrabold">
                                  🟢 {lang === 'en' ? 'CONNECTED' : 'সংযুক্ত'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] bg-red-100 text-red-700 font-extrabold animate-pulse">
                                  ⚠️ {lang === 'en' ? 'DISCONNECTED' : 'বিচ্ছিন্ন'}
                                </span>
                              )}
                            </h4>
                            
                            <div className="mt-1 text-xs text-gray-500 space-y-0.5">
                              <p className="flex items-center gap-1 font-mono text-[11px] text-gray-400">
                                <Lock size={10} />
                                <span>Spreadsheet ID: </span>
                                <span className="text-[#a16207] font-bold select-all bg-amber-50 px-1 py-0.2 rounded hover:underline">{SPREADSHEET_ID}</span>
                              </p>
                              <p className="flex items-center gap-1">
                                <span>Tab Name:</span>
                                <span className="font-bold text-slate-700">"{SHEET_NAME}"</span>
                              </p>
                              {googleUser && (
                                <p className="text-gray-400">
                                  {lang === 'en' ? 'Account:' : 'অ্যাকাউন্ট:'} <span className="font-bold text-gray-650">{googleUser.displayName || googleUser.email}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Connection Controls & Manual Sync triggers */}
                        <div className="w-full sm:w-auto shrink-0 flex flex-wrap gap-2 items-center mt-4 sm:mt-0">
                          {googleUser ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSyncToSheets()}
                                disabled={syncState === 'syncing'}
                                className="w-full sm:w-auto flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-4 bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-50 rounded-xl transition shadow-xs cursor-pointer focus:outline-none"
                              >
                                <RefreshCw size={13} className={syncState === 'syncing' ? 'animate-spin' : ''} />
                                <span>{lang === 'en' ? 'Sync Sheets (Now)' : 'ম্যানুয়াল সিঙ্ক করুন'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleGoogleDisconnect}
                                className="w-full sm:w-auto flex items-center justify-center gap-1 text-xs font-bold py-2.5 px-3.5 text-gray-505 hover:text-gray-700 hover:bg-gray-100 rounded-xl border border-gray-250 transition cursor-pointer focus:outline-none"
                              >
                                <LogOut size={13} />
                                <span>{lang === 'en' ? 'Disconnect' : 'লগ-আউট'}</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={handleGoogleConnect}
                              disabled={syncState === 'syncing'}
                              className="gsi-material-button w-full sm:w-auto shadow-sm flex items-center justify-center rounded-xl cursor-pointer border border-gray-250 hover:bg-gray-50 active:bg-gray-100 overflow-hidden"
                              style={{ margin: 0, padding: '10px 18px', backgroundColor: '#ffffff' }}
                            >
                              <div className="flex items-center gap-2">
                                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block', width: '18px', height: '18px' }}>
                                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                                </svg>
                                <span className="font-sans font-bold text-xs text-gray-700">{lang === 'en' ? 'Sign in with Google' : 'গুগল দিয়ে সাইন-ইন'}</span>
                              </div>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Status Alert Banner */}
                  {syncMessage && (
                    <div className={`px-4 py-2 text-xs border-t flex items-center gap-2 ${
                      syncState === 'syncing' ? 'bg-amber-50 text-amber-805 border-amber-100' :
                      syncState === 'success' ? 'bg-emerald-50/70 text-emerald-850 border-emerald-100' :
                      syncState === 'error' ? 'bg-rose-50 text-rose-900 border-rose-100' : 'bg-gray-50 text-gray-550 border-gray-150'
                    }`}>
                      {syncState === 'syncing' ? (
                        <RefreshCw size={12} className="animate-spin text-amber-600 shrink-0" />
                      ) : syncState === 'success' ? (
                        <CheckCircle size={12} className="text-emerald-600 shrink-0" />
                      ) : syncState === 'error' ? (
                        <AlertTriangle size={12} className="text-rose-500 shrink-0" />
                      ) : (
                        <Info size={12} className="text-gray-400 shrink-0" />
                      )}
                      <span className="font-medium text-gray-700">{syncMessage}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            <SpreadsheetView 
              submissions={submissions}
              onUpdateStatus={handleUpdateStatus}
              onDelete={handleDeleteSubmission}
              onClearAll={handleClearAllSubmissions}
              lang={lang}
              availablePrograms={availablePrograms}
            />
          </div>
          )}
        </div>

      </main>

      {/* Clean Footer */}
      <footer className="bg-white border-t border-gray-150 py-6" id="portal-system-footer">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-gray-400 font-sans">
          <span>© 2026</span>
        </div>
      </footer>
        </div>
      )}
      
      {/* Admin Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs animate-fade-in" id="admin-passcode-backdrop">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-scale-up" id="admin-passcode-dialog">
            
            {/* Header */}
            <div className="bg-amber-500 p-5 text-white flex justify-between items-center">
              <div className="flex items-center gap-2 select-none">
                <Lock size={18} />
                <span className="font-bold font-sans text-sm tracking-tight text-white">
                  {lang === 'en' ? 'Payment System Authorized Login' : 'পেমেন্ট সিস্টেম কর্মকর্তা অথরাইজেশন লগইন'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPasswordModal(false);
                  setPasswordError('');
                }}
                className="text-white/80 hover:text-white transition cursor-pointer"
                id="close-admin-modal-btn"
              >
                <X size={18} />
              </button>
            </div>
            
            {/* Form */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                const matchedUser = users.find(u => 
                  u.email.toLowerCase().trim() === adminEmail.toLowerCase().trim() && 
                  u.password === adminPassword
                );
                
                if (matchedUser) {
                  setIsAdminMode(true);
                  setShowPasswordModal(false);
                  setPasswordError('');
                  localStorage.setItem('examiner_logged_in_email', matchedUser.email);
                } else if (adminPassword === 'Raju@2348' && !adminEmail) {
                  // Fallback without email input
                  setIsAdminMode(true);
                  setShowPasswordModal(false);
                  setPasswordError('');
                  localStorage.setItem('examiner_logged_in_email', 'rajuhd13@gmail.com');
                } else if (adminPassword === 'Raju@2348' && adminEmail.toLowerCase().trim() === 'rajuhd13@gmail.com') {
                  // Admin email/pass match fallback
                  setIsAdminMode(true);
                  setShowPasswordModal(false);
                  setPasswordError('');
                  localStorage.setItem('examiner_logged_in_email', 'rajuhd13@gmail.com');
                } else {
                  setPasswordError(lang === 'en' ? 'Incorrect credentials! Hint: use Raju@2348' : 'ভুল ইমেইল বা পাসওয়ার্ড প্রবেশ করেছেন! ইঙ্গিত: Raju@2348 ব্যবহার করুন');
                }
              }}
              className="p-5 space-y-4"
              id="admin-login-form"
            >
              {/* Email field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-700">
                  {lang === 'en' ? 'User Email Address' : 'পরীক্ষক কর্মকর্তার ইমেইল'}
                </label>
                <div className="relative">
                  <input
                    type="email"
                    placeholder="e.g. rajuhd13@gmail.com"
                    autoFocus
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 pl-9 border border-gray-300 rounded-xl focus:border-amber-500 font-sans text-gray-800 focus:outline-none focus:ring-0"
                  />
                  <Mail className="absolute left-3 top-3 text-gray-400" size={13} />
                </div>
              </div>

              {/* Password field */}
              <div className="space-y-1.5" id="admin-pw-field-group">
                <label className="block text-xs font-bold text-gray-700">
                  {lang === 'en' ? 'Access Password' : 'গোপন পাসওয়ার্ড'}
                </label>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="••••••••"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 pl-9 border border-gray-300 rounded-xl focus:border-amber-500 font-mono text-gray-800 focus:outline-none focus:ring-0"
                    id="admin-password-input"
                  />
                  <Lock className="absolute left-3 top-3 text-gray-400" size={13} />
                </div>
                
                {passwordError && (
                  <p className="text-xs text-rose-600 font-bold" id="admin-error-text">
                    {passwordError}
                  </p>
                )}
                
                <p className="text-[10px] text-gray-400 font-sans pt-1 leading-relaxed" id="admin-help-tip">
                  {lang === 'en' 
                    ? 'Tip: enter email "rajuhd13@gmail.com" and password "Raju@2348" to verify.' 
                    : 'লগইন করতে ইমেইল "rajuhd13@gmail.com" এবং পাসওয়ার্ড "Raju@2348" ব্যবহার করুন।'}
                </p>
              </div>

              {/* Submit Control */}
              <div className="flex gap-2 pt-2 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(false);
                    setPasswordError('');
                  }}
                  className="px-4 py-2 border border-gray-300 text-xs font-bold text-gray-500 bg-white hover:bg-gray-55 rounded-xl transition cursor-pointer select-none font-sans"
                >
                  {lang === 'en' ? 'Cancel' : 'বাতিল'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-xs font-bold text-white rounded-xl transition shadow-sm cursor-pointer select-none font-sans"
                >
                  {lang === 'en' ? 'Login' : 'প্রবেশ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
