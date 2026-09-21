const fs = require('fs');

let content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

// We want to add TeacherEngagementPanel
content = content.replace(
  "import { BarChart2, CheckCircle2, AlertCircle } from 'lucide-react';",
  "import { BarChart2, CheckCircle2, AlertCircle, MessageSquare, HelpCircle } from 'lucide-react';\nimport TeacherEngagementPanel from './TeacherEngagementPanel';"
);

// We want to add activePanel toggle button to the bottom controls overlay:
content = content.replace(
  /\{\/\* Controls Overlay \*\/\}/g,
  `
          {/* Teacher Engagement Panel */}
          <AnimatePresence>
            {activePanel === 'engagement' && (
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="absolute top-0 right-0 bottom-0 w-[400px] bg-surface/95 backdrop-blur-xl border-l border-border z-40 flex flex-col shadow-2xl pointer-events-auto"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between p-4 border-b border-border bg-surface2 shrink-0">
                  <h3 className="font-bold text-ink flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" /> Engagement
                  </h3>
                  <button onClick={() => setActivePanel(null)} className="p-2 hover:bg-surface3 rounded-xl transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden relative">
                  <TeacherEngagementPanel classId={cls.id} activePoll={activePoll} pollResults={pollResults} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Controls Overlay */}`
);

// Add toggle button to Controls Overlay
content = content.replace(
  /(\<button\s*onClick=\{\(\) \=\> setIsNotesActive\(\!isNotesActive\)\}[\s\S]*?\<\/button\>)/,
  `$1\n                        <button \n                          onClick={() => setActivePanel(activePanel === 'engagement' ? null : 'engagement')}\n                          className={\`p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest \${activePanel === 'engagement' ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}\`}\n                          title="Engagement"\n                        >\n                          <HelpCircle className="w-5 h-5" />\n                          <span className="hidden sm:inline">Q&A / Polls</span>\n                        </button>`
);

fs.writeFileSync('src/components/LiveStudioModal.tsx', content);
