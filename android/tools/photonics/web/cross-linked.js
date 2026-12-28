// DOM adapter only: all equations and curve operations live in the reusable engine.
function labtoolsAddCrossModels(){
 if(!document.getElementById('chart'))return;
 for(const [id,model] of LipEngine.createCurveModels(()=>isPlaceholder()?null:ionData()))LabtoolsModels.set(id,model);
}
function labtoolsCrossRefresh(){
 for(const [name,model]of LabtoolsModels)if(model.anchor)labtoolsSolveModel(name,null);
}
