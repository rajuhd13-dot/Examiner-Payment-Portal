import React, { useState, useMemo } from 'react';
import { Submission } from '../types';
import { 
  Search, Trash2, PlusCircle, Download, Check, X, Clock, 
  ArrowUpDown, Filter, RefreshCw, Eye, EyeOff, CheckSquare,
  FileSpreadsheet, Folder, FolderOpen, Files, HardDrive
} from 'lucide-react';
import { motion } from 'motion/react';

interface SpreadsheetViewProps {
  submissions: Submission[];
  onUpdateStatus: (id: string, status: 'Pending' | 'Approved' | 'Rejected') => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  lang: 'en' | 'bn';
  googleToken?: string | null;
  handleFetchFromSheets?: (token?: string | null) => Promise<void>;
  syncMethod?: 'oauth' | 'appscript';
  availablePrograms: string[];
}

export default function SpreadsheetView({ 
  submissions, 
  onUpdateStatus, 
  onDelete, 
  onClearAll,
  lang,
  googleToken = null,
  handleFetchFromSheets,
  syncMethod = 'oauth',
  availablePrograms
}: SpreadsheetViewProps) {
  // Folders system
  const [activeFolder, setActiveFolder] = useState<'all' | 'windowA' | 'windowB'>('all');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [programFilter, setProgramFilter] = useState<string>('All');
  
  // Sorting
  const [sortField, setSortField] = useState<keyof Submission | 'none'>('none');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Spreadsheet style interaction
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [checkedRows, setCheckedRows] = useState<Record<string, boolean>>({});

  // Show/Hide columns
  const [visibleColumns, setVisibleColumns] = useState({
    sl: true,
    timestamp: true,
    email: true,
    tPin: true,
    fullName: true,
    institution: true,
    programs: true,
    nagad: true,
    mobile: true,
    status: true,
    actions: true
  });

  // Delete Confirmation Modal State
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteCode, setDeleteCode] = useState('');
  const [inputCode, setInputCode] = useState('');

  const triggerDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setDeleteCode(code);
    setDeleteId(id);
    setInputCode('');
  };

  const confirmDelete = () => {
    if (inputCode === deleteCode && deleteId) {
      onDelete(deleteId);
      setDeleteId(null);
    } else {
      alert(lang === 'en' ? 'Incorrect confirmation code.' : 'ভুল কনফার্মেশন কোড।');
    }
  };

  // Partition counts for Window A and Window B folders (using exact same resolution logic)
  const folderCounts = useMemo(() => {
    let aCount = 0;
    let bCount = 0;
    submissions.forEach(s => {
      let win = s.activeWindow;
      if (!win) {
        if (s.timestamp) {
          const parts = s.timestamp.split('.');
          const day = parseInt(parts[0], 10);
          win = (!isNaN(day) && day > 15) ? 'Window B' : 'Window A';
        } else {
          win = 'Window A';
        }
      }
      if (win === 'Window B') {
        bCount++;
      } else {
        aCount++;
      }
    });
    return { a: aCount, b: bCount };
  }, [submissions]);

  // Calculate stats
  const stats = useMemo(() => {
    return {
      total: submissions.length,
      approved: submissions.filter(s => s.status === 'Approved').length,
      pending: submissions.filter(s => s.status === 'Pending').length,
      rejected: submissions.filter(s => s.status === 'Rejected').length,
    };
  }, [submissions]);

  // Headers translations
  const headers = {
    en: {
      sl: 'SL',
      timestamp: 'Timestamp',
      email: 'Email Address',
      tPin: 'Your T-PIN',
      fullName: 'Your Full Name',
      institution: 'Your Institution',
      programs: 'Evaluating Programs',
      nagad: 'Mobile Banking (Nagad)',
      mobile: 'Your Mobile Number',
      approved: 'Approved / Status',
      actions: 'Actions'
    },
    bn: {
      sl: 'ক্রমিক',
      timestamp: 'টাইমস্ট্যাম্প',
      email: 'ইমেইল ঠিকানা',
      tPin: 'টি-পিন (T-PIN)',
      fullName: 'নাম (Full Name)',
      institution: 'শিক্ষা প্রতিষ্ঠান',
      programs: 'বর্তমানে যে যে প্রোগ্রামের খাতা মূল্যায়ন করেন',
      nagad: 'মোবাইল ব্যাংকিং ওয়ালেট (নগদ)',
      mobile: 'মোবাইল নম্বর',
      approved: 'অনুমোদন অবস্থা (Approved)',
      actions: 'অ্যাকশন'
    }
  };

  const currentHeaders = headers[lang];

  // Sorting handler
  const handleSort = (field: keyof Submission) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Filter & Sort Logic
  const filteredSubmissions = useMemo(() => {
    let result = [...submissions];

    // 1. Folder filtering (Window A / Window B)
    if (activeFolder === 'windowA') {
      result = result.filter(s => {
        let win = s.activeWindow;
        if (!win) {
          if (s.timestamp) {
            const parts = s.timestamp.split('.');
            const day = parseInt(parts[0], 10);
            win = (!isNaN(day) && day > 15) ? 'Window B' : 'Window A';
          } else {
            win = 'Window A';
          }
        }
        return win === 'Window A';
      });
    } else if (activeFolder === 'windowB') {
      result = result.filter(s => {
        let win = s.activeWindow;
        if (!win) {
          if (s.timestamp) {
            const parts = s.timestamp.split('.');
            const day = parseInt(parts[0], 10);
            win = (!isNaN(day) && day > 15) ? 'Window B' : 'Window A';
          } else {
            win = 'Window A';
          }
        }
        return win === 'Window B';
      });
    }

    // 2. Search Filter
    if (searchTerm.trim() !== '') {
      const q = searchTerm.toLowerCase();
      result = result.filter(s => 
        s.fullName.toLowerCase().includes(q) ||
        s.tPin.toLowerCase().includes(q) ||
        s.institution.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.nagadNumber.includes(q) ||
        s.mobileNumber.includes(q)
      );
    }

    // 3. Status Filter
    if (statusFilter !== 'All') {
      result = result.filter(s => s.status === statusFilter);
    }

    // 4. Program Filter
    if (programFilter !== 'All') {
      result = result.filter(s => s.programs.some(p => p.toLowerCase().includes(programFilter.toLowerCase())));
    }

    // 5. Sort
    if (sortField !== 'none') {
      result.sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];

        // Format for safe evaluation
        if (typeof valA === 'string') {
          valA = valA.toLowerCase();
          valB = (valB as string).toLowerCase();
        }

        if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [submissions, activeFolder, searchTerm, statusFilter, programFilter, sortField, sortDirection]);

  // Bulk actions
  const toggleSelectAll = () => {
    const allChecked = filteredSubmissions.every(s => checkedRows[s.id]);
    const nextCheckedState: Record<string, boolean> = {};
    if (!allChecked) {
      filteredSubmissions.forEach(s => {
        nextCheckedState[s.id] = true;
      });
    }
    setCheckedRows(nextCheckedState);
  };

  const toggleRowCheck = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCheckedRows(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleBulkStatusChange = (status: 'Approved' | 'Rejected' | 'Pending') => {
    Object.keys(checkedRows).forEach(id => {
      if (checkedRows[id]) {
        onUpdateStatus(id, status);
      }
    });
    setCheckedRows({});
  };

  const handleBulkDelete = () => {
    if (window.confirm(lang === 'en' ? `Are you sure you want to delete ${selectedCount} selected entries?` : `সত্যিই কি ${selectedCount} টি রেকর্ড ডিলিট করবেন?`)) {
      Object.keys(checkedRows).forEach(id => {
        if (checkedRows[id]) {
          onDelete(id);
        }
      });
      setCheckedRows({});
    }
  };

  const selectedCount = Object.values(checkedRows).filter(Boolean).length;

  // Export to CSV
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    // Columns
    const cols = ["SL", "Timestamp", "Email", "Your T-Pin", "Your Full Name", "Your Institution", "Evaluating Programs", "Nagad Number", "Mobile Number", "Status"];
    csvContent += cols.join(",") + "\n";

    filteredSubmissions.forEach(s => {
      const row = [
        s.sl,
        `"${s.timestamp}"`,
        `"${s.email}"`,
        `"${s.tPin}"`,
        `"${s.fullName.replace(/"/g, '""')}"`,
        `"${s.institution.replace(/"/g, '""')}"`,
        `"${s.programs.join('; ')}"`,
        `"${s.nagadNumber}"`,
        `"${s.mobileNumber}"`,
        `"${s.status}"`
      ];
      csvContent += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `examiner_payment_ledger_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6" id="spreadsheet-dashboard">
      {/* Quick Statistics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4" id="stats-dashboard-grid">
        {/* Total stats */}
        <div className="bg-white rounded-xl shadow-sm hover:shadow-md border border-gray-200/90 p-4 transition duration-200">
          <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Total Submission Claims</div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-2xl font-bold font-mono text-gray-800">{stats.total}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold">Forms</span>
          </div>
        </div>

        {/* Pending Approval */}
        <div className="bg-white rounded-xl shadow-sm hover:shadow-md border border-gray-200/90 p-4 transition duration-200">
          <div className="text-[10px] font-semibold text-amber-500 uppercase tracking-widest">Pending Verification</div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-2xl font-bold font-mono text-amber-600">{stats.pending}</span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-amber-50 text-amber-700 font-extrabold flex items-center gap-1">
              <Clock size={10} className="animate-spin" />
              <span>Review</span>
            </span>
          </div>
        </div>

        {/* Approved Payout */}
        <div className="bg-white rounded-xl shadow-sm hover:shadow-md border border-gray-200/90 p-4 transition duration-200">
          <div className="text-[10px] font-semibold text-emerald-500 uppercase tracking-widest">Approved for Payout</div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-2xl font-bold font-mono text-emerald-600">{stats.approved}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 font-extrabold">Ready</span>
          </div>
        </div>

        {/* Rejected Payout */}
        <div className="bg-white rounded-xl shadow-sm hover:shadow-md border border-gray-200/90 p-4 transition duration-200">
          <div className="text-[10px] font-semibold text-rose-500 uppercase tracking-widest">Ineligible / Rejected</div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-2xl font-bold font-mono text-rose-600">{stats.rejected}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-50 text-rose-700 font-extrabold">Declined</span>
          </div>
        </div>
      </div>

      {/* Physical Folder Directory Selector */}
      <div className="flex flex-col space-y-1.5" id="folder-directory-system">
        <div className="text-xs font-bold text-gray-500 uppercase tracking-widest pl-1 flex items-center gap-1.5">
          <HardDrive size={13} className="text-amber-500" />
          <span>{lang === 'en' ? 'Active Spreadsheet Directories (Folders)' : 'সচল স্প্রেডশীট ডিরেক্টরি (ফোল্ডার তালিকা)'}</span>
        </div>
        <div className="flex items-end gap-2.5 overflow-x-auto pb-1 scrollbar-none">
          
          {/* Folder 1: All Submissions */}
          <button
            onClick={() => setActiveFolder('all')}
            className={`group relative flex items-center gap-3.5 px-6 py-3.5 rounded-t-xl border-t border-x transition-all duration-300 transform outline-hidden ${
              activeFolder === 'all'
                ? 'bg-amber-500 text-white border-amber-600 shadow-[0_-4px_10px_rgba(245,158,11,0.15)] scale-102 z-10 font-bold'
                : 'bg-white hover:bg-gray-55 text-gray-700 border-gray-200 shadow-sm cursor-pointer hover:-translate-y-0.5'
            }`}
            style={{ borderRadius: '12px 12px 0 0' }}
          >
            <div className={`p-1.5 rounded-lg transition-colors ${activeFolder === 'all' ? 'bg-amber-600/30 text-white' : 'bg-amber-50 text-amber-600 group-hover:bg-amber-100'}`}>
              <Files size={18} />
            </div>
            <div className="text-left leading-none">
              <div className="text-[10px] uppercase tracking-wider opacity-85 select-none font-semibold">
                {lang === 'en' ? 'Root Folder' : 'রুট ফোল্ডার'}
              </div>
              <div className="text-sm mt-1 flex items-center gap-1.5 font-sans">
                <span>{lang === 'en' ? 'All Records' : 'সকল রেকর্ড'}</span>
                <span className={`px-2 py-0.5 text-[11px] rounded-full font-mono font-bold ${activeFolder === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'}`}>
                  {submissions.length}
                </span>
              </div>
            </div>
          </button>

          {/* Folder 2: Window A */}
          <button
            onClick={() => setActiveFolder('windowA')}
            className={`group relative flex items-center gap-3.5 px-6 py-3.5 rounded-t-xl border-t border-x transition-all duration-300 transform outline-hidden ${
              activeFolder === 'windowA'
                ? 'bg-[#D97706] text-white border-[#B45309] shadow-[0_-4px_10px_rgba(217,119,6,0.15)] scale-102 z-10 font-bold'
                : 'bg-white hover:bg-amber-50/15 text-gray-700 border-gray-200 shadow-sm cursor-pointer hover:-translate-y-0.5'
            }`}
            style={{ borderRadius: '12px 12px 0 0' }}
          >
            <div className={`p-1.5 rounded-lg transition-colors ${activeFolder === 'windowA' ? 'bg-amber-700/40 text-white' : 'bg-amber-50 text-amber-600 group-hover:bg-amber-100'}`}>
              {activeFolder === 'windowA' ? <FolderOpen size={18} /> : <Folder size={18} />}
            </div>
            <div className="text-left leading-none">
              <div className="text-[10px] uppercase tracking-wider opacity-85 select-none font-semibold">
                {lang === 'en' ? 'Window A' : 'উইন্ডো এ'}
              </div>
              <div className="text-sm mt-1 flex items-center gap-1.5 font-sans">
                <span>{lang === 'en' ? '1st Active Period' : '১ম সচল পর্যায়'}</span>
                <span className={`px-2 py-0.5 text-[11px] rounded-full font-mono font-bold ${activeFolder === 'windowA' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'}`}>
                  {folderCounts.a}
                </span>
              </div>
            </div>
          </button>

          {/* Folder 3: Window B */}
          <button
            onClick={() => setActiveFolder('windowB')}
            className={`group relative flex items-center gap-3.5 px-6 py-3.5 rounded-t-xl border-t border-x transition-all duration-300 transform outline-hidden ${
              activeFolder === 'windowB'
                ? 'bg-[#D97706] text-white border-[#B45309] shadow-[0_-4px_10px_rgba(217,119,6,0.15)] scale-102 z-10 font-bold'
                : 'bg-white hover:bg-amber-50/15 text-gray-700 border-gray-200 shadow-sm cursor-pointer hover:-translate-y-0.5'
            }`}
            style={{ borderRadius: '12px 12px 0 0' }}
          >
            <div className={`p-1.5 rounded-lg transition-colors ${activeFolder === 'windowB' ? 'bg-amber-700/40 text-white' : 'bg-amber-50 text-amber-600 group-hover:bg-amber-100'}`}>
              {activeFolder === 'windowB' ? <FolderOpen size={18} /> : <Folder size={18} />}
            </div>
            <div className="text-left leading-none">
              <div className="text-[10px] uppercase tracking-wider opacity-85 select-none font-semibold">
                {lang === 'en' ? 'Window B' : 'উইন্ডো বি'}
              </div>
              <div className="text-sm mt-1 flex items-center gap-1.5 font-sans">
                <span>{lang === 'en' ? '2nd Active Period' : '২য় সচল পর্যায়'}</span>
                <span className={`px-2 py-0.5 text-[11px] rounded-full font-mono font-bold ${activeFolder === 'windowB' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'}`}>
                  {folderCounts.b}
                </span>
              </div>
            </div>
          </button>

        </div>
      </div>

      {/* Spreadsheet Control Ribbon */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
        <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
          
          {/* Left search */}
          <div className="flex-1 min-w-[280px]">
            <div className="relative">
              <Search className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none" size={16} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={lang === 'en' ? 'Search T-PIN, name, mobile, institution...' : 'টি-পিন, নাম, মোবাইল, অথবা প্রতিষ্ঠান খুঁজুন...'}
                className="w-full pl-9 pr-8 py-2 text-sm border border-gray-250 rounded-xl outline-hidden focus:border-amber-500 focus:ring-2 focus:ring-amber-250 transition-all bg-gray-50/20"
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')} 
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-650 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Filters & Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Status filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-gray-500 font-medium whitespace-nowrap"><Filter size={12} className="inline mr-1" />Status:</span>
              <select
                value={statusFilter}
                onChange={(e: any) => setStatusFilter(e.target.value)}
                className="py-1.5 px-2.5 bg-white border border-gray-250 rounded-lg outline-hidden text-gray-700 font-medium"
              >
                <option value="All">All Claims Status</option>
                <option value="Pending">⌛ Pending</option>
                <option value="Approved">✅ Approved</option>
                <option value="Rejected">❌ Rejected</option>
              </select>
            </div>

            {/* Programs Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <select
                value={programFilter}
                onChange={(e: any) => setProgramFilter(e.target.value)}
                className="py-1.5 px-2.5 bg-white border border-gray-250 rounded-lg outline-hidden text-gray-700 font-medium max-w-[150px] truncate"
              >
                <option value="All">All Programs</option>
                {availablePrograms.map(prog => (
                  <option key={prog} value={prog}>{prog}</option>
                ))}
              </select>
            </div>

            {/* Bulk Actions overlay */}
            {selectedCount > 0 && (
              <div className="flex items-center gap-1.5 border-l-2 border-gray-200 pl-3 animate-fadeIn">
                <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2 py-1 rounded">
                  {selectedCount} Selected
                </span>
                <button 
                  onClick={() => handleBulkStatusChange('Approved')}
                  className="p-1 px-2 rounded text-xs bg-emerald-500 hover:bg-emerald-600 text-white font-medium cursor-pointer"
                  title="Approve Selected"
                >
                  Approve
                </button>
                <button 
                  onClick={() => handleBulkStatusChange('Rejected')}
                  className="p-1 px-2 rounded text-xs bg-rose-500 hover:bg-rose-600 text-white font-medium cursor-pointer"
                  title="Reject Selected"
                >
                  Reject
                </button>
                <button 
                  onClick={handleBulkDelete}
                  className="p-1.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
                  title="Delete Selected"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}

            {/* General Actions */}
            <div className="flex items-center gap-1.5 ml-auto lg:ml-0">
              {handleFetchFromSheets && (
                <button
                  type="button"
                  onClick={() => handleFetchFromSheets()}
                  className="flex items-center gap-1.5 text-xs font-bold py-2 px-3 bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-250 rounded-xl transition cursor-pointer"
                  title={lang === 'en' ? 'Download/Refresh registry live from Google Sheets' : 'সরাসরি গুগল শিট থেকে তথ্য ডাউনলোড বা রিফ্রেশ করুন'}
                >
                  <RefreshCw size={13} className="animate-spin" style={{ animationDuration: '4s' }} />
                  <span>{lang === 'en' ? 'Fetch Google Sheet' : 'শিট থেকে ডেটা লোড'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 text-xs font-bold py-2 px-3 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-250 rounded-xl transition cursor-pointer"
                title="Download CSV file representation of current database"
              >
                <Download size={13} />
                <span>Export CSV Ledger</span>
              </button>


            </div>
          </div>
        </div>


      </div>

      {/* Sheets Style Sheet Data Grid */}
      <div className="bg-white rounded-xl border border-gray-250 shadow-sm overflow-hidden" id="sheet-parent-table">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px] text-left">
            <thead className="bg-[#f8f9fa] border-b border-gray-250 sticky top-0 font-sans text-gray-700">
              <tr className="divide-x divide-gray-200">
                {/* Checkbox select column */}
                <th className="px-3 py-2 w-9 bg-[#f1f3f5] text-center select-none">
                  <input
                    type="checkbox"
                    checked={filteredSubmissions.length > 0 && filteredSubmissions.every(s => checkedRows[s.id])}
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300 text-amber-500 focus:ring-0 h-3.5 w-3.5"
                  />
                </th>

                {visibleColumns.sl && (
                  <th 
                    onClick={() => handleSort('sl')}
                    className="px-3 py-2.5 font-bold text-center w-12 cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368]"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.sl}</span>
                      {sortField === 'sl' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.timestamp && (
                  <th 
                    onClick={() => handleSort('timestamp')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[125px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.timestamp}</span>
                      {sortField === 'timestamp' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.email && (
                  <th 
                    onClick={() => handleSort('email')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[160px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.email}</span>
                      {sortField === 'email' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.tPin && (
                  <th 
                    onClick={() => handleSort('tPin')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[100px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.tPin}</span>
                      {sortField === 'tPin' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.fullName && (
                  <th 
                    onClick={() => handleSort('fullName')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[150px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.fullName}</span>
                      {sortField === 'fullName' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.institution && (
                  <th 
                    onClick={() => handleSort('institution')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[180px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.institution}</span>
                      {sortField === 'institution' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.programs && (
                  <th className="px-4 py-2.5 font-bold text-[#5f6368] min-w-[200px] text-center">
                    <span>{currentHeaders.programs}</span>
                  </th>
                )}

                {visibleColumns.nagad && (
                  <th 
                    onClick={() => handleSort('nagadNumber')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[150px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.nagad}</span>
                      {sortField === 'nagadNumber' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.mobile && (
                  <th 
                    onClick={() => handleSort('mobileNumber')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[140px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.mobile}</span>
                      {sortField === 'mobileNumber' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.status && (
                  <th 
                    onClick={() => handleSort('status')}
                    className="px-4 py-2.5 font-bold cursor-pointer hover:bg-[#eaecee] select-none text-[#5f6368] min-w-[120px] text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{currentHeaders.approved}</span>
                      {sortField === 'status' && <ArrowUpDown size={10} />}
                    </div>
                  </th>
                )}

                {visibleColumns.actions && (
                  <th className="px-4 py-2.5 font-bold text-center text-[#5f6368] min-w-[100px]">
                    <span>{currentHeaders.actions}</span>
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-150 font-mono text-[13px] text-gray-800">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-6 py-14 text-center text-gray-500 font-sans" id="sheet-data-empty-row">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="bg-amber-50 text-amber-500 p-3 rounded-full border border-amber-200/50 mb-1 animate-pulse">
                        <FileSpreadsheet size={32} />
                      </div>
                      <p className="font-bold text-gray-800 text-sm md:text-base tracking-tight">
                        {lang === 'en' ? 'Data Empty in Google Sheet' : 'গুগল শিটে কোনো ডেটা নেই (Data Empty in Google Sheet)'}
                      </p>
                      <p className="text-xs text-gray-400 max-w-md mx-auto leading-relaxed">
                        {lang === 'en' 
                          ? 'We did not find any records inside your Google Sheet. You can submit a new payment claim using the form above.'
                          : 'আপনার গুগল শিটে কোনো পেমেন্ট রেকর্ড খুঁজে পাওয়া যায়নি। উপরের ফর্মটি পূরণ করে সাবমিট করুন।'}
                      </p>
                      <div className="flex items-center gap-3.5 mt-3 justify-center">
                        {handleFetchFromSheets && (
                          <button
                            onClick={() => handleFetchFromSheets()}
                            className="text-xs bg-amber-500 hover:bg-amber-600 border border-amber-500 text-white font-bold py-2 px-4 rounded-xl transition duration-150 cursor-pointer shadow-xs"
                          >
                            {lang === 'en' ? 'Refresh Sheet' : 'শিট রিফ্রেশ'}
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((row) => {
                  const isSelected = selectedRowId === row.id;
                  const isChecked = !!checkedRows[row.id];
                  
                  return (
                    <tr 
                      key={row.id}
                      onClick={() => setSelectedRowId(isSelected ? null : row.id)}
                      className={`divide-x divide-gray-150 hover:bg-amber-50/15 cursor-cell transition-colors ${
                        isChecked ? 'bg-amber-50/30' : isSelected ? 'bg-amber-50/20' : 'bg-white'
                      }`}
                    >
                      {/* Checkbox select column */}
                      <td className="px-3 py-2 text-center select-none bg-[#f8f9fa] border-r border-gray-150" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => toggleRowCheck(row.id, e as any)}
                          className="rounded border-gray-300 text-amber-500 focus:ring-0 h-3.5 w-3.5"
                        />
                      </td>

                      {visibleColumns.sl && (
                        <td className="px-3 py-2 text-center text-gray-500 bg-[#f8f9fa] text-[11px] font-bold border-r border-gray-150">
                          {row.sl}
                        </td>
                      )}

                      {visibleColumns.timestamp && (
                        <td className="px-4 py-2 font-mono text-xs text-gray-500 max-w-[140px] truncate text-center" title={row.timestamp}>
                          {row.timestamp}
                        </td>
                      )}

                      {visibleColumns.email && (
                        <td className="px-4 py-2 font-sans text-gray-650 max-w-[170px] truncate text-center" title={row.email}>
                          {row.email}
                        </td>
                      )}

                      {visibleColumns.tPin && (
                        <td className="px-4 py-2 font-mono text-xs font-bold text-slate-700 text-center">
                          {row.tPin}
                        </td>
                      )}

                      {visibleColumns.fullName && (
                        <td className="px-4 py-2 font-sans font-medium text-gray-900 max-w-[160px] truncate text-center" title={row.fullName}>
                          {row.fullName}
                        </td>
                      )}

                      {visibleColumns.institution && (
                        <td className="px-4 py-2 font-sans text-gray-600 max-w-[180px] truncate text-center" title={row.institution}>
                          {row.institution}
                        </td>
                      )}

                      {visibleColumns.programs && (
                        <td className="px-4 py-2 font-sans text-xs text-gray-700 max-w-[210px] truncate text-center" title={row.programs.join(', ')}>
                          <div className="flex flex-wrap gap-1 justify-center">
                            {row.programs.map((p, pIdx) => (
                              <span key={pIdx} className="bg-gray-100 text-gray-700 text-[10px] px-1.5 py-0.5 rounded font-medium border border-gray-200">
                                {p}
                              </span>
                            ))}
                          </div>
                        </td>
                      )}

                      {visibleColumns.nagad && (
                        <td className="px-4 py-2 font-mono text-orange-650 font-semibold select-all text-center">
                          {row.nagadNumber}
                        </td>
                      )}

                      {visibleColumns.mobile && (
                        <td className="px-4 py-2 font-mono text-gray-650 select-all text-center">
                          {row.mobileNumber}
                        </td>
                      )}

                      {visibleColumns.status && (
                        <td className="px-4 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="relative inline-block text-left">
                            <select
                              value={row.status === 'Rejected' ? 'Rejected' : row.status}
                              onChange={(e) => onUpdateStatus(row.id, e.target.value as any)}
                              className={`cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border font-sans focus:outline-none focus:ring-0 appearance-none pr-7 text-center select-none transition-all duration-200 shadow-xs ${
                                row.status === 'Approved'
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-850 border-emerald-200'
                                  : row.status === 'Rejected' || row.status === 'Rejected'
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-850 border-rose-200'
                                    : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-250'
                              }`}
                              style={{
                                backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='${row.status === 'Approved' ? '%23065f46' : row.status === 'Rejected' ? '%23991b1b' : '%2392400e'}' viewBox='0 0 16 16'><path fill-rule='evenodd' d='M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z'/></svg>")`,
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: 'right 8px center',
                                backgroundSize: '10px'
                              }}
                            >
                              <option value="Approved" className="text-emerald-800 font-bold bg-white">{lang === 'en' ? 'Approved' : 'অনুমোদিত'}</option>
                              <option value="Pending" className="text-amber-800 font-bold bg-white">{lang === 'en' ? 'Pending' : 'পেন্ডিং'}</option>
                              <option value="Rejected" className="text-rose-800 font-bold bg-white">{lang === 'en' ? 'Rejected' : 'প্রত্যাখ্যাত'}</option>
                            </select>
                          </div>
                        </td>
                      )}

                      {visibleColumns.actions && (
                        <td className="px-4 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Fast-switch status buttons for easy admin touch */}
                            {row.status !== 'Approved' && (
                              <button
                                onClick={() => onUpdateStatus(row.id, 'Approved')}
                                className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-500 hover:text-white transition cursor-pointer"
                                title="Set Approved"
                              >
                                <Check size={12} />
                              </button>
                            )}
                            {row.status !== 'Rejected' && (
                              <button
                                onClick={() => onUpdateStatus(row.id, 'Rejected')}
                                className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                                title="Set Rejected"
                              >
                                <X size={12} />
                              </button>
                            )}
                            <button
                              onClick={(e) => triggerDelete(row.id, e)}
                              className="p-1 rounded bg-gray-50 text-gray-500 hover:bg-gray-150 hover:text-red-650 transition cursor-pointer"
                              title="Delete Submission"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        
        {/* Table footer mimicking google sheet stats */}
        <div className="bg-[#f8f9fa] border-t border-gray-250 px-4 py-2.5 text-xs text-[#5f6368] font-sans flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            <span>Showing <b>{filteredSubmissions.length}</b> of {submissions.length} total entries</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1 font-mono text-[11px]">
              <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block"></span>
              <span>Paid: {stats.approved}</span>
            </span>
            <span className="flex items-center gap-1 font-mono text-[11px]">
              <span className="h-2 w-2 rounded-full bg-amber-500 inline-block"></span>
              <span>Needs Review: {stats.pending}</span>
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-[11px] text-gray-400">Sheet Grid: 99.9% synched</span>
          </div>
        </div>
      </div>

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-fade-in border border-gray-200" onClick={(e) => e.stopPropagation()}>
            <div className="bg-rose-50 px-5 py-4 border-b border-rose-100 flex items-center gap-3">
              <div className="bg-white p-1.5 rounded-full text-rose-500 shadow-xs">
                <Trash2 size={18} />
              </div>
              <h3 className="font-bold text-gray-800 font-sans">
                {lang === 'en' ? 'Confirm Deletion' : 'এন্ট্রি ডিলিট নিশ্চিত করুন'}
              </h3>
            </div>
            
            <div className="px-5 py-5 space-y-4">
              <p className="text-sm text-gray-650 leading-relaxed font-medium">
                {lang === 'en' 
                  ? 'To permanently delete this entry from both the local database and Google Sheets, please enter the following 4-digit security code:'
                  : 'লোকাল ডাটাবেজ এবং গুগল শিট উভয় জায়গা থেকেই এন্ট্রিটিকে চিরতরে মুছে ফেলার জন্য দয়া করে নিচের ৪-ডিজিটের পিন কোডটি টাইপ করুন:'}
              </p>
              
              <div className="flex justify-center my-3">
                <div className="bg-gray-100 px-6 py-2 rounded-xl text-2xl tracking-[0.2em] font-mono font-bold text-gray-800 border border-gray-200 shadow-inner select-all">
                  {deleteCode}
                </div>
              </div>
              
              <div className="pt-2">
                <input
                  autoFocus
                  type="text"
                  maxLength={4}
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.replace(/\D/g, ''))}
                  placeholder={lang === 'en' ? 'Type code here...' : 'এখানে কোডটি লিখুন...'}
                  className="w-full px-4 py-2.5 text-center text-lg font-mono tracking-widest border border-gray-300 rounded-xl focus:border-rose-500 focus:ring-2 focus:ring-rose-200 outline-none transition-all placeholder:text-gray-400 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmDelete();
                    if (e.key === 'Escape') setDeleteId(null);
                  }}
                />
              </div>
            </div>
            
            <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-150 flex gap-2">
              <button
                onClick={() => setDeleteId(null)}
                className="flex-1 px-4 py-2 bg-white border border-gray-250 text-gray-700 font-bold rounded-xl text-sm transition-colors hover:bg-gray-50 focus:outline-none focus:bg-gray-100"
              >
                {lang === 'en' ? 'Cancel' : 'বাতিল'}
              </button>
              <button
                onClick={confirmDelete}
                disabled={inputCode.length !== 4}
                className="flex-1 px-4 py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 disabled:bg-rose-500 text-white font-bold rounded-xl text-sm transition-colors shadow-xs"
              >
                {lang === 'en' ? 'Delete' : 'ডিলিট'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
