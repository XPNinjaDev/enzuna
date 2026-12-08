import assert from 'node:assert/strict';

import { classifyReturnNotebookState } from './return-state';

assert.equal(classifyReturnNotebookState(false, null), 'empty');
assert.equal(classifyReturnNotebookState(false, 5), 'empty');

assert.equal(classifyReturnNotebookState(true, 10), 'soon');
assert.equal(classifyReturnNotebookState(true, 0), 'soon');
assert.equal(classifyReturnNotebookState(true, 30), 'soon');

assert.equal(classifyReturnNotebookState(true, null), 'far');
assert.equal(classifyReturnNotebookState(true, 31), 'far');

console.log('return state tests passed');