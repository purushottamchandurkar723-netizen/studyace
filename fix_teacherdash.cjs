const fs = require('fs');
let content = fs.readFileSync('src/components/TeacherDashboard.tsx', 'utf8');

const target = `<button
                         onClick={() => setActiveStudioClass(cls)}
                         className={\`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors \${cls.isStreaming ? 'bg-slate-200 text-slate-600 hover:bg-slate-300' : 'bg-red-50 text-red-600 hover:bg-red-100'}\`}
                       >
                         {cls.isStreaming ? 'Enter Studio' : 'Go Live'}
                       </button>`;

const replacement = `<button
                         onClick={async () => {
                           const initialSlides = [
                             { id: '1', type: 'image', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=80&w=1600' },
                             { id: '2', type: 'image', url: 'https://images.unsplash.com/photo-1587620962725-abab7fe55159?auto=format&fit=crop&q=80&w=1600' },
                             { id: '3', type: 'image', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=1600' }
                           ];
                           await updateDoc(doc(db, 'liveClasses', cls.id), {
                             presentation: { slides: initialSlides, currentSlideIndex: 0 },
                             displayMode: 'presentation'
                           });
                         }}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-purple-50 text-purple-600 hover:bg-purple-100"
                         title="Upload PPT"
                       >
                         Upload PPT
                       </button>
                       <button
                         onClick={async () => {
                           await updateDoc(doc(db, 'liveClasses', cls.id), {
                             presentation: { slides: [{ id: Date.now().toString(), type: 'empty' }], currentSlideIndex: 0 },
                             isWhiteboardActive: true,
                             displayMode: 'presentation'
                           });
                         }}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-blue-50 text-blue-600 hover:bg-blue-100"
                         title="Empty Slide"
                       >
                         Empty Slide
                       </button>
                       <button
                         onClick={() => setActiveStudioClass(cls)}
                         className={\`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors \${cls.isStreaming ? 'bg-slate-200 text-slate-600 hover:bg-slate-300' : 'bg-red-50 text-red-600 hover:bg-red-100'}\`}
                       >
                         {cls.isStreaming ? 'Enter Studio' : 'Go Live'}
                       </button>`;

content = content.replace(target, replacement);

const importTarget = `import { Trash, Video, LogOut, CheckCircle2 } from 'lucide-react';`;
const importReplacement = `import { Trash, Video, LogOut, CheckCircle2 } from 'lucide-react';
import { doc, updateDoc } from '../lib/firebase';`;

if (!content.includes('import { doc, updateDoc }')) {
  content = content.replace(importTarget, importReplacement);
}

fs.writeFileSync('src/components/TeacherDashboard.tsx', content);
