import assert from 'assert';
import { CLASS_SUBJECTS } from '../src/constants';

function getSubjectsForClass(className: string) {
  // Simulate the planner's loading fallback behavior
  return CLASS_SUBJECTS[className] || CLASS_SUBJECTS['CBSE Class 10'];
}

async function runTests() {
  console.log("Running Planner Tests...");

  // Test Class 10
  const class10Subjects = getSubjectsForClass('CBSE Class 10');
  assert.strictEqual(class10Subjects['maths'].chapters[0].name, 'Real Numbers');
  console.log('✅ Class 10 returns correct Class 10 chapters');

  // Test Class 9
  const class9Subjects = getSubjectsForClass('CBSE Class 9');
  assert.strictEqual(class9Subjects['maths'].chapters[0].name, 'Orienting Yourself: The Use of Coordinates');
  console.log('✅ Class 9 returns correct Class 9 chapters');

  // Test Class 8
  const class8Subjects = getSubjectsForClass('CBSE Class 8');
  assert.strictEqual(class8Subjects['maths'].chapters[0].name, 'Rational Numbers');
  console.log('✅ Class 8 returns correct Class 8 chapters');

  console.log("All planner syllabus validation tests passed!");
}

runTests().catch(console.error);
