const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

// We will use regex to remove the useEffect block and other functions
content = content.replace(/useEffect\(\(\) => \{\s+const saved = loadItem\('vidyaguru_live_classes', \[\]\);[\s\S]*?\}, \[\]\);/, '');

const handleAddLiveClassRegex = /const handleAddLiveClass = \(\) => \{[\s\S]*?saveItem\('vidyaguru_live_classes', updated\);[\s\S]*?showToast\('Live class added to schedule!'\);\n  \};/;
const handleAddLiveClassReplacement = `const handleAddLiveClass = async () => {
    if (!newClassTopic || !newClassTime) return;
    try {
      const docRef = doc(collection(db, 'liveClasses'));
      await setDoc(docRef, {
        subject: newClassSubject,
        topic: newClassTopic,
        time: newClassTime,
        duration: '60m',
        teacherId: 'admin',
        isStreaming: false
      });
      setNewClassTopic('');
      setNewClassTime('');
      showToast('Live class scheduled!');
    } catch (e) {
      console.error(e);
      showToast('Failed to schedule class.');
    }
  };`;
content = content.replace(handleAddLiveClassRegex, handleAddLiveClassReplacement);

const handleRemoveLiveClassRegex = /const handleRemoveLiveClass = \(id: number\) => \{[\s\S]*?saveItem\('vidyaguru_live_classes', updated\);[\s\S]*?showToast\('Live class removed\.'\);\n  \};/;
// The updated list uses string ids because it's from firestore
const handleRemoveLiveClassReplacement = `const handleRemoveLiveClass = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'liveClasses', id));
      showToast('Live class removed.');
    } catch(e) {
      console.error(e);
    }
  };`;
content = content.replace(handleRemoveLiveClassRegex, handleRemoveLiveClassReplacement);

// Fix the map to use the new handler
content = content.replace(/onClick=\{\(\) => handleRemoveLiveClass\(cls\.id\)\}/, 'onClick={() => handleRemoveLiveClass(cls.id)}');

fs.writeFileSync('src/components/AdminDashboard.tsx', content);
