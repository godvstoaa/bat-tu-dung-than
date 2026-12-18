import fs from 'node:fs';
import path from 'node:path';
import { newCareerState, startQuest, chooseAction, currentStep, validateCareerState } from '../src/game/career/core.js';
import { routeSteps } from '../src/game/career/content.js';

const out = process.argv[2];
if (!out) throw new Error('Output directory required');
fs.mkdirSync(out, { recursive: true });
const take = (r) => { if (!r.ok) throw new Error(r.err || r.message); return r.state; };
function complete(s, q, r) {
  s = take(startQuest(s, q, r));
  for (const step of routeSteps(q, r)) for (const option of step.solution) s = take(chooseAction(s, option));
  return s;
}
function save(name, state) {
  if (!validateCareerState(state).ok) throw new Error('Invalid fixture ' + name);
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(state, null, 2));
  return state;
}
const q11 = complete(newCareerState(), 'q11', 'a');
save('q11-complete-prerequisite', q11);
for (const repair of ['a', 'b']) {
  const q12 = complete(q11, 'q12', repair);
  save('q12-' + repair + '-complete', q12);
  let q13 = take(startQuest(q12, 'q13', 'a'));
  save('q13-' + repair + '-start', q13);
  q13 = take(chooseAction(q13, currentStep(q13).solution[0]));
  save('q13-' + repair + '-evidence', q13);
  for (const step of routeSteps('q13', 'a').slice(1)) {
    for (const option of step.solution) {
      if (option === 'q13a-an-next-job') save('q13-' + repair + '-before-result', q13);
      q13 = take(chooseAction(q13, option));
    }
  }
  save('q13-' + repair + '-complete', q13);
}
console.log('Validated 11 reproducible QA preconditions; fixture progress is not browser acceptance evidence.');
