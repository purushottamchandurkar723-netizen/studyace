const fs = require('fs');

const content = fs.readFileSync('src/components/FastTrackPlanner.tsx', 'utf8');

const updated = content.replace(/className=\{cn\([\s\S]*?"text-\[8\.5px\].*?\{t\.priorityLabel\}\n\s*<\/span>/, `className={cn(
                      "p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none cursor-pointer border-l-[4px]",
                      isOverdue 
                        ? "bg-rose-50/10 border-rose-200 hover:border-rose-400"
                        : t.type === 'live'
                          ? "bg-purple-50/10 border-purple-200 hover:border-purple-400"
                          : t.type === 'backlog'
                            ? "bg-amber-50/10 border-amber-200 hover:border-amber-400"
                            : t.type === 'weak_practice'
                              ? "bg-orange-lt/10 border-orange/30 hover:border-orange/50"
                              : t.type === 'revision' 
                                ? "bg-orange-lt/10 border-orange/20 hover:border-orange/40" 
                                : t.type === 'mistake'
                                 ? "bg-red-50/10 border-red-200 hover:border-red-300"
                                 : "bg-surface border-border hover:border-slate-300 border-l-slate-400"
                    )}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className={cn(
                        "w-8.5 h-8.5 rounded-lg flex items-center justify-center text-xs shrink-0 border shadow-3xs font-mono",
                        isOverdue 
                          ? "bg-rose-100 border-rose-200 text-rose-600 animate-pulse"
                          : t.type === 'live'
                            ? "bg-purple-100 border-purple-200 text-purple-600 animate-pulse"
                            : t.type === 'backlog'
                              ? "bg-amber-100 border-amber-200 text-amber-600"
                              : t.type === 'weak_practice'
                                ? "bg-orange-lt border-orange/30 text-orange"
                                : t.type === 'revision' 
                                  ? "bg-orange-lt border-orange/10 text-orange" 
                                  : t.type === 'mistake'
                                    ? "bg-red-50 border-red-250 text-red-650"
                                   : "bg-indigo-50 border-indigo-100 text-indigo-600"
                      )}>
                        {t.type === 'live' ? "🔴" : t.type === 'backlog' ? "⏳" : t.type === 'weak_practice' ? "🏋️" : t.type === 'revision' ? "⏰" : t.type === 'mistake' ? "🧯" : t.type === 'future' ? "🚀" : "🏫"}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[8.5px] font-mono font-bold uppercase text-ink3">{t.subject}</span>
                          <span className={cn(
                            "text-[8px] px-1.5 py-0.2 rounded-sm font-black uppercase tracking-wider",
                            isOverdue 
                              ? "bg-red-500 text-white"
                              : t.type === 'live'
                                ? "bg-purple-500 text-white animate-pulse"
                                : t.type === 'backlog'
                                  ? "bg-amber-500 text-white"
                                  : t.type === 'revision' || t.type === 'weak_practice'
                                    ? "bg-orange text-white"
                                    : "bg-slate-100 text-slate-700"
                          )}>
                            {t.priorityLabel}
                          </span>`);

fs.writeFileSync('src/components/FastTrackPlanner.tsx', updated);
