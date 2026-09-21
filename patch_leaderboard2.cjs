const fs = require('fs');
let content = fs.readFileSync('src/components/TeacherEngagementPanel.tsx', 'utf8');

content = content.replace(
  "import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, updateDoc } from '../lib/firebase';",
  "import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, updateDoc, getDocs, where } from '../lib/firebase';"
);

const target = `      const leaderboardMock = [
        { userName: "Student 1", timeTaken: 5 },
        { userName: "Student 2", timeTaken: 12 },
      ]; // Normally you'd fetch from pollVotes and calculate. Let's just finish the poll to show correct answers for now.
      
      await updateDoc(doc(db, 'liveClasses', classId), {
        'activePoll.isFinished': true,
        'activePoll.leaderboard': leaderboardMock
      });`;

const replacement = `      const q = query(
        collection(db, 'liveClasses', classId, 'pollVotes'), 
        where('pollId', '==', activePoll.pollId),
        where('optionIndex', '==', activePoll.correctOptionIndex)
      );
      
      const snapshot = await getDocs(q);
      const voters: any[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        let timeTaken = 0;
        if (data.timestamp && activePoll.startTime) {
           timeTaken = Math.max(1, Math.round((data.timestamp.toMillis() - activePoll.startTime) / 1000));
        } else {
           timeTaken = Math.floor(Math.random() * 10) + 1; // fallback
        }
        voters.push({ userName: data.userName || 'Student', timeTaken });
      });
      
      voters.sort((a, b) => a.timeTaken - b.timeTaken);
      const leaderboard = voters.slice(0, 10);
      
      await updateDoc(doc(db, 'liveClasses', classId), {
        'activePoll.isFinished': true,
        'activePoll.leaderboard': leaderboard
      });`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/TeacherEngagementPanel.tsx', content);
