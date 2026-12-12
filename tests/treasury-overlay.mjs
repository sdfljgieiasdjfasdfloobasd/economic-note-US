import assert from 'node:assert/strict';
import {treasuryChoices,overlayPath} from '../site/policy-overlay.mjs';
assert.equal(treasuryChoices.length,14);
assert.equal(new Set(treasuryChoices.map(s=>s.id)).size,14);
const rows=[{date:'2024-01-05',x:0,value:4},{date:'2024-01-08',x:1,value:5},{date:'2024-01-09',x:2,value:null},{date:'2024-01-10',x:3,value:6},{date:'2024-02-01',x:4,value:7}];
assert.equal(overlayPath(rows,v=>v),'M0,4 L1,5 M3,6 M4,7 ');
assert.equal(overlayPath(rows.slice(0,2),v=>v,true),'M0,4 M1,5 ');
console.log('PASS: fourteen choices, missing observations and long gaps are not bridged.');
