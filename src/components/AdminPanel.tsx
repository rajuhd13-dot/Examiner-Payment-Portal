import React, { useState, useEffect } from 'react';
import { Submission } from '../types';
import FormView from './FormView';
import SpreadsheetView from './SpreadsheetView';
import { 
  FileSpreadsheet, Info, Shield, RefreshCw, LogOut, CheckCircle, AlertTriangle, Cloud, Lock, X, Settings,
  Calendar, Users, Database, PlusCircle, Mail
} from 'lucide-react';
import { motion } from 'motion/react';
import { SPREADSHEET_ID, SHEET_NAME, syncAllUsersToSheets, fetchUsersFromSheets, fetchUsersFromAppsScript, syncUsersToAppsScript } from '../sheetsService';

interface AdminPanelProps {
  submissions: Submission[];
  onUpdateStatus: (id: string, nextStatus: 'Pending' | 'Approved' | 'Rejected') => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  lang: 'en' | 'bn';
  setLang: (lang: 'en' | 'bn') => void;
  setIsAdminMode: (active: boolean) => void;
  
  appScriptUrl: string;
  setAppScriptUrl: (url: string) => void;
  syncMethod: 'oauth' | 'appscript';
  setSyncMethod: (method: 'oauth' | 'appscript') => void;
  handleAddSubmission: (formData: any) => void;
  
  googleUser: any;
  googleToken: string | null;
  syncState: 'idle' | 'syncing' | 'success' | 'error';
  syncMessage: string;
  handleSyncToSheets: () => void;
  handleGoogleConnect: () => void;
  handleGoogleDisconnect: () => void;
  handleSyncToAppsScript: (url: string, subs: Submission[]) => void;
  handleFetchFromSheets: (token?: string | null) => Promise<void>;
  availablePrograms: string[];
  setAvailablePrograms: (programs: string[]) => void;
  formSettings: any;
  setFormSettings: (settings: any) => void;
}

export default function AdminPanel({
  submissions,
  onUpdateStatus,
  onDelete,
  onClearAll,
  lang,
  setLang,
  setIsAdminMode,
  appScriptUrl,
  setAppScriptUrl,
  syncMethod,
  setSyncMethod,
  handleAddSubmission,
  googleUser,
  googleToken,
  syncState,
  syncMessage,
  handleSyncToSheets,
  handleGoogleConnect,
  handleGoogleDisconnect,
  handleSyncToAppsScript,
  handleFetchFromSheets,
  availablePrograms,
  setAvailablePrograms,
  formSettings,
  setFormSettings
}: AdminPanelProps) {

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

  // Automatically fetch user logins registry from Apps Script web app URL on mount/load
  useEffect(() => {
    if (appScriptUrl && appScriptUrl.trim()) {
      fetchUsersFromAppsScript(appScriptUrl).then(res => {
        if (res.success && res.data && res.data.length > 0) {
          setUsers(res.data);
          localStorage.setItem('examiner_admin_users', JSON.stringify(res.data));
        }
      });
    }
  }, [appScriptUrl]);

  const [loggedInUser, setLoggedInUser] = useState<string>(() => {
    return localStorage.getItem('examiner_logged_in_email') || 'rajuhd13@gmail.com';
  });

  // Active Admin Sub-View Tab
  const [adminTab, setAdminTab] = useState<'manual_form' | 'data_record' | 'user_management' | 'form_settings' | 'programs_list'>('data_record');
  const [showSyncConfig, setShowSyncConfig] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  // Programs management
  const [newProgramInput, setNewProgramInput] = useState('');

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
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Sync state helpers
  useEffect(() => {
    setLocalAlwaysActive(formSettings.alwaysActive);
    setLocalP1Start(formSettings.period1Start);
    setLocalP1End(formSettings.period1End);
    setLocalP2Start(formSettings.period2Start);
    setLocalP2End(formSettings.period2End);
  }, [formSettings]);

  // Save admin users to local storage
  useEffect(() => {
    localStorage.setItem('examiner_admin_users', JSON.stringify(users));
  }, [users]);

  // Save form calendar settings
  useEffect(() => {
    localStorage.setItem('examiner_form_settings', JSON.stringify(formSettings));
  }, [formSettings]);

  const handleAddUser = async (e: React.FormEvent) => {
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

    const updated = [...users, { email: newEmail.trim().toLowerCase(), password: newPassword.trim() }];
    setUsers(updated);
    setNewEmail('');
    setNewPassword('');
    alert(lang === 'en' ? 'Co-Administrator account created successfully!' : 'সহকারী এডমিন অ্যাকাউন্টটি সফলভাবে তৈরি করা হয়েছে!');

    if (appScriptUrl && appScriptUrl.trim()) {
      const res = await syncUsersToAppsScript(appScriptUrl, updated);
      if (!res.success) {
        alert(lang === 'en' ? `Synced locally but failed to save to Google Sheets via Apps Script: ${res.message}` : `লোকালি সেভ হলেও গুগল শিটে সেভ করতে ব্যর্থ হয়েছে: ${res.message}`);
      }
    }
  };

  const handleDeleteUser = async (email: string) => {
    if (email.toLowerCase() === loggedInUser.toLowerCase()) {
      alert(lang === 'en' ? 'You cannot delete your own logged-in session!' : 'আপনি চলন্ত এডমিন সেশন নিজে ডিলিট করতে পারবেন না!');
      return;
    }
    const updated = users.filter(u => u.email.toLowerCase() !== email.toLowerCase());
    setUsers(updated);

    if (appScriptUrl && appScriptUrl.trim()) {
      const res = await syncUsersToAppsScript(appScriptUrl, updated);
        if (!res.success) {
          alert(lang === 'en' ? `Deleted locally but failed to update Google Sheets via Apps Script: ${res.message}` : `লোকালি ডিলিট হলেও গুগল শিটে আপডেট করতে ব্যর্থ হয়েছে: ${res.message}`);
        }
      }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col lg:flex-row flex-1" id="admin-dashboard-container">
      
      {/* DESKTOP SIDEBAR WITH ELEVATED PREMIUM MODERN GRADIENT & GLASS SURFACE */}
      <aside className="w-64 bg-gradient-to-b from-slate-50 via-slate-100 to-slate-200/60 text-slate-700 flex-shrink-0 flex flex-col hidden lg:flex border-r border-slate-200 shadow-xl relative" id="admin-sidebar">
        
        {/* Subtle decorative glowing background spot inside the sidebar */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-amber-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-0 w-32 h-32 bg-indigo-400/10 rounded-full blur-3xl pointer-events-none" />

        {/* Sidebar Brand Logo and Tag with semi-transparent glassy header */}
        <div className="p-6 border-b border-slate-200 flex items-center gap-3.5 bg-slate-100/55 backdrop-blur-md relative z-10">
          <div className="bg-gradient-to-br from-amber-400 to-amber-500 rounded-2xl p-2.5 text-white shadow-lg shadow-amber-500/30 flex items-center justify-center transform hover:rotate-6 transition-transform duration-300">
            <Shield size={20} className="stroke-[2.5]" />
          </div>
          <div className="leading-none">
            <h2 className="text-sm font-black text-slate-800 tracking-wide font-sans">{lang === 'en' ? 'Payment System' : 'সম্মানী সিস্টেম'}</h2>
            <p className="text-[9px] text-amber-600 font-mono font-bold mt-1.5 uppercase tracking-widest">{lang === 'en' ? 'ADMIN v2.5 SECURE' : 'এডমিন প্যানেল সচল'}</p>
          </div>
        </div>

        {/* Sidebar Navigation Tabs with premium gold-to-amber active states */}
        <nav className="flex-1 p-4.5 space-y-2 relative z-10" id="sidebar-navigation">
          <button
            type="button"
            onClick={() => setAdminTab('manual_form')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-[12px] font-bold transition-all duration-300 relative group cursor-pointer ${
              adminTab === 'manual_form'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/20 font-black scale-[1.02]'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-950'
            }`}
            id="sidebar-tab-manual-form"
          >
            <PlusCircle size={15} className={`transition-transform duration-300 ${adminTab === 'manual_form' ? 'text-white stroke-[2.5]' : 'text-slate-500 group-hover:scale-110 group-hover:text-amber-500'}`} />
            <span>{lang === 'en' ? 'Manual Form' : 'ম্যানুয়াল ফর্ম'}</span>
            {adminTab === 'manual_form' && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('data_record')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-[12px] font-bold transition-all duration-300 relative group cursor-pointer ${
              adminTab === 'data_record'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/20 font-black scale-[1.02]'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-950'
            }`}
            id="sidebar-tab-data-record"
          >
            <Database size={15} className={`transition-transform duration-300 ${adminTab === 'data_record' ? 'text-white stroke-[2.5]' : 'text-slate-500 group-hover:scale-110 group-hover:text-amber-500'}`} />
            <span>{lang === 'en' ? 'Data Record' : 'ডাটা রেকর্ড'}</span>
            {adminTab === 'data_record' && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('user_management')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-[12px] font-bold transition-all duration-300 relative group cursor-pointer ${
              adminTab === 'user_management'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/20 font-black scale-[1.02]'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-950'
            }`}
            id="sidebar-tab-user-management"
          >
            <Users size={15} className={`transition-transform duration-300 ${adminTab === 'user_management' ? 'text-white stroke-[2.5]' : 'text-slate-500 group-hover:scale-110 group-hover:text-amber-500'}`} />
            <span>{lang === 'en' ? 'User Management' : 'ইউজার ম্যানেজমেন্ট'}</span>
            {adminTab === 'user_management' && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('form_settings')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-[12px] font-bold transition-all duration-300 relative group cursor-pointer ${
              adminTab === 'form_settings'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/20 font-black scale-[1.02]'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-950'
            }`}
            id="sidebar-tab-form-settings"
          >
            <Calendar size={15} className={`transition-transform duration-300 ${adminTab === 'form_settings' ? 'text-white stroke-[2.5]' : 'text-slate-500 group-hover:scale-110 group-hover:text-amber-500'}`} />
            <span>{lang === 'en' ? 'Form & Sync Settings' : 'ফর্ম ও সিঙ্ক সেটিংস'}</span>
            {adminTab === 'form_settings' && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('programs_list')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-[12px] font-bold transition-all duration-300 relative group cursor-pointer ${
              adminTab === 'programs_list'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/20 font-black scale-[1.02]'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-950'
            }`}
            id="sidebar-tab-programs-list"
          >
            <PlusCircle size={15} className={`transition-transform duration-300 ${adminTab === 'programs_list' ? 'text-white stroke-[2.5]' : 'text-slate-500 group-hover:scale-110 group-hover:text-amber-500'}`} />
            <span>{lang === 'en' ? 'Programs Record' : 'প্রোগ্রাম সমূহ'}</span>
            {adminTab === 'programs_list' && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            )}
          </button>
        </nav>

        {/* Profile bottom container with dark rich backdrop glass blur */}
        <div className="p-4 border-t border-slate-200 bg-slate-200/20 backdrop-blur-lg relative z-10">
          <div className="flex items-center gap-3 px-2.5 py-2.5 mb-3 rounded-xl bg-white/70 hover:bg-white border border-slate-200/60 shadow-sm transition-all duration-300 group" id="profile-card">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 text-white font-black text-xs shrink-0 select-none flex items-center justify-center border border-amber-400/30 uppercase shadow-md transition-transform duration-300 group-hover:scale-110">
              {loggedInUser ? loggedInUser.charAt(0) : 'A'}
            </div>
            <div className="w-full overflow-hidden leading-none">
              <p className="text-[11px] font-black text-slate-800 truncate tracking-tight">{loggedInUser || 'rajuhd13@gmail.com'}</p>
              <p className="text-[9px] text-amber-600 mt-1 font-mono">{lang === 'en' ? 'Authorized Admin' : 'নিবন্ধিত এডমিন'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsAdminMode(false);
              localStorage.removeItem('examiner_logged_in_email');
              localStorage.setItem('examiner_admin_active', 'false');
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200/50 rounded-xl transition-all duration-300 cursor-pointer shadow-sm font-sans"
            id="sidebar-logout-btn"
          >
            <LogOut size={13} />
            <span>{lang === 'en' ? 'Log out' : 'লগ-আউট'}</span>
          </button>
        </div>
      </aside>

      {/* MAIN COLUMN OVERVIEW (Header, body view context) */}
      <div className="flex-1 flex flex-col min-w-0" id="admin-main-stage">
        
        {/* ADMIN HEADER BAR - REIMAGINED WITH SLEEK MINIMALISM */}
        <header className="bg-white border-b border-slate-200/80 h-16 flex items-center justify-between px-5 sm:px-8 z-10 shadow-xs shrink-0" id="admin-body-header">
          
          {/* Left Side: Desktop Title vs Mobile Responsive Select Dropdown */}
          <div className="flex items-center gap-3">
            <div className="lg:hidden flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
              <select
                value={adminTab}
                onChange={(e: any) => setAdminTab(e.target.value)}
                className="text-xs font-black border border-slate-200 rounded-xl px-3.5 py-2.5 bg-slate-50 text-slate-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-sans cursor-pointer focus:outline-none shadow-xs transition-all"
                id="mobile-tab-selector"
              >
                <option value="manual_form">{lang === 'en' ? 'Manual Form' : 'ম্যানুয়াল ফর্ম'}</option>
                <option value="data_record">{lang === 'en' ? 'Data Record' : 'ডাটা রেকর্ড'}</option>
                <option value="user_management">{lang === 'en' ? 'User Management' : 'ইউজার ম্যানেজমেন্ট'}</option>
                <option value="form_settings">{lang === 'en' ? 'Form & Sync Settings' : 'ফর্ম ও সিঙ্ক সেটিংস'}</option>
                <option value="programs_list">{lang === 'en' ? 'Programs Record' : 'প্রোগ্রাম সমূহ'}</option>
              </select>
            </div>
            
            {/* Desktop View Tab Title indicators with high-end font layout */}
            <h2 className="text-[13px] font-extrabold text-slate-800 hidden lg:flex tracking-tight font-sans items-center gap-3 select-none">
              <span className="bg-slate-900 border border-slate-950 text-white text-[10px] uppercase font-mono font-black px-2.5 py-1 rounded-lg shadow-sm">
                {lang === 'en' ? 'CONSOLE VIEW' : 'কন্ট্রোল ভিউ'}
              </span>
              <span className="text-slate-500">/</span>
              <span className="text-[14px] font-black font-sans text-slate-900">
                {adminTab === 'manual_form' && (lang === 'en' ? 'Manual Claim Submission Form' : 'ম্যানুয়াল সম্মানী আবেদন ফরম')}
                {adminTab === 'data_record' && (lang === 'en' ? 'Active Spreadsheet Data Ledger' : 'সক্রিয় স্প্রেডশিট ডেটা লেজার')}
                {adminTab === 'user_management' && (lang === 'en' ? 'System Administrative Logins' : 'সিস্টেম ইউজার ম্যানেজমেন্ট')}
                {adminTab === 'form_settings' && (lang === 'en' ? 'Form & Sheet Sync Settings' : 'ফর্ম ও গুগল শিট সিঙ্ক সেটিংস')}
                {adminTab === 'programs_list' && (lang === 'en' ? 'Programs Management' : 'প্রোগ্রাম ম্যানেজমেন্ট')}
              </span>
            </h2>
          </div>

          {/* Right Side Utilities: Sync buttons, counts, Language Switcher */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0" id="admin-header-utilities">
            
            {/* Mini Live dynamic count pill with clean amber-accent borders */}
            <div className="hidden xs:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/5 border border-amber-500/15 text-[11px] font-sans font-semibold text-amber-800 select-none">
              <Database size={12} className="text-amber-500 animate-pulse" />
              <span>
                {lang === 'en' ? 'Active Records:' : 'মোট এন্ট্রি:'} <strong className="text-amber-900 font-mono font-black ml-1 bg-amber-500/10 px-1.5 py-0.5 rounded-md">{submissions.length}</strong>
              </span>
            </div>

            {/* English / Bangla Translation toggle - modern capsules */}
            <div className="flex items-center border border-slate-200/80 bg-slate-50 p-1 rounded-xl font-sans shadow-inner">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                  lang === 'en' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-3 py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                  lang === 'bn' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                বাংলা
              </button>
            </div>

            {/* Logout for mobile headers */}
            <button
              type="button"
              onClick={() => {
                setIsAdminMode(false);
                localStorage.removeItem('examiner_logged_in_email');
                localStorage.setItem('examiner_admin_active', 'false');
              }}
              className="lg:hidden p-2.5 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 transition shadow-xs cursor-pointer border border-rose-100/60"
              id="mobile-logout-utility-btn"
              title="Logout"
            >
              <LogOut size={14} />
            </button>
          </div>
        </header>

        {/* DYNAMIC ADMIN STAGE WORKSPACE */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-slate-50/50" id="admin-stage-container">

          {/* 1.0 - ACTIVE SPREADSHEET DATA LEDGER (Default View) */}
          {adminTab === 'data_record' && (
            <div className="space-y-6 animate-fade-in" id="admin-data-record-view">
              <SpreadsheetView 
                submissions={submissions}
                onUpdateStatus={onUpdateStatus}
                onDelete={onDelete}
                onClearAll={onClearAll}
                lang={lang}
                availablePrograms={availablePrograms}
              />
            </div>
          )}

          {/* 1.1 - MANUAL SUBMISSION FORM VIEW */}
          {adminTab === 'manual_form' && (
            <div className="max-w-4xl mx-auto space-y-6 animate-fade-in" id="admin-manual-form-view">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
                <div className="bg-gradient-to-r from-slate-50 to-white border-b border-slate-150 px-6 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 font-sans">
                      {lang === 'en' ? 'New Claim Entry (Manual submission)' : 'নতুন সম্মানী দাবি এন্ট্রি (ম্যানুয়াল সাবমিশন)'}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1 font-sans">
                      {lang === 'en' ? 'Submit claims manually from this administrative console override.' : 'এই অ্যাডমিন কনসোল থেকে সরাসরি সম্মানী দাবি এন্ট্রি সাবমিট করুন।'}
                    </p>
                  </div>
                </div>
                <div className="p-6 sm:p-8">
                  <FormView 
                    onSubmit={handleAddSubmission} 
                    lang={lang} 
                    availablePrograms={availablePrograms}
                    isFormActive={true}
                    existingSubmissions={submissions}
                    formSettings={formSettings}
                  />
                </div>
              </div>
            </div>
          )}
          {adminTab === 'user_management' && (
            <div className="max-w-4xl mx-auto space-y-7 animate-fade-in" id="admin-user-management-view">
              
              {/* Interactive Form Card to create administrative access */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden transform transition-all duration-300">
                <div className="bg-gradient-to-r from-slate-50 to-white border-b border-slate-100 px-6 sm:px-8 py-5 flex items-center gap-3">
                  <div className="p-2 bg-amber-50 rounded-xl text-amber-600">
                    <Shield size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 font-sans">
                      {lang === 'en' ? 'Create Secondary Admin Account' : 'নতুন বোর্ড কর্মকর্তা অ্যাকাউন্ট তৈরি করুন'}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {lang === 'en' ? 'Define email-based credentials to allow sub-admin workspace access.' : 'নতুন সহকর্মী যোগ করুন যারা নিজস্ব ইমেল চাবি ও পাসওয়ার্ড দিয়ে নিরাপত্তা বজায় রেখে কাজ করতে পারবেন।'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddUser} className="p-6 sm:p-8 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700">
                        {lang === 'en' ? 'Administrative Email Address' : 'কর্মকর্তার ইমেইল ঠিকানা'}
                      </label>
                      <div className="relative">
                        <input
                          type="email"
                          required
                          placeholder="e.g. workspace@gmail.com"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          className="w-full text-xs px-4 py-3 pl-10 border border-slate-200 rounded-xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 focus:outline-none transition-all placeholder-slate-400 font-sans"
                        />
                        <Mail className="absolute left-3.5 top-3.5 text-slate-400 transition-colors" size={14} />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700">
                        {lang === 'en' ? 'Admin Access Password' : 'লগইন পাসওয়ার্ড সেট করুন'}
                      </label>
                      <div className="relative">
                        <input
                          type="password"
                          required
                          placeholder="min 4 characters"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full text-xs px-4 py-3 pl-10 border border-slate-200 rounded-xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 focus:outline-none transition-all placeholder-slate-400 font-mono"
                        />
                        <Lock className="absolute left-3.5 top-3.5 text-slate-400 transition-colors" size={14} />
                      </div>
                    </div>
                  </div>

                  {userAddError && (
                    <div className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-4 py-2.5 font-bold flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                      <span>{userAddError}</span>
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="submit"
                      className="flex items-center gap-2 px-5 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black transition-all hover:shadow-lg hover:shadow-amber-500/15 cursor-pointer transform active:scale-98"
                    >
                      <PlusCircle size={14} />
                      <span>{lang === 'en' ? 'Authorize Admin Account' : 'ইউজার ক্রিয়েট করুন'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Display registries */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-slate-50 to-white border-b border-slate-100 px-6 sm:px-8 py-5">
                  <h3 className="text-sm font-black text-slate-900 font-sans">
                    {lang === 'en' ? 'Active Administrative Logins Registry' : 'সক্রিয় বোর্ড কর্মকর্তাদের রেজিষ্ট্রি তালিকা'}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {lang === 'en' ? 'Verified accounts with access permission. These sessions are securely stored.' : 'নিচের ইমেইল ধারকগণ এই পোর্টালে প্রশাসনিক চাবিপাস ব্যবহার করে প্রবেশাধিকার পাবেন।'}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-150 text-slate-500 font-black tracking-widest uppercase text-[10px] font-sans">
                        <th className="px-6 py-4">{lang === 'en' ? 'Identity Credentials' : 'লগইন ইমেইল ঠিকানা'}</th>
                        <th className="px-6 py-4">{lang === 'en' ? 'Private Access key' : 'লগইন পাসওয়ার্ড'}</th>
                        <th className="px-6 py-4">{lang === 'en' ? 'Verification Status' : 'পদবি/স্ট্যাটাস'}</th>
                        <th className="px-6 py-4 text-right">{lang === 'en' ? 'System Action' : 'অ্যাকশন'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-sans text-slate-700">
                      {users.map((item, index) => {
                        const isSelf = item.email.toLowerCase() === loggedInUser.toLowerCase();
                        return (
                          <tr key={index} className="hover:bg-slate-50/40 transition-colors">
                            <td className="px-6 py-4 font-black text-slate-900 font-sans select-all">{item.email}</td>
                            <td className="px-6 py-4 font-mono text-slate-400 select-all tracking-widest">{item.password || '••••••'}</td>
                            <td className="px-6 py-4">
                              {isSelf ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] bg-emerald-50 text-emerald-700 font-black border border-emerald-100/60 shadow-xs animate-fade-in">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                  <span>{lang === 'en' ? 'Active Session Owners' : 'আপনার সচল সেশন'}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] bg-slate-100 text-slate-600 font-bold border border-slate-200/50 shadow-xs">
                                  <span>{lang === 'en' ? 'Co-Admin' : 'সহকারী এডমিন'}</span>
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(item.email)}
                                disabled={isSelf}
                                className={`px-3 py-1.5 bg-rose-50 text-rose-600 rounded-xl font-bold border border-rose-100/50 hover:bg-rose-100 hover:text-rose-700 hover:border-rose-200 transition-all cursor-pointer text-[11px] ${
                                  isSelf ? 'opacity-30 cursor-not-allowed border-transparent bg-slate-50 text-slate-400' : ''
                                }`}
                              >
                                {lang === 'en' ? 'Revoke Access' : 'অ্যাকাউন্ট মুছুন'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 1.4 - DATE ACTIVATIONAL FORM SCHEDULING SETTINGS (মাসে দুইবার ফর্ম Active হবে সেই তারিখ সেট করার সিস্টেম থাকে) */}
          {adminTab === 'form_settings' && (
            <div className="max-w-4xl mx-auto space-y-6" id="admin-form-settings-view">
              
              {/* Switch setup */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="bg-slate-50 border-b border-gray-150 px-6 py-4">
                  <h3 className="text-sm font-bold text-gray-800 font-sans">
                    {lang === 'en' ? 'Portal Active Period Scheduler (Twice monthly)' : 'আবেদন গ্রহণ সক্রিয়/নিষ্ক্রিয় করার ক্যালেন্ডার শিডিউলার'}
                  </h3>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {lang === 'en' ? 'Fulfills the board requirement: Allows scheduling active date ranges twice per calendar month.' : 'মাসে দুইবার সচল করার শর্তানুযায়ী নিচের তারিখ দুটি নির্ধারণ করুন। নির্দিষ্ট দিন ব্যতীত জনসাধারণের ফরম এন্ট্রি বন্ধ থাকবে।'}
                  </p>
                </div>

                <div className="p-6 space-y-6">
                  
                  {/* Switch */}
                  <div className="flex items-center justify-between p-4 bg-amber-50/50 rounded-xl border border-amber-200/60">
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-amber-900">{lang === 'en' ? 'System Always Active (Bypass calendar)' : 'সর্বদা সক্রিয় মুড (ক্যালেন্ডার উপেক্ষা করুন)'}</h4>
                      <p className="text-[10px] text-amber-700 font-sans">
                        {lang === 'en' ? 'When enabled, the public form registration remains online 24/7 matching prior layout.' : 'এটি অন থাকলে ক্যালেন্ডারের কোনো সীমাবদ্ধতা থাকবে না; জনসাধারণের ফর্ম সর্বদা ২৪ ঘন্টা সচল থাকবে।'}
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer select-none">
                      <input 
                        type="checkbox" 
                        checked={localAlwaysActive} 
                        onChange={(e) => setLocalAlwaysActive(e.target.checked)} 
                        className="sr-only" 
                      />
                      <div className={`w-11 h-6 rounded-full transition-colors relative duration-200 ${
                        localAlwaysActive ? 'bg-amber-500' : 'bg-gray-300'
                      }`}>
                        <div className={`absolute top-[2px] left-[2px] bg-white border border-gray-400 rounded-full h-5 w-5 transition-transform duration-200 ${
                          localAlwaysActive ? 'translate-x-5' : 'translate-x-0'
                        }`} />
                      </div>
                    </label>
                  </div>

                  {/* Period selection inputs */}
                  {!localAlwaysActive && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 border rounded-xl bg-gray-50/50">
                      
                      {/* Window A */}
                      <div className="space-y-4">
                        <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5 pb-2 border-b">
                          <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-[10px] font-mono">1</span>
                          <span>{lang === 'en' ? 'First Active Period (Window A)' : '১ম সচল পর্যায় (উইন্ডো-এ)'}</span>
                        </h4>

                        <div className="grid grid-cols-2 gap-3 font-sans">
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-gray-500">{lang === 'en' ? 'Start Day' : 'শুরুর দিন'}</label>
                            <select 
                              value={localP1Start} 
                              onChange={(e: any) => setLocalP1Start(parseInt(e.target.value))} 
                              className="w-full text-xs px-3 py-2 bg-white border border-gray-300 rounded-lg focus:outline-none"
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                                <option key={day} value={day}>{day}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-gray-500">{lang === 'en' ? 'End Day' : 'শেষের দিন'}</label>
                            <select 
                              value={localP1End} 
                              onChange={(e: any) => setLocalP1End(parseInt(e.target.value))} 
                              className="w-full text-xs px-3 py-2 bg-white border border-gray-300 rounded-lg focus:outline-none"
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                                <option key={day} value={day} disabled={day < localP1Start}>{day}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Window B */}
                      <div className="space-y-4">
                        <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5 pb-2 border-b">
                          <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-[10px] font-mono">2</span>
                          <span>{lang === 'en' ? 'Second Active Period (Window B)' : '২য় সচল পর্যায় (উইন্ডো-বি)'}</span>
                        </h4>

                        <div className="grid grid-cols-2 gap-3 font-sans">
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-gray-500">{lang === 'en' ? 'Start Day' : 'শুরুর দিন'}</label>
                            <select 
                              value={localP2Start} 
                              onChange={(e: any) => setLocalP2Start(parseInt(e.target.value))} 
                              className="w-full text-xs px-3 py-2 bg-white border border-gray-300 rounded-lg focus:outline-none"
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                                <option key={day} value={day}>{day}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-gray-500">{lang === 'en' ? 'End Day' : 'শেষের দিন'}</label>
                            <select 
                              value={localP2End} 
                              onChange={(e: any) => setLocalP2End(parseInt(e.target.value))} 
                              className="w-full text-xs px-3 py-2 bg-white border border-gray-300 rounded-lg focus:outline-none"
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                                <option key={day} value={day} disabled={day < localP2Start}>{day}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VISUAL MONTHLY HEATMAP GRID COMPONENT */}
                  <div className="space-y-2 mt-4 p-4 border border-gray-200 rounded-xl bg-slate-50">
                    <label className="block text-xs font-bold text-gray-800 leading-none mb-1 flex items-center gap-1">
                      <Calendar size={13} className="text-amber-500 animate-pulse" />
                      <span>{lang === 'en' ? 'Visual Active Date Simulation (Simulated 31-Day Month Map):' : 'চলতি মাসের সচল দিনের ভিজ্যুয়াল কালেন্ডার ম্যাপ:'}</span>
                    </label>
                    <p className="text-[10px] text-gray-400 mb-3 leading-relaxed">
                      {lang === 'en' ? 'The highlighted dates shown in gold indicate active periods when the public portal will allow claim data entries.' : 'হলুদ চিহ্নিত ঘরগুলো দ্বারা সচল থাকার পিরিয়ড নির্দেশ করছে। এই নির্ধারিত দিনসমূহে সম্মানিত পরীক্ষকগণ স্বশরীরে তথ্য জমা করতে পারবেন।'}
                    </p>
                    
                    <div className="grid grid-cols-7 gap-1.5 max-w-sm" id="cal-sim-grid">
                      {Array.from({ length: 31 }, (_, idx) => idx + 1).map((day) => {
                        const isDayActive = localAlwaysActive || 
                          (day >= localP1Start && day <= localP1End) || 
                          (day >= localP2Start && day <= localP2End);
                        const isToday = new Date().getDate() === day;
                        return (
                          <div
                            key={day}
                            className={`h-9 w-9 flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition-all relative select-none ${
                              isDayActive 
                                ? 'bg-amber-500 text-white shadow-xs border border-amber-600 font-mono' 
                                : 'bg-white text-gray-400 border border-gray-200 hover:bg-gray-100'
                            }`}
                            title={`Day ${day}: ${isDayActive ? 'Active' : 'Closed'}`}
                          >
                            <span>{day}</span>
                            {isToday && (
                              <span className="absolute bottom-1 w-1 h-1 rounded-full bg-cyan-400"></span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    
                    <div className="flex items-center gap-4 text-[10px] text-gray-500 pt-2 font-sans">
                      <span className="flex items-center gap-1.5">
                        <span className="w-3.5 h-3.5 rounded-md bg-amber-500 border border-amber-600 inline-block" />
                        <span>{lang === 'en' ? 'Active Date Window' : 'সচল দিন'}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3.5 h-3.5 rounded-md bg-white border border-gray-200 inline-block" />
                        <span>{lang === 'en' ? 'Portal Submission Closed' : 'অনলাইন সাবমিশন বন্ধ'}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block" />
                        <span>{lang === 'en' ? 'Today Highlight' : 'আজকের দিন'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Save Settings Trigger */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const newSettings = {
                          alwaysActive: localAlwaysActive,
                          period1Start: localP1Start,
                          period1End: localP1End,
                          period2Start: localP2Start,
                          period2End: localP2End
                        };
                        setFormSettings(newSettings);
                        setSettingsSaved(true);
                        setTimeout(() => setSettingsSaved(false), 3500);
                      }}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs select-none flex items-center justify-center gap-2"
                    >
                      <span>{lang === 'en' ? 'Save calendar schedule settings' : 'নতুন শিডিউল সেভ করুন'}</span>
                      {settingsSaved && <span className="text-emerald-400">✓</span>}
                    </button>

                    {settingsSaved && (
                      <div className="text-[11px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-150 rounded-lg px-3 py-1.5 flex items-center gap-1.5 animate-fade-in">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>{lang === 'en' ? 'Settings saved and applied successfully!' : 'সেটিংস সফলভাবে সংরক্ষিত ও প্রয়োগ করা হয়েছে!'}</span>
                      </div>
                    )}
                  </div>

                </div>
              </div>




              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden animate-fade-in" id="sheets-connection-status-card">
                <div className="bg-slate-50 border-b border-gray-150 px-6 py-4 flex items-center justify-between">
                  <div className="text-left">
                    <h3 className="text-sm font-bold text-gray-855 font-sans">
                      {lang === 'en' ? 'Google Sheets Sync Integration' : 'গুগল শিট সিঙ্ক ইন্টিগ্রেশন'}
                    </h3>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {lang === 'en' ? 'The system is connected directly to your Google Spreadsheet via Apps Script API.' : 'সিস্টেমটি সরাসরি আপনার গুগল স্প্রেডশিটের সাথে লিংকড রয়েছে।'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full px-2.5 py-1 text-[10px] font-bold shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span>{lang === 'en' ? 'CONNECTED' : 'সংযুক্ত'}</span>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  {/* Info block */}
                  <div className="bg-slate-50 border border-slate-205 p-4.5 rounded-xl text-xs text-slate-700 flex items-start gap-3 text-left">
                    <Cloud className="text-amber-550 shrink-0 mt-0.5 font-bold" size={16} />
                    <div className="space-y-1 font-sans">
                      <p className="font-semibold text-gray-800">
                        {lang === 'en' ? 'Direct Integration Setup Active' : 'ডাইরেক্ট গুগল শিট ইন্টিগ্রেশন কনফিগারড'}
                      </p>
                      <p className="text-gray-500 leading-relaxed text-[11px]">
                        {lang === 'en' 
                          ? 'This web application is configured to synchronize data seamlessly. Any changes, additions, approved requests or deletions are synchronized instantly to your spreadsheet in real time.'
                          : 'এই ওয়েব পোর্টালটি সম্পূর্ণ স্বয়ংক্রিয়ভাবে ব্যাকএন্ডে রিয়েল-টাইমে গুগল স্প্রেডশিটে ডেটা সিঙ্ক করে। এন্ট্রি ডিলিট বা স্ট্যাটাস আপডেট হওয়ার সাথে সাথে শিটেও আপডেট হয়ে যাবে।'}
                      </p>
                      <div className="pt-2">
                        <span className="font-mono text-[9px] text-gray-400 select-all font-semibold bg-gray-200/50 px-2 py-0.5 rounded-md border border-gray-250 break-all inline-block">
                          {appScriptUrl}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Manual trigger section */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-gray-100 font-sans text-left">
                    <div className="space-y-0.5 w-full sm:w-auto">
                      <p className="text-xs font-bold text-gray-700">
                        {lang === 'en' ? 'Manual Sync Trigger' : 'ম্যানুয়াল সিঙ্ক আপডেট'}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {lang === 'en' ? 'Force immediate complete data refresh to your Google Sheet.' : 'গুগল স্প্রেডশিটের সাথে লোকাল ডাটাবেজের সম্পূর্ণ ম্যানুয়াল সিঙ্ক্রোনাইজেশন।'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSyncToAppsScript(appScriptUrl, submissions)}
                      disabled={syncState === 'syncing' || !appScriptUrl}
                      className="w-full sm:w-auto h-[40px] flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold px-5 transition shadow-xs cursor-pointer select-none"
                    >
                      <RefreshCw size={14} className={syncState === 'syncing' ? 'animate-spin' : ''} />
                      <span>{lang === 'en' ? 'Sync Sheets (Now)' : 'ম্যানুয়াল সিঙ্ক করুন'}</span>
                    </button>
                  </div>

                  {/* Display responses */}
                  {syncMessage && (
                    <div className={`mt-3 px-3.5 py-2.5 font-sans font-medium text-xs rounded-xl border flex items-center gap-2 text-left ${
                      syncState === 'success' ? 'bg-emerald-55/70 text-emerald-805 border-emerald-100' :
                      syncState === 'error' ? 'bg-rose-50 text-rose-805 border-rose-100' : 'bg-gray-50 text-gray-650'
                    }`}>
                      {syncState === 'syncing' ? (
                        <RefreshCw size={12} className="animate-spin text-amber-500 shrink-0" />
                      ) : syncState === 'success' ? (
                        <CheckCircle size={12} className="text-emerald-500 shrink-0" />
                      ) : (
                        <AlertTriangle size={12} className="text-rose-500 shrink-0" />
                      )}
                      <span>{syncMessage}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 1.5 - PROGRAMS LIST SETTINGS */}
          {adminTab === 'programs_list' && (
            <div className="max-w-4xl mx-auto space-y-6" id="admin-programs-list-view">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden animate-fade-in">
                <div className="bg-slate-50 border-b border-gray-150 px-6 py-4">
                  <h3 className="text-sm font-bold text-gray-800 font-sans">
                    {lang === 'en' ? 'Manage Evaluated Programs' : 'মূল্যায়িত প্রোগ্রামের তালিকা ম্যানেজমেন্ট'}
                  </h3>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {lang === 'en' ? 'Add or remove evaluating program options shown in the registration form.' : 'আবেদন ফর্মে প্রদর্শিত প্রোগ্রামের নাম অ্যাড বা ডিলিট করুন।'}
                  </p>
                </div>
                <div className="p-6">
                  {/* Add Program */}
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newProgramInput.trim()) {
                        if (!availablePrograms.includes(newProgramInput.trim())) {
                          setAvailablePrograms([...availablePrograms, newProgramInput.trim()]);
                          setNewProgramInput('');
                        } else {
                          alert(lang === 'en' ? 'Program already exists!' : 'এই প্রোগ্রামটি অলরেডি আছে!');
                        }
                      }
                    }} 
                    className="flex flex-col sm:flex-row gap-3 mb-6"
                  >
                    <input
                      type="text"
                      className="flex-1 px-4 py-2 text-sm border border-gray-350 rounded-xl focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none text-gray-750 font-sans bg-gray-50/50 placeholder-gray-400"
                      placeholder={lang === 'en' ? 'Enter a new program name...' : 'নতুন প্রোগ্রাম নাম লিখুন...'}
                      value={newProgramInput}
                      onChange={(e) => setNewProgramInput(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={!newProgramInput.trim()}
                      className="whitespace-nowrap px-5 py-2 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-xl text-sm font-bold transition shadow-xs disabled:shadow-none select-none"
                    >
                      {lang === 'en' ? 'Add Program' : 'প্রোগ্রাম যোগ করুন'}
                    </button>
                  </form>

                  <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-[0_1px_4px_rgba(0,0,0,0.03)] bg-white relative max-h-[400px] overflow-y-auto">
                    <table className="w-full text-left border-collapse min-w-[300px]">
                      <thead className="bg-[#f8f9fa] border-b-2 border-gray-200 text-gray-600 font-sans sticky top-0 z-10 text-xs">
                        <tr>
                          <th className="px-4 py-3 font-extrabold uppercase tracking-widest text-[#6c757d]">SN</th>
                          <th className="px-4 py-3 font-extrabold uppercase tracking-widest text-[#6c757d] w-full">
                            {lang === 'en' ? 'Program Name' : 'প্রোগ্রামের নাম'}
                          </th>
                          <th className="px-4 py-3 font-extrabold uppercase tracking-widest text-[#6c757d] text-center">
                            {lang === 'en' ? 'Action' : 'অ্যাকশন'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-150 font-medium text-xs font-sans">
                        {availablePrograms.map((prog, idx) => (
                          <tr key={prog} className="group hover:bg-amber-50/30 transition-colors">
                            <td className="px-4 py-3 text-gray-400 text-xs text-center w-10">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 text-gray-750 font-bold max-w-[200px] truncate" title={prog}>
                              {prog}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setAvailablePrograms(availablePrograms.filter(p => p !== prog));
                                }}
                                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-rose-100 text-rose-500 transition-colors"
                                title={lang === 'en' ? 'Delete program' : 'প্রোগ্রাম ডিলিট করুন'}
                              >
                                <X size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {availablePrograms.length === 0 && (
                      <div className="text-center py-12 px-6">
                        <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center border border-gray-200 mx-auto mb-3 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]">
                          <AlertTriangle className="text-gray-400" size={20} />
                        </div>
                        <p className="font-bold text-gray-700 font-sans tracking-tight mb-1 text-sm">
                          {lang === 'en' ? 'No Programs Available' : 'কোনো প্রোগ্রাম যুক্ত নেই'}
                        </p>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
