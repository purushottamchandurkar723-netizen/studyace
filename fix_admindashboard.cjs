const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

const target = `<label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 cursor-pointer accent-indigo-500" 
                         checked={settings.notesEnabled}`;

const replacement = `<label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 cursor-pointer accent-indigo-500" 
                         checked={settings.liveClassesEnabled} 
                         onChange={(e) => updateSettings({ liveClassesEnabled: e.target.checked })} />
                  <span className="text-sm font-semibold text-ink">Live Classes module</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 cursor-pointer accent-indigo-500" 
                         checked={settings.lecturesEnabled} 
                         onChange={(e) => updateSettings({ lecturesEnabled: e.target.checked })} />
                  <span className="text-sm font-semibold text-ink">Lectures module</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 cursor-pointer accent-indigo-500" 
                         checked={settings.notesEnabled}`;

if (!content.includes('liveClassesEnabled')) {
    content = content.replace(target, replacement);
    fs.writeFileSync('src/components/AdminDashboard.tsx', content);
}
