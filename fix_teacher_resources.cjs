const fs = require('fs');
let content = fs.readFileSync('src/components/TeacherDashboard.tsx', 'utf8');

const targetFunc = `  const handleToggleStreaming = async (id: string, forceState: boolean) => {`;
const resourceFunc = `  const handleAddResource = async (id: string, currentResources: any[] = []) => {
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
  };

  const handleToggleStreaming = async (id: string, forceState: boolean) => {`;

content = content.replace(targetFunc, resourceFunc);

const targetBtn = `                       <button
                         onClick={() => setActiveMonitorClass(cls)}`;

const btnReplacement = `                       <button
                         onClick={() => handleAddResource(cls.id, cls.resources)}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-green-50 text-green-600 hover:bg-green-100"
                         title="Add Resource"
                       >
                         Add Resource
                       </button>
                       <button
                         onClick={() => setActiveMonitorClass(cls)}`;

content = content.replace(targetBtn, btnReplacement);

fs.writeFileSync('src/components/TeacherDashboard.tsx', content);
