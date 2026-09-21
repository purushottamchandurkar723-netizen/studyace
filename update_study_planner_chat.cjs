const fs = require('fs');
let content = fs.readFileSync('src/components/StudyPlanner.tsx', 'utf8');

const targetEnd = `        </div>
      </div>
    </div>
  );
}`;

const replEnd = `        </div>
      </div>
      {/* Planner Chat Bot */}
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
    </div>
  );
}`;

if (!content.includes('<PlannerChat')) {
    content = content.replace(targetEnd, replEnd);
    fs.writeFileSync('src/components/StudyPlanner.tsx', content);
}
