const fs = require('fs');
let content = fs.readFileSync('src/components/StudyPlanner.tsx', 'utf8');

const targetIcons = `  const getTaskIcon = (type: TaskType) => {
    switch(type) {
      case 'live': return <span className="relative flex h-3 w-3"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span><span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span></span>;
      case 'backlog': return <Clock className="w-4 h-4 text-amber-500" />;
      case 'recorded': return <Video className="w-4 h-4 text-blue-500" />;
      case 'practice': return <Target className="w-4 h-4 text-emerald-500" />;
      case 'revision': return <RefreshCw className="w-4 h-4 text-orange" />;
      case 'paper': return <FileText className="w-4 h-4 text-indigo-500" />;
      default: return <BookOpen className="w-4 h-4 text-slate-500" />;
    }
  };`;

const replIcons = `  const getTaskIcon = (type: TaskType) => {
    switch(type) {
      case 'backlog': return <Clock className="w-4 h-4 text-amber-500" />;
      case 'practice': return <Target className="w-4 h-4 text-emerald-500" />;
      case 'revision': return <RefreshCw className="w-4 h-4 text-orange" />;
      case 'paper': return <FileText className="w-4 h-4 text-indigo-500" />;
      default: return <BookOpen className="w-4 h-4 text-slate-500" />;
    }
  };`;
content = content.replace(targetIcons, replIcons);

fs.writeFileSync('src/components/StudyPlanner.tsx', content);
