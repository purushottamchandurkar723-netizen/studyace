const fs = require('fs');
let content = fs.readFileSync('src/components/FastTrackPlanner.tsx', 'utf8');

const target = `    // --- PRIORITY 1: DUE SPACED REVISIONS ---`;
const replacement = `    const targetDateStr = loadItem('vidypath_syllabus_target_v1', '2026-11-30');
    const targetDate = new Date(targetDateStr);
    targetDate.setHours(0,0,0,0);
    const today = new Date();
    today.setHours(0,0,0,0);
    const daysLeft = Math.max(1, Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 3600 * 24)));
    
    let pendingChapters = 0;
    subjectsToUse.forEach(([k, s]) => {
      s.chapters.forEach(c => {
        if (!completedChapters[c.name]) pendingChapters++;
      });
    });
    
    const requiredMins = pendingChapters * 120;
    const availableMins = time * daysLeft;
    const reqChaptersPerDay = pendingChapters / daysLeft;
    const isFallingBehind = requiredMins > availableMins;
    
    let pacingInfo = \`Pacing: \${pendingChapters} chapters left for \${daysLeft} days (~\${reqChaptersPerDay.toFixed(1)} ch/day).\`;
    if (isFallingBehind) {
      pacingInfo += " You are falling behind target pace! Prioritizing new chapters.";
    }

    // --- PRIORITY 1: DUE SPACED REVISIONS ---`;

if (!content.includes('const isFallingBehind')) {
    content = content.replace(target, replacement);
    fs.writeFileSync('src/components/FastTrackPlanner.tsx', content);
}
