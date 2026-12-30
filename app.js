'use strict';
const M=OpenMetal, $=id=>document.getElementById(id);
const defs={
 pipe:{name:'Pipe / tube',fields:[['od','Outside diameter (mm)',60.32],['t','Wall thickness (mm)',3.91],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Circular pipe or tube, plain ends, uniform wall.'},
 rhs:{name:'Square / rectangular tube',fields:[['w','Outside width (mm)',150],['h','Outside height (mm)',150],['t','Wall thickness (mm)',10],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Ideal sharp-corner section; actual rounded corner mass may differ.'},
 flange:{name:'Ring / flat flange',fields:[['od','Outside diameter (mm)',200],['id','Bore diameter (mm)',100,0],['t','Thickness (mm)',20],['n','Bolt-hole count',8,0],['hole','Bolt-hole diameter (mm)',18,0],['pcd','Bolt-circle diameter (mm)',150,0],['pieces','Pieces',1]],note:'Flat ring or disc with simple through holes only; excludes hub, raised face, grooves and machining allowances.'},
 bar:{name:'Round bar',fields:[['od','Diameter (mm)',50],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Solid round bar.'},
 squareBar:{name:'Square bar',fields:[['w','Side (mm)',50],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Solid square bar with ideal sharp corners.'},
 rectBar:{name:'Rectangular bar',fields:[['w','Width (mm)',50],['h','Height (mm)',25],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Solid rectangular bar with ideal sharp corners.'},
 hex:{name:'Hex bar',fields:[['af','Across flats (mm)',30],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Regular solid hexagonal section using across-flats dimension.'},
 bend:{name:'Pipe bend',fields:[['od','Outside diameter (mm)',60.32],['t','Wall thickness (mm)',3.91],['radius','Centerline radius (mm)',76.2],['angle','Bend angle (degrees)',90],['pieces','Pieces',1]],note:'Ideal constant circular cross-section along a circular centerline, without tangents or forming variation.'},
 reducer:{name:'Conical reducer',fields:[['od','Large outside diameter (mm)',114.3],['small','Small outside diameter (mm)',60.3],['t','Radial wall (mm)',4],['height','Straight axial height (mm)',100],['pieces','Pieces',1]],note:'Ideal straight concentric frustum, constant radial (not normal) thickness; does not model formed fitting ends or transitions.'},
 perforated:{name:'Perforated sheet',fields:[['w','Width (mm)',1000],['l','Length (mm)',2000],['t','Thickness (mm)',2],['n','Holes per sheet',1000,0],['hole','Hole diameter (mm)',10,0],['pieces','Pieces',1]],note:'Area estimate for equal circular through-holes. Check hole placement, spacing and edge margins separately.'},
 plate:{name:'Plate / flat stock',fields:[['w','Width (mm)',1000],['l','Length (mm)',2000],['t','Thickness (mm)',5],['pieces','Pieces',1]],note:'Uniform solid rectangular plate.'}
};
const families=[
 {name:'Pipes / tubes',shapes:['pipe','rhs']},
 {name:'Butt-weld fittings',shapes:['bend','reducer'],planned:'Tees, caps, eccentric reducers'},
 {name:'Forged fittings',shapes:[],planned:'Elbows, tees, reducers, couplings, unions, plugs and caps'},
 {name:'Flanges',shapes:['flange'],planned:'WNRF, BLRF, SORF, socket-weld and lap-joint'},
 {name:'Plates / sheets',shapes:['plate','perforated']},
 {name:'Rods / bars',shapes:['bar','squareBar','rectBar','hex']}
];
let shape='pipe',last=null,bom=[];
const fmt=(x,d=3)=>Number(x).toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d});
function render(){
 $('tabs').innerHTML='';
 families.forEach(family=>{
  const group=document.createElement('div');group.className='product-group';group.setAttribute('role','group');group.setAttribute('aria-label',family.name);
  const title=document.createElement('div');title.className='product-name';title.textContent=family.name;group.append(title);
  const buttons=document.createElement('div');buttons.className='product-options';
  family.shapes.forEach(key=>{
   const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(shape===key));b.textContent=defs[key].name;b.onclick=()=>{shape=key;render();};buttons.append(b);
  });
  if(family.shapes.length)group.append(buttons);
  if(family.planned){const p=document.createElement('p');p.className='planned-types';p.textContent='Planned: '+family.planned;group.append(p);}
  $('tabs').append(group);
 });
 let html='';
 if(shape==='pipe')html='<label class="field">NB / NPS reference<select id="nb"><option value="">Custom OD and wall</option>'+M.pipeSizes.map(p=>'<option value="'+p.dn+'" '+(p.dn===50?'selected':'')+'>'+p.dn+' NB / '+p.nps+' in</option>').join('')+'</select></label><label class="field">Schedule<select id="schedule">'+['5S','10S','40S','80S'].map(s=>'<option '+(s==='40S'?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
 html+=defs[shape].fields.map(([k,label,val,min])=>'<label class="field">'+label+'<input id="f_'+k+'" type="number" min="'+(k==='pieces'?1:(min??0.000001))+'" step="'+(['pieces','n'].includes(k)?'1':'any')+'" value="'+val+'" required></label>').join('');
 html+='<label class="field full">Optional price per kg (any currency)<input id="rate" type="number" min="0" step="any" placeholder="Leave blank for weight only"></label>';
 $('inputs').innerHTML=html;
 $('cut').hidden=shape!=='plate';
 $('cut').reset();
 if(shape==='pipe'){
  const apply=()=>{if(!$('nb').value){$('schedule').disabled=true;return;}$('schedule').disabled=false;const p=M.pipeLookup($('nb').value,$('schedule').value);$('f_od').value=p.od;$('f_t').value=p.t;};
  $('nb').onchange=()=>{apply();calculate();};$('schedule').onchange=()=>{apply();calculate();};['f_od','f_t'].forEach(k=>$(k).addEventListener('input',()=>{$('nb').value='';$('schedule').disabled=true;}));apply();
 }
 calculate();
}
const val=k=>$('f_'+k).value;
// What the page shows for these inputs. An opened project is checked with it before it replaces anything.
function measure(shape,val,d,rate){
  let total,result,rows=[],unitsKg,perM=null;
  const quantity=M.integer(val('pieces'),'Pieces');
  if(shape==='pipe'){result=M.pipe(val('od'),val('t'),d);rows.push(['Inside diameter',fmt(result.id,2)+' mm']);}
  else if(shape==='rhs'){result=M.rectangular(val('w'),val('h'),val('t'),d);}
  else if(shape==='bar'){result=M.bar(val('od'),d);}
  else if(shape==='squareBar'){result=M.solidRectangular(val('w'),val('w'),d);}
  else if(shape==='rectBar'){result=M.solidRectangular(val('w'),val('h'),d);}
  else if(shape==='hex'){result=M.hexBar(val('af'),d);}
  else if(shape==='bend'){result=M.bend(val('od'),val('t'),val('radius'),val('angle'),d);rows.push(['Arc centerline length',fmt(result.arcLength)+' m']);}
  else if(shape==='reducer'){result=M.reducer(val('od'),val('small'),val('t'),val('height'),d);}
  else if(shape==='flange'){result=M.flange(val('od'),val('id'),val('t'),d,val('n'),val('hole'),val('pcd'));rows.push(['Gross mass per piece',fmt(result.grossKg)+' kg'],['Bolt-hole removal',fmt(result.removedKg)+' kg']);}
  else if(shape==='perforated'){
    if(!Number.isSafeInteger(quantity))throw new Error('Piece count is outside the supported range.');
    result=M.perforatedPlate(val('w'),val('l'),val('t'),d,val('n'),val('hole'));
    if(!Number.isFinite(result.kg*quantity))throw new Error('Total mass is outside the supported range.');
    rows.push(['Gross mass per sheet',fmt(result.grossKg)+' kg'],['Removed per sheet',fmt(result.removedKg)+' kg'],
      ['Open area',fmt(result.openPercent)+'%']);
  }
  else{result=M.plate(val('w'),val('l'),val('t'),d);}
  if(result.kgPerM!==undefined){perM=result.kgPerM;unitsKg=perM*M.num(val('length'),'Length');total=M.mass(val('length'),perM,quantity);rows.push(['Cross-section',fmt(result.area,2)+' mm²'],['Weight per metre',fmt(perM)+' kg/m'],['Total length',fmt(Number(val('length'))*quantity)+' m']);}
  else{unitsKg=result.kg;total=unitsKg*quantity;}
  rows.push(['Weight per piece',fmt(unitsKg)+' kg'],['Quantity',String(quantity)],['Density',fmt(Number(d),2)+' g/cm³']);
  const price=rate===''?null:total*M.num(rate,'Rate',0,true);if(price!==null)rows.push(['Estimated total value',fmt(price,2)+' (input currency)']);
  return {total,rows,unitsKg,perM,quantity,price};
}
function calculate(){
 $('error').hidden=true;const d=$('density').value;
 try{
  const {total,rows,unitsKg,perM,quantity,price}=measure(shape,val,d,$('rate').value);
  $('mainValue').textContent=fmt(total)+' kg';$('mainLabel').textContent=shape==='perforated'?'Total theoretical net weight':'Total theoretical weight';$('details').replaceChildren();
  rows.forEach(([k,v])=>{let el=document.createElement('div');el.className='detail';let a=document.createElement('span');a.textContent=k;let b=document.createElement('b');b.textContent=v;el.append(a,b);$('details').append(el);});
  $('inverseWrap').hidden=perM===null;last={shape:defs[shape].name,total,rows,perM,pieces:quantity,density:Number(d),value:price,unitsKg,dimensions:defs[shape].fields.filter(([k])=>k!=='pieces').map(([k,label])=>label+': '+val(k)).join('; ')};inverse();updatePiecesFit();
  $('warning').textContent=defs[shape].note+' Theoretical estimate only; verify actual dimensions, density and tolerances before procurement or fabrication. Not for pressure design or certification.';
 }catch(e){$('error').hidden=false;$('error').textContent=e.message;$('mainValue').textContent='—';$('details').replaceChildren();$('inverseWrap').hidden=true;last=null;updatePiecesFit();}
 updateCut();
}
function updateCut(){
  if(shape!=='plate')return;
  const out=$('cutResult');
  try{
    const r=M.plateYield(val('w'),val('l'),$('cutW').value,$('cutL').value,
      $('cutGap').value,$('cutRotation').value==='allow');
    const layout=r.columns+' × '+r.rows+(r.rotated?', rotated 90°':'');
    let rest=fmt(r.leftoverMm2,2)+' mm²';
    if(last){
      const plateKg=last.total/last.pieces;
      rest+=' ('+fmt(plateKg*r.leftoverMm2/(val('w')*val('l')))+' kg)';
    }
    out.textContent=r.count+(r.count===1?' blank':' blanks')+' ('+layout+'). Leftover '+rest+'.';
  }catch(e){out.textContent=e.message;}
}
$('cut').addEventListener('input',updateCut);
$('cut').addEventListener('submit',e=>{e.preventDefault();updateCut();});
function inverse(){if(!last||last.perM===null)return;try{$('inverseValue').textContent=fmt(M.lengthFromMass($('inverseKg').value,last.perM))+' m';}catch(e){$('inverseValue').textContent='—';}}
function updatePiecesFit(){
  $('pieceCount').textContent='—';$('pieceRemainder').textContent='';
  if(!last)return;
  try{const result=M.piecesFromMass($('availableMass').value,last.unitsKg);$('pieceCount').textContent=result.count.toLocaleString('en-IN')+(result.count===1?' piece':' pieces');$('pieceRemainder').textContent=fmt(result.remainderKg)+' kg remaining';}
  catch(e){$('pieceRemainder').textContent=e.message;}
}
$('availableMass').oninput=updatePiecesFit;
$('material').innerHTML=M.materials.map((x,i)=>'<option value="'+i+'">'+x.name+'</option>').join('')+'<option value="custom">Custom density</option>';
function materialChange(){const key=$('material').value;if(key==='custom'){$('source').textContent='Custom density; use verified material data.';}else{const m=M.materials[Number(key)];$('density').value=m.density;$('source').textContent=m.source;}calculate();}
$('material').onchange=materialChange;$('density').addEventListener('input',()=>{$('material').value='custom';$('source').textContent='Custom density; use verified material data.';});
$('calc').addEventListener('submit',e=>{e.preventDefault();calculate();});$('calc').addEventListener('input',()=>calculate());$('reset').onclick=render;$('inverseKg').oninput=inverse;
$('mm').oninput=()=>{try{$('inches').value=Number(M.mmToIn($('mm').value).toFixed(8));}catch(e){$('inches').value='';}};
$('inches').oninput=()=>{try{$('mm').value=Number(M.inToMm($('inches').value).toFixed(8));}catch(e){$('mm').value='';}};
$('copy').onclick=async()=>{if(!last){$('copyStatus').textContent='Calculate first.';return;}const text=last.shape+'\nTotal: '+fmt(last.total)+' kg\n'+last.rows.map(r=>r.join(': ')).join('\n')+'\nTheoretical mass estimate.';try{await navigator.clipboard.writeText(text);$('copyStatus').textContent='Copied';}catch(e){const box=document.createElement('textarea');box.value=text;document.body.append(box);box.select();try{$('copyStatus').textContent=document.execCommand('copy')?'Copied':'Copy unavailable';}catch(e2){$('copyStatus').textContent='Copy unavailable';}box.remove();}};
$('kg').oninput=()=>{try{$('lb').value=Number(M.kgToLb($('kg').value).toFixed(8));}catch(e){$('lb').value='';}};
$('lb').oninput=()=>{try{$('kg').value=Number(M.lbToKg($('lb').value).toFixed(8));}catch(e){$('kg').value='';}};
function renderBOM(){
 const totals=M.bomTotals(bom),grouped=$('groupBOM').checked;
 const rows=grouped?M.bomGroups(bom):bom;
 $('bomColumn').textContent=grouped?'Material':'Dimensions';
 $('groupHint').hidden=!grouped;
 $('bomRows').replaceChildren();
 rows.forEach((r,i)=>{
   const tr=document.createElement('tr');
   let value=r.value===null?'—':fmt(r.value,2);
   if(grouped){
     if(!r.priced)value='—';
     else if(r.priced<r.count)value+=' ('+r.priced+'/'+r.count+' lines priced)';
   }
   const cells=[r.shape,grouped?r.material:r.dimensions,grouped?String(r.density):fmt(r.density,2),String(r.pieces),fmt(r.kg),value];
   for(const text of cells){
     const td=document.createElement('td');td.textContent=text;tr.append(td);
   }
   const action=document.createElement('td');
   if(!grouped){
     const b=document.createElement('button');
     b.type='button';b.className='btn secondary compact';b.textContent='Remove';
     b.setAttribute('aria-label','Remove '+r.shape+' line '+(i+1));
     b.onclick=()=>{bom.splice(i,1);renderBOM();};
     action.append(b);
   }
   tr.append(action);$('bomRows').append(tr);
 });
 $('bomCount').textContent=totals.count+' lines · '+totals.pieces+' pieces';
 $('bomTotal').textContent=(grouped?'Grand total · ':'')+fmt(totals.kg)+' kg';
 const coverage=grouped?totals.priced+'/'+totals.count+' lines priced, ':totals.priced+' priced lines; ';
 $('bomValue').textContent=totals.priced?fmt(totals.value,2)+' ('+coverage+'same currency assumed)':'No priced lines';
 $('bomEmpty').hidden=bom.length>0;
 $('export').disabled=!bom.length;$('clearBOM').disabled=!bom.length;
 saveBOM();
}
$('groupBOM').onchange=renderBOM;
$('addBOM').onclick=()=>{calculate();if(!last)return;bom.push({material:M.materials[$('material').value]?.name,shape:last.shape,dimensions:last.dimensions,density:last.density,pieces:last.pieces,kg:last.total,value:last.value});renderBOM();$('bomStatus').textContent='Line added.';};
$('clearBOM').onclick=()=>{bom=[];renderBOM();$('bomStatus').textContent='List cleared.';};
function download(name,type,text){const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('export').onclick=()=>download('openmetalcalc-bom.csv','text/csv;charset=utf-8',M.bomCSV(bom));
const lines=n=>n+(n===1?' line':' lines');
$('saveProject').onclick=()=>{
  calculate();
  if(!last){$('projectStatus').textContent='The project was not saved. '+$('error').textContent;return;}
  const inputs={shape,fields:Object.fromEntries(defs[shape].fields.map(([k])=>[k,Number(val(k))])),
    material:M.materials[$('material').value]?.name??null,density:last.density,rate:$('rate').value===''?null:Number($('rate').value)};
  try{download('openmetalcalc-project.json','application/json',M.projectToJSON(inputs,bom));}
  catch(e){$('projectStatus').textContent='The project was not saved. '+e.message;return;}
  $('projectStatus').textContent='Project saved with '+lines(bom.length)+'.';
};
$('openProject').onclick=()=>$('projectFile').click();
$('projectFile').onchange=async()=>{
  const file=$('projectFile').files[0];
  if(!file)return;
  let project;
  try{
    // At most three bytes for each of the 1,000,000 characters a project may have.
    if(file.size>3e6)throw new Error('The file is larger than 3 MB.');
    project=M.projectFromJSON(await file.text());
    const {shape,fields,density,rate}=project.inputs;
    if(!Object.hasOwn(defs,shape))throw new Error('This version has no such shape.');
    for(const [k,label] of defs[shape].fields)if(!Object.hasOwn(fields,k))throw new Error(label+' is missing.');
    measure(shape,k=>fields[k],density,rate??'');
  }catch(e){$('projectStatus').textContent='The project was not opened. '+e.message;return;}
  finally{$('projectFile').value='';}
  if(!confirm('Replace the current inputs and the material list ('+lines(bom.length)+') with this project ('+defs[project.inputs.shape].name+', '+lines(project.rows.length)+')?')){
    $('projectStatus').textContent='The project was not opened.';return;
  }
  showInputs(project.inputs);
  bom=project.rows;renderBOM();$('bomStatus').textContent='';
  $('projectStatus').textContent='Project opened with '+lines(bom.length)+'.';
};
function showInputs({shape:key,fields,material,density,rate}){
  shape=key;render();
  for(const [k] of defs[shape].fields)$('f_'+k).value=fields[k];
  if(shape==='pipe'){
    // The nominal size is not in the file: it follows from the outside diameter and the wall.
    const size=M.pipeSizes.find(p=>p.od===fields.od&&Object.values(p.walls).includes(fields.t));
    $('nb').value=size?.dn??'';$('schedule').disabled=!size;
    if(size)$('schedule').value=Object.keys(size.walls).find(s=>size.walls[s]===fields.t);
  }
  $('rate').value=rate??'';
  const known=M.materials.findIndex(m=>m.name===material&&m.density===density);
  $('material').value=known<0?'custom':known;materialChange();
  $('density').value=density;calculate();
}
// A list left by an earlier visit is never overwritten: it has to be restored or deleted before saving starts again.
const savedKey='openmetalcalc.bom';
let saving=false;
function showSaved(message,{pending=false,readable=false}={}){
  $('keepField').hidden=pending;$('keepBOM').checked=saving;
  $('restoreBOM').hidden=!readable;$('deleteSaved').hidden=!pending;
  $('keepStatus').textContent=message;
}
function saveBOM(){
  if(!saving)return;
  let text;
  try{text=M.bomToJSON(bom);}
  catch(e){saving=false;showSaved('The list was not saved. '+e.message+' Export it as CSV to keep it.');return;}
  try{localStorage.setItem(savedKey,text);}
  catch(e){saving=false;showSaved('This browser could not save the list. Export it as CSV to keep it.');}
}
function deleteSaved(){
  try{localStorage.removeItem(savedKey);return true;}
  catch(e){$('keepStatus').textContent='This browser could not delete the saved list. It may still be there.';return false;}
}
// Only the start of a visit may turn saving on from what is stored. Later calls always leave it off.
function checkSaved(message='',starting=false){
  saving=false;
  let text;
  try{text=localStorage.getItem(savedKey);}
  catch(e){$('keepBOM').disabled=true;showSaved('This browser does not allow saving the list.');return;}
  if(text===null){showSaved(message);return;}
  try{
    const count=M.bomFromJSON(text).length;
    // An empty saved list only records the choice to keep it.
    if(!count){saving=starting;showSaved(message);return;}
    showSaved(message+'A list with '+count+(count===1?' line':' lines')+' is saved in this browser.',{pending:true,readable:true});
  }catch(e){showSaved(message+'The list saved in this browser cannot be restored. '+e.message,{pending:true});}
}
$('keepBOM').onchange=()=>{
  saving=$('keepBOM').checked;
  if(saving){showSaved('Changes to the list are saved in this browser.');saveBOM();return;}
  if(deleteSaved())showSaved('The saved list is deleted.');
  else{showSaved($('keepStatus').textContent,{pending:true});$('deleteSaved').focus();}
};
$('restoreBOM').onclick=()=>{
  let rows;
  try{rows=M.bomFromJSON(localStorage.getItem(savedKey)).concat(bom);}catch(e){checkSaved();return;}
  try{M.bomToJSON(rows);}catch(e){checkSaved('The saved list was not added to the current one. '+e.message+' ');return;}
  bom=rows;saving=true;showSaved('List restored. Changes to it are saved in this browser.');renderBOM();$('keepBOM').focus();
};
$('deleteSaved').onclick=()=>{if(!deleteSaved())return;checkSaved('The saved list is deleted.');$('keepBOM').focus();};
const paused='Another tab changed the saved list, so this tab stopped saving. ';
addEventListener('storage',e=>{
  if(e.key!==savedKey&&e.key!==null)return;
  checkSaved(saving||$('keepStatus').textContent.startsWith(paused)?paused:'');
});
render();materialChange();renderBOM();checkSaved('',true);

function showTubeClearance(){
 try{
  const r=M.tubeClearance($('tubeOuter').value,$('tubeWall').value,$('tubeInner').value);
  const label={clearance:'Positive clearance',zero:'Zero clearance',interference:'Interference'}[r.status];
  $('tubeFitResult').textContent=label+' | Bore: '+fmt(r.bore,6)+' mm | Diametral: '+fmt(r.diametral,6)+' mm | Radial: '+fmt(r.radial,6)+' mm';
 }catch(e){$('tubeFitResult').textContent=e.message;}
}
$('tubeFitForm').addEventListener('submit',e=>{e.preventDefault();showTubeClearance();});
$('tubeFitForm').addEventListener('input',showTubeClearance);
showTubeClearance();
