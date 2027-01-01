export interface User {
  id: string;
  _id?: string;
  uniqueId?: string;
  email: string;
  role?: 'student' | 'admin';
  fullName: string;
  collegeName?: string;
  collegeId?: string;
  department?: string;
  academicYear?: number;
  section?: string;
  bio?: string;
  avatarUrl?: string;
  isVerified: boolean;
  isProfileComplete: boolean;
  skillsOffered: string[];
  skillsNeeded: string[];
  averageRating: number;
  totalRatings: number;
}
