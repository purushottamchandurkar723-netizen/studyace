const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

const newContents = `      {/* ======================= TEACHER: LIVE CLASSES ======================= */}
      {activeTab === 'live-classes' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-surface border border-border p-8 rounded-[32px] shadow-sm text-center">
            <div className="w-16 h-16 bg-orange-lt rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-orange" />
            </div>
            <h2 className="text-2xl font-display font-black text-ink">Schedule Live Classes</h2>
            <p className="text-ink3 text-sm font-semibold max-w-lg mx-auto mt-2">
              Upload the weekly live class schedule. This syncs with the AI Planner so students receive tasks and reminders for these sessions automatically.
            </p>
          </div>

          <div className="bg-surface border border-border p-6 rounded-[28px] shadow-sm">
            <div className="flex items-center justify-between mb-6">
               <h3 className="text-lg font-bold text-ink">Upcoming Week Schedule</h3>
               <button onClick={() => showToast('Class scheduled!')} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center gap-2">
                 <Plus className="w-4 h-4" /> Add Class
               </button>
            </div>
            
            <div className="space-y-4">
               {[
                 { id: 1, subject: 'Mathematics', topic: 'Quadratic Equations', time: 'Mon, 04:00 PM', duration: '90m' },
                 { id: 2, subject: 'Science', topic: 'Carbon and its Compounds', time: 'Tue, 05:30 PM', duration: '120m' },
                 { id: 3, subject: 'Social Science', topic: 'Nationalism in India', time: 'Wed, 06:00 PM', duration: '60m' },
               ].map(cls => (
                 <div key={cls.id} className="flex items-center justify-between p-4 border border-border rounded-2xl hover:border-orange transition-all">
                   <div className="flex items-center gap-4">
                     <div className="w-10 h-10 bg-red-50 text-red-600 rounded-xl flex items-center justify-center">
                       <Video className="w-5 h-5" />
                     </div>
                     <div>
                       <h4 className="font-bold text-ink">{cls.topic}</h4>
                       <div className="flex gap-2 text-xs text-ink3 font-medium mt-1">
                         <span className="bg-surface2 px-2 py-0.5 rounded text-[10px] uppercase font-black">{cls.subject}</span>
                         <span>{cls.time}</span>
                         <span>({cls.duration})</span>
                       </div>
                     </div>
                   </div>
                   <button onClick={() => showToast('Removing class...')} className="text-slate-400 hover:text-red-500 transition-colors p-2">
                     <Trash className="w-4 h-4" />
                   </button>
                 </div>
               ))}
            </div>
          </div>
        </div>
      )}

      {/* ======================= TEACHER: STUDENT NEEDS ======================= */}
      {activeTab === 'student-needs' && (
        <div className="max-w-6xl mx-auto space-y-8">
           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-surface border border-border p-6 rounded-[24px] shadow-sm">
                 <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center">
                       <AlertTriangle className="w-5 h-5 text-rose-500" />
                    </div>
                    <h3 className="font-bold text-ink">Critical Weakness</h3>
                 </div>
                 <div className="space-y-4">
                    <div className="flex justify-between items-center border-b border-border pb-3">
                       <div>
                         <div className="font-bold text-ink">Maths: Ch 2</div>
                         <div className="text-[10px] text-ink3 uppercase font-black">Quadratic Eq.</div>
                       </div>
                       <span className="bg-rose-100 text-rose-700 px-2 py-1 rounded text-xs font-bold">42% Avg</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-border pb-3">
                       <div>
                         <div className="font-bold text-ink">History: Map Pointing</div>
                         <div className="text-[10px] text-ink3 uppercase font-black">Nationalism</div>
                       </div>
                       <span className="bg-rose-100 text-rose-700 px-2 py-1 rounded text-xs font-bold">38% Avg</span>
                    </div>
                 </div>
                 <button className="w-full mt-4 py-2 bg-surface2 text-ink2 text-xs font-bold rounded-xl hover:bg-slate-100 transition-colors">
                    Assign Revision Module
                 </button>
              </div>

              <div className="bg-surface border border-border p-6 rounded-[24px] shadow-sm">
                 <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                       <Clock className="w-5 h-5 text-amber-500" />
                    </div>
                    <h3 className="font-bold text-ink">High Backlog</h3>
                 </div>
                 <div className="space-y-4">
                    <div className="flex justify-between items-center border-b border-border pb-3">
                       <div>
                         <div className="font-bold text-ink">Science: Carbon</div>
                         <div className="text-[10px] text-ink3 uppercase font-black">65% Students</div>
                       </div>
                       <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded text-xs font-bold">Pending</span>
                    </div>
                 </div>
                 <button className="w-full mt-4 py-2 bg-surface2 text-ink2 text-xs font-bold rounded-xl hover:bg-slate-100 transition-colors">
                    Schedule Doubt Class
                 </button>
              </div>

              <div className="bg-surface border border-border p-6 rounded-[24px] shadow-sm">
                 <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                       <ShieldCheck className="w-5 h-5 text-emerald-500" />
                    </div>
                    <h3 className="font-bold text-ink">Strong Areas</h3>
                 </div>
                 <div className="space-y-4">
                    <div className="flex justify-between items-center border-b border-border pb-3">
                       <div>
                         <div className="font-bold text-ink">Maths: Real Numbers</div>
                         <div className="text-[10px] text-ink3 uppercase font-black">Chapter 1</div>
                       </div>
                       <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs font-bold">89% Avg</span>
                    </div>
                 </div>
                 <button className="w-full mt-4 py-2 bg-surface2 text-ink2 text-xs font-bold rounded-xl hover:bg-slate-100 transition-colors">
                    Generate Advanced QB
                 </button>
              </div>
           </div>
           
           <div className="bg-surface border border-border p-8 rounded-[32px] shadow-sm text-center">
             <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Brain className="w-8 h-8 text-indigo-500" />
             </div>
             <h2 className="text-xl font-display font-black text-ink">Boss Agent Insights</h2>
             <p className="text-ink3 text-sm max-w-xl mx-auto mt-2 leading-relaxed">
               The Boss Agent analyzed recent Mock Tests and identified that "Map Pointing" in History and "Quadratic Equations" in Maths are significantly lowering the cohort average.
               It recommends scheduling a specialized Live Class for Map Pointing this week.
             </p>
             <button onClick={() => { setActiveTab('live-classes'); }} className="mt-6 px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200">
               Schedule Recommended Class
             </button>
           </div>
        </div>
      )}

      {/* ======================= TEACHER: VIEW COHORT STUDENT PROGRESS ======================= */}`;

content = content.replace(/\{\/\* ======================= TEACHER: VIEW COHORT STUDENT PROGRESS ======================= \*\/\}/, newContents);

fs.writeFileSync('src/components/AdminDashboard.tsx', content);
