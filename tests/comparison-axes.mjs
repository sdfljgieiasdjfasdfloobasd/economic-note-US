import assert from 'node:assert/strict';
import {comparisonAxes,employmentInflationPreset,prepare,displaySeries,comparisonTable} from '../site/analysis-math.mjs';
import {resolveAxis} from '../site/chart-axis.mjs';
const s=(unit,axis)=>({unit,axis,observations:[]});
let a=comparisonAxes([s('千人','left'),s('%','right'),s('Percent','right')]);assert.equal(a.groups.right.length,2);assert.equal(a.units.right,'%');
a=comparisonAxes([s('%'),s('千人','left'),s('%','right')]);assert.equal(a.groups.left.length,1);assert.equal(a.groups.right.length,2);
assert.throws(()=>comparisonAxes([s('千人','left'),s('%','left')]),/異なる単位/);
assert.throws(()=>comparisonAxes([s('千人'),s('%'),s('指数'),s('USD')]),/4種類以上/);
assert.equal(comparisonAxes([s('千人','right')]).groups.right.length,1);
assert.equal(comparisonAxes([]).groups.left.length,0);
const fixed=resolveAxis([-5,10],{},{min:-100,max:500});assert.equal(fixed.min,-100);assert.equal(fixed.max,500);assert.equal(fixed.ticks.at(-1),500);
assert.throws(()=>resolveAxis([1],{},{min:1,max:1}));assert.throws(()=>resolveAxis([1],{},{max:Infinity}));
// Daily midpoint takes the final stored day in each month. Monthly payroll differences
// use the preceding month, including when it lies outside the displayed interval.
const row=(date,value)=>({date,value,raw:String(value)});
const payroll={frequency:'Monthly',unit:'千人',observations:[row('2015-12-01',1000),row('2016-01-01',1100),row('2016-02-01',1075)]};
const rate={frequency:'Daily',unit:'%',observations:[row('2016-01-01',.25),row('2016-01-31',.5),row('2016-02-29',.75)]};
const shown=displaySeries([prepare(payroll,'delta1','M','last'),prepare(rate,'level','M','last')],'native','2016-01-01','2016-02-29');
assert.deepEqual(shown.map(x=>x.observations.map(r=>r.value)),[[100,-25],[.5,.75]]);
assert.equal(comparisonTable(shown).rows.length,2);
assert.deepEqual(employmentInflationPreset.map(s=>s.axis),['left','right2','right']);
console.log('PASS: dual axes, unit protection, manual limits, historical transforms and monthly alignment');

const three=comparisonAxes([s('千人','left'),s('%','right'),s('%','right2')]);
assert.equal(three.groups.right.length,1);assert.equal(three.groups.right2.length,1);
assert.equal(comparisonAxes([s('千人'),s('%'),s('指数')]).groups.right2.length,1);
assert.equal(comparisonAxes([s('%','right2')]).groups.right2.length,1);
assert.throws(()=>comparisonAxes([s('指数','right2'),s('%','right2')]),/右軸2/);
assert.equal(employmentInflationPreset[1].metric,'qoq');assert.match(employmentInflationPreset[1].id,/SA/);
assert.equal(resolveAxis([.1,.5],{},{min:-.2,max:1}).max,1);
assert.equal(resolveAxis([2,5],{},{min:0,max:6}).max,6);
console.log('PASS: independent third axis, same-unit split and SA core CPI preset');
