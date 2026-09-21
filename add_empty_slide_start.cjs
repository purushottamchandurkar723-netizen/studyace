const fs = require('fs');
let content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

const target = `<button onClick={handleUploadPPT} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center gap-2 transition-colors pointer-events-auto">
                       <Upload className="w-5 h-5" /> Upload PPT
                     </button>`;

const replacement = `<div className="flex items-center gap-4 pointer-events-auto">
                       <button onClick={handleUploadPPT} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center gap-2 transition-colors">
                         <Upload className="w-5 h-5" /> Upload PPT
                       </button>
                       <button onClick={async () => {
                          await updateDoc(doc(db, 'liveClasses', cls.id), {
                            presentation: {
                              slides: [{ id: Date.now().toString(), type: 'empty' }],
                              currentSlideIndex: 0
                            },
                            isWhiteboardActive: true
                          });
                       }} className="px-6 py-3 bg-white text-indigo-600 border-2 border-indigo-100 hover:border-indigo-200 font-bold rounded-xl flex items-center gap-2 transition-colors">
                         <Plus className="w-5 h-5" /> Empty Slide
                       </button>
                     </div>`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/LiveStudioModal.tsx', content);
