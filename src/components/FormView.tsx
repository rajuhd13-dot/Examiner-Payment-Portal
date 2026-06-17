import React, { useState } from 'react';
import { Submission } from '../types';
import { 
  User, Mail, Key, School, BookOpen, Smartphone, Wallet, 
  CheckCircle2, AlertCircle, Sparkles, RefreshCw, Calendar, Lock
} from 'lucide-react';
import { motion } from 'motion/react';

interface FormViewProps {
  onSubmit: (data: Omit<Submission, 'sl' | 'id' | 'timestamp' | 'status'>) => void;
  lang: 'en' | 'bn';
  availablePrograms: string[];
  isFormActive?: boolean;
  existingSubmissions?: Submission[];
  formSettings?: {
    alwaysActive: boolean;
    period1Start: number;
    period1End: number;
    period2Start: number;
    period2End: number;
  };
}

export default function FormView({ 
  onSubmit, 
  lang, 
  availablePrograms,
  isFormActive = true,
  existingSubmissions = [],
  formSettings
}: FormViewProps) {
  // Form values
  const [email, setEmail] = useState('');
  const [tPin, setTPin] = useState('');
  const [fullName, setFullName] = useState('');
  const [institution, setInstitution] = useState('');
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [customProgram, setCustomProgram] = useState('');
  const [nagadNumber, setNagadNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');



  // Field touches/errors
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedData, setSubmittedData] = useState<any>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  // Institution suggestions
  const commonInstitutions = [
    'University of Dhaka',
    'Jahangirnagar University',
    'Bangladesh University of Engineering and Technology (BUET)',
    'Jagannath University',
    'Dhaka Medical College',
    'Sir Salimullah Medical College',
    'Shaheed Suhrawardy Medical College',
    'Mugda Medical College',
    'Sher-e-Bangla Agricultural University',
    'Bangladesh University of Professionals (BUP)',
    'Dhaka Dental College',
    'Military Institute of Science and Technology (MIST)',
    'Bangladesh University of Textiles (BUTEX)'
  ];

      // Translations
  const t = {
    en: {
      personalInfo: 'Personal Details',
      emailLabel: 'Email Address',
      emailPlaceholder: 'example@institution.edu',
      tpinLabel: 'Your T-PIN',
      tpinPlaceholder: 'T-2348',
      nameLabel: 'Your Full Name',
      namePlaceholder: 'Md. Ashraful Islam',
      instLabel: 'Your Institution',
      instPlaceholder: 'Select or write your university name',
      programsSection: 'The programs whose exam scripts I am currently evaluating',
      programsSub: 'Select all programs applicable to your current scripts',
      otherLabel: 'Other program...',
      mobileBankingLabel: 'Your Mobile Banking Number (Nagad)',
      mobileBankingPlaceholder: '11-digit Nagad Wallet Number',
      mobileLabel: 'Your Mobile Number',
      mobilePlaceholder: '11-digit Contact Mobile Number',
      sameAsNagad: 'Same as Nagad Number',
      calculatorTitle: 'Estimated Honararium Calculator (Optional)',
      calculatorSub: 'Estimate your payment claim based on scripts evaluated',
      scriptCountLabel: 'No. of Scripts',
      rateLabel: 'Rate per Script (BDT)',
      estPayout: 'Estimated Payment Amount',
      submitBtn: 'Submit Details',
      submitting: 'Submitting...',
      successTitle: 'Submission Successful!',
      successSub: 'Your payment information has been added to the central database.',
      successRef: 'Reference ID',
      successNote: 'Your payment claim details have been securely logged in our central database. Authorized portal administrators will evaluate and process your Nagad payout shortly.',
      submitAnother: 'Submit Another Request',
      validationErrors: 'Please fill in all required fields marked with active errors.',
      required: 'Required',
      invalidEmail: 'Please enter a valid email address',
      invalidPhone: 'Must be an 11-digit Bangladeshi number starting with 01',
      invalidTPin: 'PIN has to be alphanumeric (e.g., T-1234 or E998)',
      duplicateEntry: 'Error: You have already registered with this T-PIN or Email.'
    },
    bn: {
      personalInfo: 'ব্যক্তিগত তথ্য',
      emailLabel: 'ইমেইল এড্রেস',
      emailPlaceholder: 'example@institution.edu',
      tpinLabel: 'টি-পিন',
      tpinPlaceholder: 'T-2348',
      nameLabel: 'আপনার পূর্ণ নাম',
      namePlaceholder: 'মো: আশরাফুল ইসলাম',
      instLabel: 'আপনার শিক্ষা প্রতিষ্ঠান',
      instPlaceholder: 'শিক্ষা প্রতিষ্ঠান নির্বাচন করুন বা নাম লিখুন',
      programsSection: 'বর্তমানে যে যে প্রোগ্রামের খাতা মূল্যায়ন করেন',
      programsSub: 'যে সকল প্রোগ্রামের খাতা বর্তমানে মূল্যায়ন করছেন সেগুলো টিক দিন',
      otherLabel: 'অন্যান্য প্রোগ্রাম...',
      mobileBankingLabel: 'আপনার মোবাইল ব্যাংকিং নম্বর (নগদ)',
      mobileBankingPlaceholder: '১১ ডিজিটের নগদ ওয়ালেট নম্বর',
      mobileLabel: 'আপনার মোবাইল নম্বর',
      mobilePlaceholder: '১১ ডিজিটের যোগাযোগ নম্বর',
      sameAsNagad: 'সংযুক্ত নগদ নম্বরের অনুরূপ',
      calculatorTitle: 'আনুমানিক সম্মানী ক্যালকুলেটর (ঐচ্ছিক)',
      calculatorSub: 'মূল্যায়িত উত্তরপত্রের সংখ্যানুযায়ী আনুমানিক সম্মানী বের করুন',
      scriptCountLabel: 'খাতার সংখ্যা',
      rateLabel: 'প্রতি খাতার মূল্য (টাকা)',
      estPayout: 'খাতা মূল্যায়ন বাবদ মোট সম্মানী',
      submitBtn: 'তথ্য জমা দিন',
      submitting: 'জমা দেওয়া হচ্ছে...',
      successTitle: 'আবেদনটি সফলভাবে জমা হয়েছে!',
      successSub: 'আপনার পেমেন্ট বিবরণী কেন্দ্রীয় সার্ভার ডাটাবেজে লিপিবদ্ধ করা হয়েছে।',
      successRef: 'রেফারেন্স আইডি',
      successNote: 'আপনার সম্মানী পেমেন্ট আবেদনটি সেন্ট্রাল ডাটাবেজে সুরক্ষিতভাবে সংরক্ষণ করা হয়েছে। ক্ষমতাপ্রাপ্ত অ্যাডমিন তা মূল্যায়নপূর্বক অনুমোদন ও নগদ ওয়ালেটে পেমেন্ট সম্পন্ন করবেন।',
      submitAnother: 'আরেকটি আবেদন করুন',
      validationErrors: 'অনুগ্রহ করে সতর্ক সংকেত যুক্ত প্রয়োজনীয় ঘরগুলো সঠিকভাবে পূরণ করুন।',
      required: 'আবশ্যক',
      invalidEmail: 'সঠিক ইমেইল এড্রেস লিখুন',
      invalidPhone: '০১ দিয়ে শুরু হওয়া ১১ ডিজিটের বাংলাদেশি নম্বর হতে হবে',
      invalidTPin: 'অবশ্যই ইংরেজি অক্ষরের কোড হতে হবে (যেমন: T-1234)',
      duplicateEntry: 'ত্রুটি: আপনি ইতিমধ্যেই এই টি-পিন বা ইমেইল ব্যবহার করে আবেদন করেছেন।'
    }
  };

  const curr = t[lang];

  // Validation Checkers
  const validateEmail = (emailStr: string) => {
    const rx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return rx.test(emailStr);
  };

  const validatePhone = (num: string) => {
    const rx = /^01[3-9]\d{8}$/;
    return rx.test(num);
  };

  const validateTPin = (pin: string) => {
    return pin.trim().length >= 3;
  };

  // Form check
  const errors = {
    email: touched.email && (!email ? curr.required : !validateEmail(email) ? curr.invalidEmail : ''),
    tPin: touched.tPin && (!tPin ? curr.required : !validateTPin(tPin) ? curr.invalidTPin : ''),
    fullName: touched.fullName && (!fullName ? curr.required : ''),
    institution: touched.institution && (!institution ? curr.required : ''),
    programs: touched.programs && (selectedPrograms.length === 0 && !customProgram ? curr.required : ''),
    nagadNumber: touched.nagadNumber && (!nagadNumber ? curr.required : !validatePhone(nagadNumber) ? curr.invalidPhone : ''),
    mobileNumber: touched.mobileNumber && (!mobileNumber ? curr.required : !validatePhone(mobileNumber) ? curr.invalidPhone : ''),
  };

  const isFormValid = 
    email && validateEmail(email) &&
    tPin && validateTPin(tPin) &&
    fullName.trim().length > 0 &&
    institution.trim().length > 0 &&
    (selectedPrograms.length > 0 || customProgram.trim().length > 0) &&
    nagadNumber && validatePhone(nagadNumber) &&
    mobileNumber && validatePhone(mobileNumber);

  const handleProgramToggle = (prog: string) => {
    if (selectedPrograms.includes(prog)) {
      setSelectedPrograms(selectedPrograms.filter(p => p !== prog));
    } else {
      setSelectedPrograms([...selectedPrograms, prog]);
    }
    setTouched({ ...touched, programs: true });
  };

  const syncPhoneNumbers = () => {
    setMobileNumber(nagadNumber);
    setTouched({ ...touched, mobileNumber: true });
  };

  const handleFieldBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDuplicateError(null);
    
    // Touch all fields to show errors if any
    const allTouched = {
      email: true,
      tPin: true,
      fullName: true,
      institution: true,
      programs: true,
      nagadNumber: true,
      mobileNumber: true
    };
    setTouched(allTouched);

    if (!isFormValid) {
      return;
    }

    // Check for duplicate registration locally
    const isDuplicate = existingSubmissions.some(
      sub => sub.tPin.toUpperCase() === tPin.trim().toUpperCase() || 
             sub.email.toLowerCase() === email.trim().toLowerCase()
    );

    if (isDuplicate) {
      setDuplicateError(curr.duplicateEntry);
      return;
    }

    const finalPrograms = [...selectedPrograms];
    if (customProgram.trim()) {
      finalPrograms.push(customProgram.trim());
    }

    const newClaim = {
      email: email.trim(),
      tPin: tPin.trim().toUpperCase(),
      fullName: fullName.trim(),
      institution: institution.trim(),
      programs: finalPrograms,
      nagadNumber: nagadNumber.trim(),
      mobileNumber: mobileNumber.trim(),
    };

    setSubmittedData(newClaim);
    setIsSuccess(true);
    onSubmit(newClaim);
  };

  const resetForm = () => {
    setEmail('');
    setTPin('');
    setFullName('');
    setInstitution('');
    setSelectedPrograms([]);
    setCustomProgram('');
    setNagadNumber('');
    setMobileNumber('');
    setTouched({});
    setIsSuccess(false);
    setSubmittedData(null);
  };

  if (!isFormActive) {
    return (
      <div className="max-w-md mx-auto py-3" id="form-inactive-portal">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-150 overflow-hidden transform transition-all duration-300 hover:shadow-xl">
          {/* Accent border with smooth warm gradient */}
          <div className="h-1.5 bg-gradient-to-r from-amber-500 via-orange-400 to-amber-600"></div>
          
          <div className="p-5 text-center space-y-4">
            {/* Elite Status Pill */}
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase bg-amber-50 text-amber-700 border border-amber-200/40">
              <span className="h-1 w-1 rounded-full bg-amber-500 animate-pulse"></span>
              <span>{lang === 'en' ? 'Scheduled Portal' : 'নির্ধারিত সময়সূচী'}</span>
            </div>

            {/* Futuristic Concentric Glass Icon Ring */}
            <div className="flex justify-center">
              <div className="relative p-2.5 bg-slate-50 rounded-full border border-slate-100 shadow-inner">
                <div className="relative bg-white p-2.5 rounded-xl text-amber-500 shadow-xs border border-amber-100 flex items-center justify-center">
                  <Calendar size={24} className="text-amber-500" />
                  <div className="absolute -bottom-0.5 -right-0.5 bg-slate-900 text-white p-0.5 rounded shadow-xs">
                    <Lock size={8} />
                  </div>
                </div>
              </div>
            </div>
            
            {/* Premium Typography Heading */}
            <div className="space-y-1">
              <h2 className="text-lg md:text-xl font-extrabold text-slate-900 tracking-tight font-sans">
                {lang === 'en' ? 'Portal Registration Closed' : 'রেজিস্ট্রেশন পোর্টাল বন্ধ আছে'}
              </h2>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-relaxed">
                {lang === 'en' 
                  ? 'Registration is active only during twice-monthly operational periods.'
                  : 'প্রশাসনিক নিয়মানুযায়ী শুধুমাত্র নির্ধারিত সময়সীমায় পোর্টাল সচল থাকে।'}
              </p>
            </div>

            {/* Professional Schedule Timetable Details */}
            {formSettings && !formSettings.alwaysActive && (
              <div className="bg-[#f8fafc] border border-slate-150 rounded-xl p-3.5 text-left space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Lock size={11} className="text-slate-400" />
                    <span>{lang === 'en' ? 'Active Cycles' : 'সচল মেয়াদের সময়সূচী'}</span>
                  </h3>
                  {/* Today Pill */}
                  <span className="text-[10px] font-bold text-[#e18e11] bg-amber-50 border border-amber-200/50 px-2 py-0.5 rounded font-mono flex items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-amber-600 animate-bounce"></span>
                    {lang === 'en' ? `Today: Day ${new Date().getDate()}` : `${new Date().getDate()} তারিখ`}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Window A Card */}
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/60 hover:border-amber-200 transition-colors shadow-2xs group">
                    <div className="text-[9px] uppercase font-bold tracking-wider text-slate-400 group-hover:text-amber-500 transition-colors">
                      {lang === 'en' ? 'Phase 1 (Window A)' : '১ম মেয়াদ (উইন্ডো এ)'}
                    </div>
                    <div className="text-xs font-extrabold text-slate-800 mt-1 font-mono flex items-center gap-1">
                      <span className="inline-block w-1 h-1 rounded-full bg-amber-500"></span>
                      <span>
                        {lang === 'en' 
                          ? `Day ${formSettings.period1Start} — ${formSettings.period1End}` 
                          : `তারিখ ${formSettings.period1Start} — ${formSettings.period1End}`}
                      </span>
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">
                      {lang === 'en' ? 'Day of month' : 'চলতি মাসের দিন'}
                    </div>
                  </div>

                  {/* Window B Card */}
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/60 hover:border-amber-200 transition-colors shadow-2xs group">
                    <div className="text-[9px] uppercase font-bold tracking-wider text-slate-400 group-hover:text-amber-500 transition-colors">
                      {lang === 'en' ? 'Phase 2 (Window B)' : '২য় মেয়াদ (উইন্ডো বি)'}
                    </div>
                    <div className="text-xs font-extrabold text-slate-800 mt-1 font-mono flex items-center gap-1">
                      <span className="inline-block w-1 h-1 rounded-full bg-amber-500"></span>
                      <span>
                        {lang === 'en' 
                          ? `Day ${formSettings.period2Start} — ${formSettings.period2End}` 
                          : `তারিখ ${formSettings.period2Start} — ${formSettings.period2End}`}
                      </span>
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">
                      {lang === 'en' ? 'Day of month' : 'চলতি মাসের দিন'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Compact Instructions Notice Banner */}
            <div className="bg-amber-50/40 border border-amber-200/50 rounded-xl p-3 flex items-start gap-2 max-w-sm mx-auto text-left">
              <div className="bg-amber-500 text-white p-0.5 rounded mt-0.5 shadow-xs shrink-0">
                <AlertCircle size={12} />
              </div>
              <div className="space-y-0.5">
                <div className="text-[10px] font-bold text-amber-900 leading-none">
                  {lang === 'en' ? 'System Instruction' : 'সিস্টেম নির্দেশনা'}
                </div>
                <div className="text-[10px] text-amber-850 font-medium leading-normal">
                  {lang === 'en' 
                    ? 'Please return during one of our active scheduled operational slots above.' 
                    : 'দয়া করে ওপরের নির্ধারিত সচল তারিখগুলোর মধ্যে প্রবেশ করে পুনরায় চেষ্টা করুন।'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto" id="main-claim-form-container">
      {isSuccess ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white border-2 border-emerald-500 rounded-2xl shadow-xl overflow-hidden"
          id="success-alert-card"
        >
          <div className="bg-emerald-50 px-6 py-8 text-center border-b border-emerald-100">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-emerald-100 text-emerald-600 mb-4 animate-bounce">
              <CheckCircle2 size={36} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 font-sans tracking-tight">
              {curr.successTitle}
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              {curr.successSub}
            </p>
          </div>

          <div className="p-6 md:p-8 space-y-6">
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100 space-y-3 font-mono text-sm">
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500 font-sans font-medium">Full Name:</span>
                <span className="text-gray-900 font-bold">{submittedData?.fullName}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500 font-sans font-medium">T-PIN:</span>
                <span className="text-gray-900 font-bold text-emerald-600">{submittedData?.tPin}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500 font-sans font-medium">Institution:</span>
                <span className="text-gray-900 font-medium text-right">{submittedData?.institution}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="text-gray-500 font-sans font-medium">Nagad No.:</span>
                <span className="text-gray-900 font-bold text-orange-600 font-mono">{submittedData?.nagadNumber}</span>
              </div>
              <div className="flex justify-between pb-1">
                <span className="text-gray-500 font-sans font-medium">Evaluating Programs:</span>
                <span className="text-gray-900 font-medium text-right max-w-[200px] truncate">{submittedData?.programs.join(', ')}</span>
              </div>
            </div>

            <p className="text-sm text-gray-600 bg-blue-50 border border-blue-100 text-blue-800 rounded-lg p-4 flex gap-3 text-left">
              <AlertCircle className="shrink-0 text-blue-500 mt-0.5" size={18} />
              <span>{curr.successNote}</span>
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={resetForm}
                id="reset-form-btn"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 border border-gray-300 rounded-xl font-medium text-gray-700 bg-white hover:bg-gray-50 transition shadow-sm cursor-pointer"
              >
                <RefreshCw size={16} />
                {curr.submitAnother}
              </button>
            </div>
          </div>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden" id="examiner-registration-form">
          {/* Header decoration */}
          <div className="h-2 bg-gradient-to-r from-red-500 via-orange-500 to-amber-500"></div>
          
          <div className="p-6 md:p-8 space-y-8">
            {/* Header info */}
            <div className="border-b border-gray-100 pb-6">
              <h2 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight font-sans">
                {lang === 'en' ? 'Mobile Banking Payment Account Registration Form' : 'মোবাইল ব্যাংকিং পেমেন্ট অ্যাকাউন্ট রেজিস্ট্রেশন ফরম'}
              </h2>
              <p className="text-gray-500 text-sm mt-1">
                {lang === 'en' 
                  ? "Please complete the form with precise details. Don't take any physical payments at this time. You will receive an email notification regarding the updated payment status." 
                  : 'অনুগ্রহ করে সঠিক তথ্য দিয়ে ফর্মটি পূরণ করুন। এই সময়ে কোনো ফিজিক্যাল পেমেন্ট নিবেন না। পেমেন্ট স্ট্যাটাস আপডেট হলে আপনার ইমেইলে নোটিফিকেশন চলে যাবে।'}
              </p>
            </div>

            {/* Section 1: Professional details */}
            <div className="space-y-6">
              <div className="flex items-center gap-2 border-l-4 border-amber-500 pl-3">
                <User className="text-amber-500 shrink-0" size={18} />
                <h3 className="font-semibold text-gray-800 text-base">{curr.personalInfo}</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Full Name */}
                <div className="space-y-1.5" id="form-group-fullname">
                  <label htmlFor="fullName" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    {curr.nameLabel} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="fullName"
                      type="text"
                      aria-required="true"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => handleFieldBlur('fullName')}
                      placeholder={curr.namePlaceholder}
                      className={`w-full text-sm pl-3 pr-3 py-2.5 bg-gray-55 border rounded-xl outline-hidden focus:ring-2 transition-all ${
                        errors.fullName 
                          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-gray-250 focus:border-amber-500 focus:ring-amber-200 bg-white'
                      }`}
                    />
                  </div>
                  {errors.fullName && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 mt-1 animate-fadeIn">
                      <AlertCircle size={12} />
                      {errors.fullName}
                    </p>
                  )}
                </div>

                {/* T-PIN */}
                <div className="space-y-1.5" id="form-group-tpin">
                  <label htmlFor="tPin" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    {curr.tpinLabel} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                      <Key size={16} />
                    </span>
                    <input
                      id="tPin"
                      type="text"
                      aria-required="true"
                      value={tPin}
                      onChange={(e) => setTPin(e.target.value)}
                      onBlur={() => handleFieldBlur('tPin')}
                      placeholder={curr.tpinPlaceholder}
                      className={`w-full text-sm pl-10 pr-3 py-2.5 border rounded-xl outline-hidden focus:ring-2 transition-all font-mono uppercase ${
                        errors.tPin 
                          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-gray-250 focus:border-amber-500 focus:ring-amber-200 bg-white'
                      }`}
                    />
                  </div>
                  {errors.tPin && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 mt-1 animate-fadeIn">
                      <AlertCircle size={12} />
                      {errors.tPin}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Email Address */}
                <div className="space-y-1.5" id="form-group-email">
                  <label htmlFor="email" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    {curr.emailLabel} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                      <Mail size={16} />
                    </span>
                    <input
                      id="email"
                      type="email"
                      aria-required="true"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => handleFieldBlur('email')}
                      placeholder={curr.emailPlaceholder}
                      className={`w-full text-sm pl-10 pr-3 py-2.5 border rounded-xl outline-hidden focus:ring-2 transition-all ${
                        errors.email 
                          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-gray-250 focus:border-amber-500 focus:ring-amber-200 bg-white'
                      }`}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 mt-1">
                      <AlertCircle size={12} />
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Institution with suggestions */}
                <div className="space-y-1.5" id="form-group-institution">
                  <label htmlFor="institution" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    {curr.instLabel} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                      <School size={16} />
                    </span>
                    <input
                      id="institution"
                      type="text"
                      list="institution-list"
                      aria-required="true"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      onBlur={() => handleFieldBlur('institution')}
                      placeholder={curr.instPlaceholder}
                      className={`w-full text-sm pl-10 pr-3 py-2.5 border rounded-xl outline-hidden focus:ring-2 transition-all ${
                        errors.institution 
                          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-gray-250 focus:border-amber-500 focus:ring-amber-200 bg-white'
                      }`}
                    />
                    <datalist id="institution-list">
                      {commonInstitutions.map((inst, idx) => (
                        <option key={idx} value={inst} />
                      ))}
                    </datalist>
                  </div>
                  {errors.institution && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 mt-1">
                      <AlertCircle size={12} />
                      {errors.institution}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Program Checkboxes */}
            <div className="space-y-4 pt-1 border-t border-gray-100">
              <div className="flex items-center gap-2 border-l-4 border-amber-500 pl-3">
                <BookOpen className="text-amber-500 shrink-0" size={18} />
                <div>
                  <h3 className="font-semibold text-gray-800 text-base flex items-center gap-1.5">
                    {curr.programsSection}
                    <span className="text-rose-500">*</span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">{curr.programsSub}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2" id="programs-checkbox-grid">
                {availablePrograms.map((prog) => {
                  const isChecked = selectedPrograms.includes(prog);
                  return (
                    <label 
                      key={prog} 
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-sm cursor-pointer transition-all select-none hover:bg-gray-50 ${
                        isChecked 
                          ? 'border-amber-500 bg-amber-50/30 text-amber-950 font-medium' 
                          : 'border-gray-200 text-gray-750 bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleProgramToggle(prog)}
                        className="mt-0.5 rounded border-gray-300 text-amber-500 focus:ring-amber-200 h-4 w-4"
                      />
                      <span>{prog}</span>
                    </label>
                  );
                })}
              </div>

              {/* Other Program text field */}
              <div className="space-y-1.5 pt-1">
                <input
                  type="text"
                  placeholder={curr.otherLabel}
                  value={customProgram}
                  onChange={(e) => setCustomProgram(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 border border-gray-200 bg-gray-50/50 rounded-xl outline-hidden focus:border-amber-500 focus:ring-2 focus:ring-amber-200 focus:bg-white transition-all"
                />
              </div>

              {errors.programs && (
                <p className="text-xs text-rose-600 flex items-center gap-1 mt-1">
                  <AlertCircle size={12} />
                  {errors.programs}
                </p>
              )}
            </div>

            {/* Section 3: Mobile & Wallet details */}
            <div className="space-y-5 pt-1 border-t border-gray-100">
              <div className="flex items-center justify-between border-l-4 border-amber-500 pl-3">
                <div className="flex items-center gap-2">
                  <Wallet className="text-amber-500 shrink-0" size={18} />
                  <h3 className="font-semibold text-gray-800 text-base">Mobile Wallet & Communication</h3>
                </div>
                <div className="bg-red-50 text-red-600 rounded-lg py-1 px-2.5 text-xs font-bold border border-red-150 flex items-center gap-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-650 animate-pulse"></div>
                  Nagad Active
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Nagad mobile banking number */}
                <div className="space-y-1.5" id="form-group-nagad">
                  <label htmlFor="nagadNumber" className="block text-xs font-semibold text-gray-750 uppercase tracking-wider">
                    <span>{curr.mobileBankingLabel} <span className="text-rose-500">*</span></span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                      <Wallet className="text-orange-500" size={16} />
                    </span>
                    <input
                      id="nagadNumber"
                      type="tel"
                      maxLength={11}
                      aria-required="true"
                      value={nagadNumber}
                      onChange={(e) => setNagadNumber(e.target.value.replace(/\D/g, ''))}
                      onBlur={() => handleFieldBlur('nagadNumber')}
                      placeholder={curr.mobileBankingPlaceholder}
                      className={`w-full text-sm pl-10 pr-3 py-2.5 border rounded-xl outline-hidden focus:ring-2 transition-all font-mono ${
                        errors.nagadNumber 
                          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-orange-250 focus:border-orange-500 focus:ring-orange-100 bg-white'
                      }`}
                    />
                  </div>
                  {errors.nagadNumber && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 mt-1">
                      <AlertCircle size={12} />
                      {errors.nagadNumber}
                    </p>
                  )}
                </div>

                {/* Mobile number */}
                <div className="space-y-1.5" id="form-group-mobile">
                  <div className="flex justify-between items-center">
                    <label htmlFor="mobileNumber" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      {curr.mobileLabel} <span className="text-rose-500">*</span>
                    </label>
                    {nagadNumber.length === 11 && (
                      <button
                        type="button"
                        onClick={syncPhoneNumbers}
                        className="text-xs text-amber-650 hover:text-amber-800 hover:underline transition-all font-medium py-0.5 cursor-pointer flex items-center gap-0.5"
                      >
                        ⚡ {curr.sameAsNagad}
                      </button>
                    )}
                  </div>
                  
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                      <Smartphone size={16} />
                    </span>
                    <input
                      id="mobileNumber"
                      type="tel"
                      maxLength={11}
                      aria-required="true"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                      onBlur={() => handleFieldBlur('mobileNumber')}
                      placeholder={curr.mobilePlaceholder}
                      className={`w-full text-sm pl-10 pr-3 py-2.5 border rounded-xl outline-hidden focus:ring-2 transition-all font-mono ${
                        errors.mobileNumber 
                          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-gray-250 focus:border-amber-500 focus:ring-amber-200 bg-white'
                      }`}
                    />
                  </div>
                  {errors.mobileNumber && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 mt-1">
                      <AlertCircle size={12} />
                      {errors.mobileNumber}
                    </p>
                  )}
                </div>
              </div>
            </div>



            {/* Error notifications & Submit button */}
            <div className="pt-2 space-y-4">
              {duplicateError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-sm flex gap-2.5 animate-bounce">
                  <AlertCircle className="shrink-0 text-rose-500" size={18} />
                  <span className="font-bold">{duplicateError}</span>
                </div>
              )}

              {!isFormValid && (touched.email || touched.tPin || touched.fullName || touched.institution || touched.nagadNumber || touched.mobileNumber) && (
                <div className="bg-rose-50 border border-rose-100/80 text-rose-800 p-3 rounded-xl text-xs flex gap-2.5">
                  <AlertCircle className="shrink-0 text-rose-500" size={16} />
                  <span>{curr.validationErrors}</span>
                </div>
              )}

              <button
                type="submit"
                id="submit-payment-request-btn"
                disabled={!isFormValid}
                className={`w-full py-3 px-6 rounded-xl font-bold tracking-wide shadow-md transition-all duration-200 border cursor-pointer ${
                  isFormValid 
                    ? 'bg-amber-500 border-amber-600 text-white hover:bg-amber-600 hover:shadow-lg active:scale-[0.99] font-sans' 
                    : 'bg-gray-150 border-gray-250 text-gray-400 cursor-not-allowed'
                }`}
              >
                {curr.submitBtn}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
