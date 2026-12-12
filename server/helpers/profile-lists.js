import { readFileSync } from 'node:fs';

// One shared place for the fixed lists (data-model.md, "Fixed lists"), so a new university can swap them later (Risk 6).
// The profile route checks against them and the browser receives them from GET /api/profile/options,
// so Screen 2 can never offer a value the server would refuse.

export const academicYears = ['First Year', 'Second Year', 'Third Year', 'Fourth Year', 'Fifth Year+'];
export const genders = ['Female', 'Male'];
export const genderPreferences = ['Only Girls', 'Only Boys', 'Both'];
export const buddyPreferences = ['Study', 'Hangout', 'Both'];
export const asuSpots = ['IT Faculty Lab', '360 Square', 'Main Library', 'Deanship Courtyard', 'Engineering Building Cafe'];
export const mbtiTypes = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP',
];
// Suggestions only: Major stays free text (decisions.md, 2026-11-05).
export const majorSuggestions = [
  'Computer Science', 'Software Engineering', 'Cybersecurity', 'Artificial Intelligence',
  'Computer Information Systems', 'Civil Engineering', 'Electrical Engineering', 'Mechanical Engineering',
  'Architecture', 'Pharmacy', 'Nursing', 'Accounting', 'Business Administration', 'Marketing', 'Law',
  'English Language and Literature', 'Graphic Design', 'Interior Design',
];

// R15: a student may pick only their own gender's option or Both.
export const ownGenderPreference = { Female: 'Only Girls', Male: 'Only Boys' };

// prompts.md and interests.md stay the single source for both lists, as the seed already reads them.
// Read once at start-up, so a request never waits on the disk.
function readDoc(fileName) {
  return readFileSync(new URL(`../../docs/${fileName}`, import.meta.url), 'utf8');
}

function groupedList(text) {
  const groups = [];
  for (const line of text.split('\n')) {
    const heading = /^## (.+?)\s*$/.exec(line);
    if (heading) {
      groups.push({ name: heading[1], items: [] });
      continue;
    }
    const item = /^\d+\. (.+?)\s*$/.exec(line);
    if (item && groups.length) groups[groups.length - 1].items.push(item[1]);
  }
  return groups.filter((group) => group.items.length);
}

export const promptGroups = groupedList(readDoc('prompts.md'));
export const interestGroups = groupedList(readDoc('interests.md'));
export const promptQuestions = new Set(promptGroups.flatMap((group) => group.items));
export const interestTags = new Set(interestGroups.flatMap((group) => group.items));
