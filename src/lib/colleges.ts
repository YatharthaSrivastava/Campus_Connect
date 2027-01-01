import collegesData from './colleges.json';

export interface CollegeInfo {
  id: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  type: string;
}

export const COLLEGES: CollegeInfo[] = collegesData as CollegeInfo[];

export const getCollegeShortName = (fullName?: string): string => {
  if (!fullName || !fullName.trim()) return '';
  const found = COLLEGES.find((c) => c.name === fullName || fullName.includes(c.shortName));
  if (found) return found.shortName;
  // If custom college name, abbreviate or slice
  if (fullName.length > 22) {
    return fullName.slice(0, 20) + '...';
  }
  return fullName;
};
