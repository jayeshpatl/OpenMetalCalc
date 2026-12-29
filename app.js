'use strict';
const M=OpenMetal, $=id=>document.getElementById(id);
const defs={
 pipe:{name:'Pipe / tube',fields:[['od','Outside diameter (mm)',60.32],['t','Wall thickness (mm)',3.91],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Circular pipe or tube, plain ends, uniform wall.'},
 rhs:{name:'Square / rectangular tube',fields:[['w','Outside width (mm)',150],['h','Outside height (mm)',150],['t','Wall thickness (mm)',10],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Ideal sharp-corner section; actual rounded corner mass may differ.'},
 flange:{name:'Ring / flat flange',fields:[['od','Outside diameter (mm)',200],['id','Bore diameter (mm)',100,0],['t','Thickness (mm)',20],['n','Bolt-hole count',8,0],['hole','Bolt-hole diameter (mm)',18,0],['pcd','Bolt-circle diameter (mm)',150,0],['pieces','Pieces',1]],note:'Flat ring or disc with simple through holes only; excludes hub, raised face, grooves and machining allowances.'},
 bar:{name:'Round bar',fields:[['od','Diameter (mm)',50],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Solid round bar.'},
 hex:{name:'Hex bar',fields:[['af','Across flats (mm)',30],['length','Length per piece (m)',1],['pieces','Pieces',1]],note:'Regular solid hexagonal section using across-flats dimension.'},
 bend:{name:'Pipe bend',fields:[['od','Outside diameter (mm)',60.32],['t','Wall thickness (mm)',3.91],['radius','Centerline radius (mm)',76.2],['angle','Bend angle (degrees)',90],['pieces','Pieces',1]],note:'Ideal constant circular cross-section along a circular centerline, without tangents or forming variation.'},
 reducer:{name:'Conical reducer',fields:[['od','Large outside diameter (mm)',114.3],['small','Small outside diameter (mm)',60.3],['t','Radial wall (mm)',4],['height','Straight axial height (mm)',100],['pieces','Pieces',1]],note:'Ideal straight concentric frustum, constant radial (not normal) thickness; does not model formed fitting ends or transitions.'},
 plate:{name:'Plate / flat stock',fields:[['w','Width (mm)',1000],['l','Length (mm)',2000],['t','Thickness (mm)',5],['pieces','Pieces',1]],note:'Uniform solid rectangular plate.'}
};
let shape='pipe',last=null,bom=[];
const fmt=(x,d=3)=>Number(x).toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d});
function render(){
 $('tabs').innerHTML='';
 Object.entries(defs).forEach(([key,def])=>{let b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(shape===key));b.textContent=def.name;b.onclick=()=>{shape=key;render();};$('tabs').appendChild(b);});
 let html='';
 if(shape==='pipe')html='<label class="field">NB / NPS reference<select id="nb"><option value="">Custom OD and wall</option>'+M.pipeSizes.map(p=>'<option value="'+p.dn+'" '+(p.dn===50?'selected':'')+'>'+p.dn+' NB / '+p.nps+' in</option>').join('')+'</select></label><label class="field">Schedule<select id="schedule">'+['5S','10S','40S','80S'].map(s=>'<option '+(s==='40S'?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
 html+=defs[shape].fields.map(([k,label,val,min])=>'<label class="field">'+label+'<input id="f_'+k+'" type="number" min="'+(k==='pieces'?1:(min??0.000001))+'" step="'+(['pieces','n'].includes(k)?'1':'any')+'" value="'+val+'" required></label>').join('');
 html+='<label class="field full">Optional price per kg (any currency)<input id="rate" type="number" min="0" step="any" placeholder="Leave blank for weight only"></label>';
 $('inputs').innerHTML=html;
 if(shape==='pipe'){
  const apply=()=>{if(!$('nb').value){$('schedule').disabled=true;return;}$('schedule').disabled=false;const p=M.pipeLookup($('nb').value,$('schedule').value);$('f_od').value=p.od;$('f_t').value=p.t;};
  $('nb').onchange=()=>{apply();calculate();};$('schedule').onchange=()=>{apply();calculate();};['f_od','f_t'].forEach(k=>$(k).addEventListener('input',()=>{$('nb').value='';$('schedule').disabled=true;}));apply();
 }
 calculate();
}
const val=k=>$('f_'+k).value;
function calculate(){
 $('error').hidden=true;let d=$('density').value,quantity,total,result,rows=[],unitsKg,perM=null;
 try{
  quantity=M.integer(val('pieces'),'Pieces');
  if(shape==='pipe'){result=M.pipe(val('od'),val('t'),d);rows.push(['Inside diameter',fmt(result.id,2)+' mm']);}
  else if(shape==='rhs'){result=M.rectangular(val('w'),val('h'),val('t'),d);}
  else if(shape==='bar'){result=M.bar(val('od'),d);}
  else if(shape==='hex'){result=M.hexBar(val('af'),d);}
  else if(shape==='bend'){result=M.bend(val('od'),val('t'),val('radius'),val('angle'),d);rows.push(['Arc centerline length',fmt(result.arcLength)+' m']);}
  else if(shape==='reducer'){result=M.reducer(val('od'),val('small'),val('t'),val('height'),d);}
  else if(shape==='flange'){result=M.flange(val('od'),val('id'),val('t'),d,val('n'),val('hole'),val('pcd'));rows.push(['Gross mass per piece',fmt(result.grossKg)+' kg'],['Bolt-hole removal',fmt(result.removedKg)+' kg']);}
  else{result=M.plate(val('w'),val('l'),val('t'),d);}
  if(result.kgPerM!==undefined){perM=result.kgPerM;unitsKg=perM*M.num(val('length'),'Length');total=M.mass(val('length'),perM,quantity);rows.push(['Cross-section',fmt(result.area,2)+' mm²'],['Weight per metre',fmt(perM)+' kg/m'],['Total length',fmt(Number(val('length'))*quantity)+' m']);}
  else{unitsKg=result.kg;total=unitsKg*quantity;}
  rows.push(['Weight per piece',fmt(unitsKg)+' kg'],['Quantity',String(quantity)],['Density',fmt(Number(d),2)+' g/cm³']);
  let price=$('rate').value===''?null:total*M.num($('rate').value,'Rate',0,true);if(price!==null)rows.push(['Estimated total value',fmt(price,2)+' (input currency)']);
  $('mainValue').textContent=fmt(total)+' kg';$('mainLabel').textContent='Total theoretical weight';$('details').replaceChildren();
  rows.forEach(([k,v])=>{let el=document.createElement('div');el.className='detail';let a=document.createElement('span');a.textContent=k;let b=document.createElement('b');b.textContent=v;el.append(a,b);$('details').append(el);});
  $('inverseWrap').hidden=perM===null;last={shape:defs[shape].name,total,rows,perM,pieces:quantity,density:Number(d),value:price,dimensions:defs[shape].fields.filter(([k])=>k!=='pieces').map(([k,label])=>label+': '+val(k)).join('; ')};inverse();
  $('warning').textContent=defs[shape].note+' Theoretical estimate only; verify actual dimensions, density and tolerances before procurement or fabrication. Not for pressure design or certification.';
 }catch(e){$('error').hidden=false;$('error').textContent=e.message;$('mainValue').textContent='—';$('details').replaceChildren();$('inverseWrap').hidden=true;last=null;}
}
function inverse(){if(!last||last.perM===null)return;try{$('inverseValue').textContent=fmt(M.lengthFromMass($('inverseKg').value,last.perM))+' m';}catch(e){$('inverseValue').textContent='—';}}
$('material').innerHTML=M.materials.map((x,i)=>'<option value="'+i+'">'+x.name+'</option>').join('')+'<option value="custom">Custom density</option>';
function materialChange(){const key=$('material').value;if(key==='custom'){$('source').textContent='Custom density; use verified material data.';}else{const m=M.materials[Number(key)];$('density').value=m.density;$('source').textContent=m.source;}calculate();}
$('material').onchange=materialChange;$('density').addEventListener('input',()=>{$('material').value='custom';$('source').textContent='Custom density; use verified material data.';});
$('calc').addEventListener('submit',e=>{e.preventDefault();calculate();});$('calc').addEventListener('input',()=>calculate());$('reset').onclick=render;$('inverseKg').oninput=inverse;
$('mm').oninput=()=>{try{$('inches').value=Number(M.mmToIn($('mm').value).toFixed(8));}catch(e){$('inches').value='';}};
$('inches').oninput=()=>{try{$('mm').value=Number(M.inToMm($('inches').value).toFixed(8));}catch(e){$('mm').value='';}};
$('copy').onclick=async()=>{if(!last){$('copyStatus').textContent='Calculate first.';return;}const text=last.shape+'\nTotal: '+fmt(last.total)+' kg\n'+last.rows.map(r=>r.join(': ')).join('\n')+'\nTheoretical mass estimate.';try{await navigator.clipboard.writeText(text);$('copyStatus').textContent='Copied';}catch(e){const box=document.createElement('textarea');box.value=text;document.body.append(box);box.select();try{$('copyStatus').textContent=document.execCommand('copy')?'Copied':'Copy unavailable';}catch(e2){$('copyStatus').textContent='Copy unavailable';}box.remove();}};
$('kg').oninput=()=>{try{$('lb').value=Number(M.kgToLb($('kg').value).toFixed(8));}catch(e){$('lb').value='';}};
$('lb').oninput=()=>{try{$('kg').value=Number(M.lbToKg($('lb').value).toFixed(8));}catch(e){$('kg').value='';}};
function renderBOM(){let totals=M.bomTotals(bom);$('bomRows').replaceChildren();for(let i=0;i<bom.length;i++){const r=bom[i];let tr=document.createElement('tr');for(const t of [r.code||'',r.notes||'',r.shape,r.dimensions,fmt(r.density,2),String(r.pieces),fmt(r.kg),r.value===null?'—':fmt(r.value,2)]){let td=document.createElement('td');td.textContent=t;tr.append(td);}let td=document.createElement('td'),b=document.createElement('button');b.type='button';b.className='btn secondary compact';b.textContent='Remove';b.setAttribute('aria-label','Remove '+r.shape+' line '+(i+1));b.onclick=()=>{bom.splice(i,1);renderBOM();};td.append(b);tr.append(td);$('bomRows').append(tr);}
 $('bomCount').textContent=totals.count+' lines · '+totals.pieces+' pieces';$('bomTotal').textContent=fmt(totals.kg)+' kg';$('bomValue').textContent=totals.priced?fmt(totals.value,2)+' ('+totals.priced+' priced lines; same currency assumed)':'No priced lines';$('bomEmpty').hidden=bom.length>0;$('export').disabled=!bom.length;$('clearBOM').disabled=!bom.length;}
$('addBOM').onclick=()=>{calculate();if(!last)return;bom.push({code:$('itemCode').value.trim(),notes:$('itemNotes').value.trim(),shape:last.shape,dimensions:last.dimensions,density:last.density,pieces:last.pieces,kg:last.total,value:last.value});renderBOM();$('bomStatus').textContent='Line added.';};
$('clearBOM').onclick=()=>{bom=[];renderBOM();$('bomStatus').textContent='List cleared.';};
$('export').onclick=()=>{const blob=new Blob([M.bomCSV(bom)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download='openmetalcalc-bom.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
render();materialChange();renderBOM();
