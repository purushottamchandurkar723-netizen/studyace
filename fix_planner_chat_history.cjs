const fs = require('fs');
let content = fs.readFileSync('src/components/PlannerChat.tsx', 'utf8');

const targetState = `  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', text: 'Hi! I can help you reschedule or adjust your study plan. Just tell me what you need—like "I\\'m busy today, move maths to tomorrow" or "Reschedule my uncompleted tasks."' }
  ]);`;

const replState = `  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('vidypath_planner_chat');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { role: 'ai', text: 'Hi! I can help you reschedule or adjust your study plan. Just tell me what you need—like "I\\'m busy today, move maths to tomorrow" or "Reschedule my uncompleted tasks."' }
    ];
  });

  useEffect(() => {
    localStorage.setItem('vidypath_planner_chat', JSON.stringify(messages));
  }, [messages]);`;

content = content.replace(targetState, replState);
fs.writeFileSync('src/components/PlannerChat.tsx', content);
