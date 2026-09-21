const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

const importTarget = `import { db, collection, getDocs, doc, setDoc, deleteDoc, query, orderBy, initializeApp, getAuth, createUserWithEmailAndPassword, updateProfile, signOut } from '../lib/firebase';`;
const importReplacement = `import { db, collection, getDocs, doc, setDoc, deleteDoc, query, orderBy, initializeApp, getAuth, createUserWithEmailAndPassword, updateProfile, signOut, onSnapshot, updateDoc } from '../lib/firebase';`;

if (!content.includes('onSnapshot')) {
  content = content.replace(importTarget, importReplacement);
}

const stateTarget = `const [liveClassesList, setLiveClassesList] = useState<any[]>([]);`;
const stateReplacement = `const [liveClassesList, setLiveClassesList] = useState<any[]>([]);
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'liveClasses'), (snapshot) => {
      const classes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
      setLiveClassesList(classes);
    });
    return () => unsub();
  }, []);
  
  const handleAddResource = async (id: string, currentResources: any[] = []) => {
    const title = window.prompt("Enter resource title (e.g. PDF Notes):");
    if (!title) return;
    const url = window.prompt("Enter resource URL:");
    if (!url) return;
    try {
      const updated = [...currentResources, { id: Date.now().toString(), title, url }];
      await updateDoc(doc(db, 'liveClasses', id), { resources: updated });
      showToast('Resource added successfully!');
    } catch(e) {
      console.error(e);
      showToast('Failed to add resource.');
    }
  };`;

content = content.replace(stateTarget, stateReplacement);

const mockListTarget = `               {[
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
               ))}`;

const mockListReplacement = `               {liveClassesList.map(cls => (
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
                   <div className="flex items-center gap-2">
                       <button
                         onClick={() => handleAddResource(cls.id, cls.resources)}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-green-50 text-green-600 hover:bg-green-100"
                         title="Add Resource"
                       >
                         Add Resource
                       </button>
                       <button onClick={async () => {
                          await deleteDoc(doc(db, 'liveClasses', cls.id));
                          showToast('Class removed.');
                       }} className="text-slate-400 hover:text-red-500 transition-colors p-2">
                         <Trash className="w-4 h-4" />
                       </button>
                   </div>
                 </div>
               ))}`;

content = content.replace(mockListTarget, mockListReplacement);

fs.writeFileSync('src/components/AdminDashboard.tsx', content);
