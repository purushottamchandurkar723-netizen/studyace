const fs = require('fs');
let content = fs.readFileSync('src/components/FastTrackPlanner.tsx', 'utf8');

const targetLecturePush = `          if (!mastery.state.lecture_completed) {
            queue.push({
              id: \`lecture-\${subKey}-\${chName}\`,
              subject: sub.label,
              subjectKey: subKey,
              chapter: chName,
              topic: 'Watch topic-wise interactive lecture videos',
              type: isFallingBehind ? 'backlog' : 'progress',
              durationMins: 20,
              priorityLabel: isFallingBehind ? 'Urgent (Overdue)' : 'Normal',
              actionLabel: isFallingBehind ? 'Clear Pending Backlog Lecture' : 'Complete video lecture'
            });
          }
          if (mastery.state.qbank_accuracy < 50 && mastery.state.lecture_completed) {`;

const replLecturePush = `          if (!mastery.state.notes_completed) {
            queue.push({
              id: \`notes-\${subKey}-\${chName}\`,
              subject: sub.label,
              subjectKey: subKey,
              chapter: chName,
              topic: 'Read Chapter Study Notes',
              type: isFallingBehind ? 'backlog' : 'progress',
              durationMins: 20,
              priorityLabel: isFallingBehind ? 'Urgent (Overdue)' : 'Normal',
              actionLabel: isFallingBehind ? 'Clear Pending Notes' : 'Complete chapter notes'
            });
          }
          if (mastery.state.qbank_accuracy < 50) {`;

content = content.replace(targetLecturePush, replLecturePush);

const liveClassRegex = /\/\/ --- PRIORITY 0: LIVE ONLINE CLASSES ---[\s\S]*?\/\/ --- PRIORITY 1: DUE SPACED REVISIONS ---/;
const liveClassRepl = `// --- PRIORITY 1: DUE SPACED REVISIONS ---`;
content = content.replace(liveClassRegex, liveClassRepl);

const targetListItem = `{/* Item 1: Lecture completed */}
                    <div 
                      onClick={() => handleToggleCheckState(item.subKey, item.chapter, 'lecture_completed')}
                      className="flex items-center justify-between p-3 border border-border rounded-xl bg-surface hover:bg-surface2 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn("w-5 h-5 rounded-md border flex items-center justify-center transition-all", mastery.state.lecture_completed ? "bg-emerald-500 border-emerald-500 text-white" : "border-border text-transparent group-hover:border-indigo-500")}>
                          {mastery.state.lecture_completed ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <div className="w-2 h-2 rounded-full bg-indigo-500 opacity-0 group-hover:opacity-100" />
                          )}
                        </div>
                        <span className={cn(mastery.state.lecture_completed && "line-through text-ink3 font-medium")}>
                          Step 1: Board Lecture Video watched
                        </span>
                      </div>
                      {!mastery.state.lecture_completed && (
                        <div className="hidden group-hover:flex items-center gap-1 text-[10px] uppercase font-black tracking-widest text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                          Click to Complete
                        </div>
                      )}
                    </div>`;

const replListItem = `{/* Item 1: Notes completed */}
                    <div 
                      onClick={() => handleToggleCheckState(item.subKey, item.chapter, 'notes_completed')}
                      className="flex items-center justify-between p-3 border border-border rounded-xl bg-surface hover:bg-surface2 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn("w-5 h-5 rounded-md border flex items-center justify-center transition-all", mastery.state.notes_completed ? "bg-emerald-500 border-emerald-500 text-white" : "border-border text-transparent group-hover:border-indigo-500")}>
                          {mastery.state.notes_completed ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <div className="w-2 h-2 rounded-full bg-indigo-500 opacity-0 group-hover:opacity-100" />
                          )}
                        </div>
                        <span className={cn(mastery.state.notes_completed && "line-through text-ink3 font-medium")}>
                          Step 1: Chapter Notes completed
                        </span>
                      </div>
                      {!mastery.state.notes_completed && (
                        <div className="hidden group-hover:flex items-center gap-1 text-[10px] uppercase font-black tracking-widest text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                          Click to Complete
                        </div>
                      )}
                    </div>`;

content = content.replace(targetListItem, replListItem);

const toggleTarget = `  const handleToggleCheckState = (subjectKey: string, chapterName: string, criterion: 'lecture_completed' | 'notes_completed' | 'tricks_completed') => {`;
const toggleRepl = `  const handleToggleCheckState = (subjectKey: string, chapterName: string, criterion: 'notes_completed' | 'tricks_completed') => {`;
content = content.replace(toggleTarget, toggleRepl);

fs.writeFileSync('src/components/FastTrackPlanner.tsx', content);
