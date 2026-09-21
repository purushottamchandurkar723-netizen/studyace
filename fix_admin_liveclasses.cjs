const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

const targetEffect = `  useEffect(() => {
    const saved = loadItem('vidyaguru_live_classes', []);
    if (saved && saved.length > 0) {
      setLiveClassesList(saved);
    } else {
       const initial = [
         { id: 1, subject: 'Mathematics', topic: 'Quadratic Equations', time: 'Mon, 04:00 PM', duration: '90m' },
         { id: 2, subject: 'Science', topic: 'Carbon and its Compounds', time: 'Tue, 05:30 PM', duration: '120m' },
         { id: 3, subject: 'Social Science', topic: 'Nationalism in India', time: 'Wed, 06:00 PM', duration: '60m' },
       ];
       setLiveClassesList(initial);
       saveItem('vidyaguru_live_classes', initial);
    }
  }, []);`;

content = content.replace(targetEffect, '');

const handleAddTarget = `  const handleAddLiveClass = () => {
    if (!newClassTopic || !newClassTime) return;
    const newCls = {
      id: Date.now(),
      subject: newClassSubject,
      topic: newClassTopic,
      time: newClassTime,
      duration: '60m'
    };
    const updated = [...liveClassesList, newCls];
    setLiveClassesList(updated);
    saveItem('vidyaguru_live_classes', updated);
    setNewClassTopic('');
    setNewClassTime('');
    showToast('Live class added to schedule!');
  };

  const handleRemoveLiveClass = (id: number) => {
    const updated = liveClassesList.filter(c => c.id !== id);
    setLiveClassesList(updated);
    saveItem('vidyaguru_live_classes', updated);
    showToast('Live class removed.');
  };`;

const handleAddReplacement = `  const handleAddLiveClass = async () => {
    if (!newClassTopic || !newClassTime) return;
    try {
      const docRef = doc(collection(db, 'liveClasses'));
      await setDoc(docRef, {
        subject: newClassSubject,
        topic: newClassTopic,
        time: newClassTime,
        duration: '60m',
        teacherId: user?.uid || 'admin',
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

content = content.replace(handleAddTarget, handleAddReplacement);

fs.writeFileSync('src/components/AdminDashboard.tsx', content);
