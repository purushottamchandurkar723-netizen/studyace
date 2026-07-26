const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

const newTabs = `            <button
              onClick={() => setActiveTab('live-classes')}
              className={\`pb-3 px-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 \${
                activeTab === 'live-classes'
                  ? 'border-orange text-orange font-bold'
                  : 'border-transparent text-ink3 hover:text-ink'
              }\`}
            >
              <Calendar className="w-4 h-4" />
              Live Classes Plan
            </button>
            <button
              onClick={() => setActiveTab('exam-builder')}
`;

content = content.replace(/<button\s+onClick=\{\(\) => setActiveTab\('exam-builder'\)\}/, newTabs);

const newTabs2 = `            <button
              onClick={() => { setActiveTab('student-needs'); fetchUsers(); }}
              className={\`pb-3 px-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 \${
                activeTab === 'student-needs'
                  ? 'border-orange text-orange font-bold'
                  : 'border-transparent text-ink3 hover:text-ink'
              }\`}
            >
              <TrendingUp className="w-4 h-4" />
              Student Needs
            </button>
            <button
              onClick={() => { setActiveTab('cohort'); fetchUsers(); }}`;

content = content.replace(/<button\s+onClick=\{\(\) => \{ setActiveTab\('cohort'\); fetchUsers\(\); \}\}/, newTabs2);

fs.writeFileSync('src/components/AdminDashboard.tsx', content);
