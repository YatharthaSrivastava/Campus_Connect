'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { userAPI } from '@/lib/apiClient';
import { COLLEGES } from '@/lib/colleges';
import { AlertCircle, UserCheck, X } from 'lucide-react';

const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other',
];

export default function ProfileSetupPromptModal() {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const [open, setOpen] = useState(false);

  const [collegeName, setCollegeName] = useState('');
  const [customCollege, setCustomCollege] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [section, setSection] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setOpen(false);
      return;
    }

    const dismissedKey = `cc_profile_prompt_dismissed_${user.id}`;
    const alreadyDismissed = sessionStorage.getItem(dismissedKey) === 'true';
    const isMissingCollege = !user.collegeName?.trim();
    const isMissingDetails =
      isMissingCollege ||
      !user.isProfileComplete ||
      !user.collegeId?.trim() ||
      !user.department?.trim() ||
      !user.academicYear;

    if (isMissingDetails && (isMissingCollege || !alreadyDismissed)) {
      if (user.collegeName?.trim()) {
        const listed = COLLEGES.some((c) => c.name === user.collegeName);
        if (listed) {
          setCollegeName(user.collegeName);
          setCustomCollege('');
        } else {
          setCollegeName('other');
          setCustomCollege(user.collegeName);
        }
      } else {
        setCollegeName('');
        setCustomCollege('');
      }
      setCollegeId(user.collegeId || '');
      setDepartment(user.department || '');
      setAcademicYear(user.academicYear ? String(user.academicYear) : '');
      setSection(user.section || '');
      setBio(user.bio || '');
      setOpen(true);
    } else {
      setOpen(false);
    }
  }, [user, isAuthenticated]);

  const handleDismiss = () => {
    if (!user?.collegeName?.trim()) return;
    if (user?.id) {
      sessionStorage.setItem(`cc_profile_prompt_dismissed_${user.id}`, 'true');
    }
    setOpen(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const finalCollege = collegeName === 'other' ? customCollege.trim() : collegeName.trim();
    if (!finalCollege) {
      setError('Please select or enter your college / university name.');
      return;
    }

    if (!collegeId.trim() || !department || !academicYear) {
      setError('Please enter your Roll Number / College ID, Department, and Academic Year.');
      return;
    }

    const profileData = {
      collegeName: finalCollege,
      collegeId: collegeId.toUpperCase().trim(),
      department,
      academicYear: parseInt(academicYear, 10),
      section: section.trim(),
      bio: bio.trim(),
      isProfileComplete: true,
    };

    try {
      setSaving(true);
      await userAPI.updateProfile(profileData);
      await refreshUser();
      setOpen(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Could not verify or save your details. Please try again.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'rgba(0, 18, 25, 0.72)', backdropFilter: 'blur(6px)' }}
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-[#0A9396]/25 max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-br from-[#001219] via-[#005F73] to-[#0A9396] px-4 sm:px-6 py-4 sm:py-5 pr-12 text-white relative">
          {user?.collegeName?.trim() && (
            <button
              type="button"
              onClick={handleDismiss}
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer"
              aria-label="Remind me later"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 sm:w-6 sm:h-6 text-[#E9D8A6]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight leading-snug">Complete Your Student Details</h2>
              <p className="text-[11px] sm:text-xs text-[#94D2BD]">
                We don&apos;t auto-fill your academic info — please enter your real details below.
              </p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-[#BB3E03] font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3 bg-[#E9D8A6]/25 border border-[#0A9396]/30 rounded-2xl space-y-2">
            <label className="block text-xs font-black text-[#005F73] uppercase tracking-wider">
              College / University <span className="text-[#BB3E03]">*</span>
            </label>
            <select
              required
              value={collegeName}
              onChange={(e) => { setCollegeName(e.target.value); setError(''); }}
              className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-[#001219] outline-none focus:border-[#0A9396]"
            >
              <option value="">-- Select your college / university --</option>
              {COLLEGES.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.city})
                </option>
              ))}
              <option value="other">Other / Not Listed (Type Custom)</option>
            </select>

            {collegeName === 'other' && (
              <div className="space-y-1">
                <input
                  type="text"
                  required
                  placeholder="Enter official College / University name & city..."
                  value={customCollege}
                  onChange={(e) => { setCustomCollege(e.target.value); setError(''); }}
                  className="w-full px-3 py-2 bg-white border border-[#0A9396] rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#0A9396]/30"
                />
                <p className="text-[11px] text-[#005F73] font-medium">
                  Unlisted colleges are verified automatically by Gemini AI.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#001219] mb-1">
                College ID / Roll No. <span className="text-[#BB3E03]">*</span>
              </label>
              <input
                type="text"
                required
                value={collegeId}
                onChange={(e) => { setCollegeId(e.target.value); setError(''); }}
                placeholder="Enter your roll number"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 bg-gray-50/70"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001219] mb-1">
                Department <span className="text-[#BB3E03]">*</span>
              </label>
              <select
                required
                value={department}
                onChange={(e) => { setDepartment(e.target.value); setError(''); }}
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 bg-gray-50/70"
              >
                <option value="">Select department</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001219] mb-1">
                Academic Year <span className="text-[#BB3E03]">*</span>
              </label>
              <select
                required
                value={academicYear}
                onChange={(e) => { setAcademicYear(e.target.value); setError(''); }}
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 bg-gray-50/70"
              >
                <option value="">Select year</option>
                {[1, 2, 3, 4].map((y) => (
                  <option key={y} value={y}>Year {y}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001219] mb-1">
                Section (optional)
              </label>
              <input
                type="text"
                maxLength={5}
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. A, B, C"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 bg-gray-50/70"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#001219] mb-1">
              Short Bio (optional)
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A quick intro for classmates and buyers/sellers..."
              className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 bg-gray-50/70 resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold text-sm rounded-xl transition shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? collegeName === 'other'
                  ? 'Verifying & saving...'
                  : 'Saving...'
                : 'Save My Details'}
            </button>
            <Link
              href="/setup-profile"
              onClick={() => { if (user?.collegeName?.trim()) handleDismiss(); else setOpen(false); }}
              className="py-3 px-4 border border-[#005F73]/30 text-[#005F73] hover:bg-[#E9D8A6]/30 font-bold text-xs rounded-xl transition text-center flex items-center justify-center"
            >
              Full Setup (with Skills)
            </Link>
          </div>
          {user?.collegeName?.trim() && (
            <button
              type="button"
              onClick={handleDismiss}
              className="w-full text-center text-xs text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              Skip for now
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
