const fs = require('fs');
let content = fs.readFileSync('src/services/geminiService.ts', 'utf8');

const targetAdjust = `export async function adjustStudyPlan(currentPlan: any, userRequest: string, subjectsList: string[]): Promise<any> {
  const targetDate = getSyllabusTargetDate();
  const prompt = \`You are a smart Personal Study Assistant. You have full access to modify the student's study plan.
Current Plan: \${JSON.stringify(currentPlan)}
Available Subjects: \${subjectsList.join(', ')}
Syllabus Completion Target Date: \${targetDate}
User's Request: "\${userRequest}"

Goal: 
1. Modify the current study plan according to the user's demand.
2. If the user wants to reschedule (e.g., "I'm busy today", "Move Maths to tomorrow"), intelligently shift tasks between 'today_plan' and 'roadmap' without increasing the long-term workload too much. Ensure all chapters are planned to be completed on or before the Syllabus Completion Target Date.
3. If they want to add/remove focus, update the subjects in the plan using the available subjects.
4. Ensure the modified plan still follows the student's proficiency level constraints.
5. Return the FULL updated plan in the same JSON structure.

Return STRICT JSON:
{
  "roadmap": [...],
  "today_plan": {...}
}\`;`;

const replAdjust = `export async function adjustStudyPlan(currentPlan: any, userRequest: string, subjectsList: string[]): Promise<any> {
  const targetDate = getSyllabusTargetDate();
  const prompt = \`You are a smart Personal Study Assistant. You have full access to modify the student's study plan.
Current Plan (Array of DailyPlan objects): \${JSON.stringify(currentPlan)}
Available Subjects: \${subjectsList.join(', ')}
Syllabus Completion Target Date: \${targetDate}
User's Request: "\${userRequest}"

Goal: 
1. Modify the current study plan according to the user's demand.
2. If the user wants to reschedule (e.g., "I'm busy today", "Move Maths to tomorrow"), intelligently shift tasks between days in the array.
3. If they want to add/remove focus, update the subjects in the plan using the available subjects.
4. Return the FULL updated plan in the EXACT SAME JSON structure, which is an array of DailyPlan objects.

Return STRICT JSON ARRAY exactly matching the input structure:
[
  {
    "dayIndex": 0,
    "dayName": "Today",
    "tasks": [ ... ]
  },
  ...
]\`;`;

content = content.replace(targetAdjust, replAdjust);

fs.writeFileSync('src/services/geminiService.ts', content);
