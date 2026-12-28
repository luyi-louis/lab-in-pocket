// labtools 0.2.0: remove named data/preset AST nodes and comments before importing legacy code.
const fs = require('fs');
let acorn; try { acorn = require('acorn'); } catch { acorn = require('/usr/share/nodejs/acorn'); }
const request = JSON.parse(fs.readFileSync(0, 'utf8'));
const comments = [];
const ast = acorn.parse(request.source, {ecmaVersion: 'latest', onComment: comments});
const edits = [];
const replaced = [];
for (const node of ast.body) {
  const name = node.type === 'FunctionDeclaration' ? node.id.name
    : node.type === 'VariableDeclaration' && node.declarations.length === 1 ? node.declarations[0].id.name : null;
  if (name && (name in request.replace || /PRESETS$/.test(name) || /^load.*Preset$/.test(name))) {
    edits.push([node.start, node.end, request.replace[name] || '']);
    replaced.push(name);
  }
}
for (const c of comments) {
  if (!edits.some(([a,b]) => a <= c.start && c.end <= b)) edits.push([c.start,c.end,'']);
}
let source = request.source;
for (const [a,b,value] of edits.sort((x,y)=>y[0]-x[0])) source = source.slice(0,a)+value+source.slice(b);
acorn.parse(source, {ecmaVersion:'latest'});
process.stdout.write(JSON.stringify({source, replaced}));
