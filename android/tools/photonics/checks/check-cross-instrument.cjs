// Curve display geometry and editing coverage; no imported measurements enter the application.
const assert=require('node:assert/strict');
const {LabtoolsCrossModes,labtoolsCrossGeometry,labtoolsConfigureCrossChart}=require('../web/cross-instrument.js');
let checks=0;
for(const [mode,definition]of Object.entries(LabtoolsCrossModes)){
 for(const [width,height]of [[360,380],[820,330]]){
  const g=labtoolsCrossGeometry(width,height,mode);
  assert.equal(g.width,width);assert.equal(g.height,height);
  assert.deepEqual(g.marks,[],'no cursor or measured points before import');
  assert(definition.wavelengths.every(key=>definition.keys.includes(key)));
  assert(!g.junction);checks++;
 }
}
const g=labtoolsCrossGeometry(360,380,'lookup',{'lkp-wl':{x:211,y:375,top:52,bottom:320}});
assert.equal(g.marks[0].attrs.d,'M211 52 V320');checks++;
assert.deepEqual(LabtoolsCrossModes.conversion.keys,['ngm-alpha','ngm-sigma','ngm-density']);checks++;
const existingPlugin={id:'existing'},datasets=[{data:[1,2],tension:.3},{data:[2,4],hidden:true}],snapshots=[];
const chart={data:{datasets},config:{plugins:[existingPlugin]},scales:{y:{type:'linear',max:4}},update(){throw Error('Annotation refresh must not update Chart.js');}};
labtoolsConfigureCrossChart(chart,()=>snapshots.push({type:chart.scales.y.type,max:chart.scales.y.max}));
assert(datasets.every(dataset=>dataset.tension===0));assert.deepEqual(datasets.map(dataset=>dataset.data),[[1,2],[2,4]]);assert.equal(datasets[1].hidden,true);assert.equal(chart.config.plugins[0],existingPlugin);assert.equal(snapshots.length,0);checks++;
const hook=chart.config.plugins.find(plugin=>plugin.id==='labtoolsCrossAnnotations');
chart.scales.y={type:'logarithmic',max:4};hook.afterRender(chart);assert.deepEqual(snapshots.at(-1),{type:'logarithmic',max:4});checks++;
chart.scales.y={type:'linear',max:2};hook.afterRender(chart);assert.deepEqual(snapshots.at(-1),{type:'linear',max:2});assert.equal(snapshots.length,2);checks++;
console.log('PASS',checks,'curve instrument geometry and editing coverage checks');
