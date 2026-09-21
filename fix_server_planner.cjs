const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const targetPrompt = `Teacher Scheduled Live Classes (MUST BE INCLUDED IN THE PLAN at their specified times):
\${JSON.stringify(liveClasses || [], null, 2)}

Create a personalized weekly timetable. For each day (0 to 6, where 0 is today), provide an array of tasks.
Task Types allowed: 
- "live" (Live interactive class - prioritize the ones provided by the teacher)
- "backlog" (Backlog Express - clearing old pending chapters)
- "recorded" (Khazana / Recorded One-Shot Video)
- "practice" (DPP - Daily Practice Problem)
- "revision" (Spaced Repetition / Weak Area Review)
- "paper" (Mock Test / PYQ)

Priority allowed: "high", "medium", "low".

Return a strict JSON object matching this schema:
{
  "weeklyPlan": [
    {
      "dayIndex": 0,
      "dayName": "Today",
      "tasks": [
        {
          "id": "task_1",
          "type": "live",
          "subject": "Mathematics",
          "topic": "Quadratic Equations",
          "time": "04:00 PM",
          "duration": "90 mins",
          "priority": "high",
          "performanceContext": "Live class scheduled"
        }`;

const replPrompt = `Create a personalized weekly timetable. For each day (0 to 6, where 0 is today), provide an array of tasks.
Since we are using a self-paced, student-led study approach, DO NOT include any live lectures, video lectures, or recorded classes. Focus entirely on self-study activities like Notes reading, Question Bank practice, Mock Tests, and revision.

Task Types allowed: 
- "backlog" (Backlog Express - clearing old pending chapters via Notes and Practice)
- "practice" (DPP - Daily Practice Problem / Question Bank)
- "revision" (Spaced Repetition / Weak Area Review / Reading Notes)
- "paper" (Mock Test / PYQ)

Priority allowed: "high", "medium", "low".

Return a strict JSON object matching this schema:
{
  "weeklyPlan": [
    {
      "dayIndex": 0,
      "dayName": "Today",
      "tasks": [
        {
          "id": "task_1",
          "type": "practice",
          "subject": "Mathematics",
          "topic": "Quadratic Equations Practice",
          "time": "04:00 PM",
          "duration": "90 mins",
          "priority": "high",
          "performanceContext": "Needs intense practice based on recent accuracy"
        }`;

content = content.replace(targetPrompt, replPrompt);

const aiPromptTarget = `Your job is to analyze the student's recent activity, identify weak areas, incorporate backlog completion, and schedule live classes and practice modules.`;
const aiPromptRepl = `Your job is to analyze the student's recent activity, identify weak areas, incorporate backlog completion, and schedule focused self-study and practice modules.`;

content = content.replace(aiPromptTarget, aiPromptRepl);

fs.writeFileSync('server.ts', content);
