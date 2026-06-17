export interface Submission {
  sl: number;
  id: string;
  timestamp: string;
  email: string;
  tPin: string;
  fullName: string;
  institution: string;
  programs: string[];
  nagadNumber: string;
  mobileNumber: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  activeWindow?: 'Window A' | 'Window B';
}
