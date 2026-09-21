const fs = require('fs');
let content = fs.readFileSync('src/components/StudyPlanner.tsx', 'utf8');

// Add imports
if (!content.includes("PlannerChat")) {
  content = content.replace(
    "import { getSyllabusAggregateStats } from '../utils/masteryHelper';",
    "import { getSyllabusAggregateStats } from '../utils/masteryHelper';\nimport PlannerChat from './PlannerChat';\nimport { SUBJECTS, CLASS_SUBJECTS } from '../constants';"
  );
}

// Add PlannerChat before final closing tag of main component
const targetEnd = `    </motion.div>
  );
}`;

const replEnd = `      {/* Planner Chat Bot */}
      {hasGenerated && (
        <PlannerChat 
          currentPlan={weeklyPlan}
          onPlanUpdate={(newPlan) => {
            setWeeklyPlan(newPlan);
            localStorage.setItem('vidyaguru_weekly_plan', JSON.stringify(newPlan));
            showToast('Plan successfully adjusted by Assistant!');
          }}
          subjectsList={Object.values(CLASS_SUBJECTS[selectedClass] || SUBJECTS).map((s: any) => s.label)}
        />
      )}
    </motion.div>
  );
}`;

content = content.replace(targetEnd, replEnd);

fs.writeFileSync('src/components/StudyPlanner.tsx', content);
