const fs = require('fs');
let content = fs.readFileSync('src/utils/masteryHelper.ts', 'utf8');

const targetWeights = `  // Weights mapped exactly to requested Mastery Dashboard requirements:
  // 1. Lecture = 20% (contrib = lectureWeight)
  // 2. Question Bank = 25% (contrib = qbank_accuracy * 0.25)
  // 3. Quiz = 25% (contrib = quiz_accuracy * 0.25)
  // 4. Mistake Recovery = 15% (contrib = recovery_pct * 0.15)
  // 5. Revision = 10% (contrib = Math.min(revisions_count, 4) * 2.5) -> scaled 0 to 10%
  // 6. Tricks = 5% (contrib = tricks_completed ? 5 : 0)
  
  const notes_completed = state.notes_completed ?? false;
  const lectureWeight = state.lecture_completed ? 20 : 0;
  const tricksWeight = state.tricks_completed ? 5 : 0;
  const qbWeight = state.qbank_accuracy * 0.25;
  const quizWeight = quiz_accuracy * 0.25;
  const mistakeWeight = recovery_pct * 0.15;
  const revWeight = Math.min(state.revisions_count, 4) * 2.5; // weight max 10%
  
  const masteryScore = Math.round(lectureWeight + tricksWeight + qbWeight + quizWeight + mistakeWeight + revWeight);`;

const replacementWeights = `  // Adjusted Weights for Student-Led Planner (No Lectures):
  // 1. Question Bank = 35% (contrib = qbank_accuracy * 0.35)
  // 2. Quiz = 35% (contrib = quiz_accuracy * 0.35)
  // 3. Mistake Recovery = 15% (contrib = recovery_pct * 0.15)
  // 4. Revision = 10% (contrib = Math.min(revisions_count, 4) * 2.5) -> scaled 0 to 10%
  // 5. Tricks = 5% (contrib = tricks_completed ? 5 : 0)
  
  const notes_completed = state.notes_completed ?? false;
  const tricksWeight = state.tricks_completed ? 5 : 0;
  const qbWeight = state.qbank_accuracy * 0.35;
  const quizWeight = quiz_accuracy * 0.35;
  const mistakeWeight = recovery_pct * 0.15;
  const revWeight = Math.min(state.revisions_count, 4) * 2.5; // weight max 10%
  
  const masteryScore = Math.round(tricksWeight + qbWeight + quizWeight + mistakeWeight + revWeight);`;

content = content.replace(targetWeights, replacementWeights);

const targetTasks = `  const remainingTasks: string[] = [];
  if (!state.lecture_completed) remainingTasks.push('Complete lecture video');
  if (!notes_completed) remainingTasks.push('Read chapter revision notes');
  if (!state.tricks_completed) remainingTasks.push('Complete study of tricks and memory hacks');`;

const replacementTasks = `  const remainingTasks: string[] = [];
  if (!notes_completed) remainingTasks.push('Read chapter revision notes');
  if (!state.tricks_completed) remainingTasks.push('Complete study of tricks and memory hacks');`;

content = content.replace(targetTasks, replacementTasks);

const targetProgress = `  // Progress % (Percentage of requirements met for completion - 7 items)
  // ✓ Lecture completed (1)
  // ✓ Notes read (1)
  // ✓ Tricks completed (1)
  // ✓ Question Bank accuracy >= 80% (1)
  // ✓ Quiz accuracy >= 80% (1)
  // ✓ Mistake Review completed (all chapter mistakes must be fixed) (1)
  // ✓ Revision completed (revisions_count >= 1) (1)
  let metCount = 0;
  if (state.lecture_completed) metCount++;
  if (notes_completed) metCount++;
  if (state.tricks_completed) metCount++;
  if (state.qbank_accuracy >= 80) metCount++;
  if (quiz_accuracy >= 80) metCount++;
  if (unfixedCount === 0) metCount++;
  if (state.revisions_count >= 1) metCount++;
  const progressPct = Math.round((metCount / 7) * 100);
  
  const isCompleted = metCount === 7;`;

const replacementProgress = `  // Progress % (Percentage of requirements met for completion - 6 items)
  // ✓ Notes read (1)
  // ✓ Tricks completed (1)
  // ✓ Question Bank accuracy >= 80% (1)
  // ✓ Quiz accuracy >= 80% (1)
  // ✓ Mistake Review completed (all chapter mistakes must be fixed) (1)
  // ✓ Revision completed (revisions_count >= 1) (1)
  let metCount = 0;
  if (notes_completed) metCount++;
  if (state.tricks_completed) metCount++;
  if (state.qbank_accuracy >= 80) metCount++;
  if (quiz_accuracy >= 80) metCount++;
  if (unfixedCount === 0) metCount++;
  if (state.revisions_count >= 1) metCount++;
  const progressPct = Math.round((metCount / 6) * 100);
  
  const isCompleted = metCount === 6;`;

content = content.replace(targetProgress, replacementProgress);

// In getAutomatedTodaysTasks, remove lecture logic
const queueLectureRegex = /if \(!mastery\.state\.lecture_completed\) \{[\s\S]*?\}\n\s+else if \(!\(mastery\.state\.notes_completed \?\? false\)\)/;
content = content.replace(queueLectureRegex, `if (!(mastery.state.notes_completed ?? false))`);

// Let's also check for exact string match in FastTrackPlanner
// Actually getAutomatedTodaysTasks is in masteryHelper.ts! Let's check it.
fs.writeFileSync('src/utils/masteryHelper.ts', content);
