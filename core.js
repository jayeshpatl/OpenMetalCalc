(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OpenMetal=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const materials = [
    {name:'Stainless 304 / 304L',density:7.90,source:'Typical engineering estimate; check material certificate'},
    {name:'Stainless 316 / 316L',density:8.00,source:'Typical engineering estimate; check material certificate'},
    {name:'Duplex 2205',density:7.80,source:'Typical engineering estimate; check material certificate'},
    {name:'Inconel 600',density:8.47,source:'BSEE report 509aa, Table 3'},
    {name:'Inconel 625',density:8.44,source:'BSEE report 509aa, Table 3'},
    {name:'Incoloy 825',density:8.14,source:'BSEE report 509aa, Table 3'},
    {name:'Monel 400',density:8.80,source:'Special Metals technical bulletin'},
    {name:'Hastelloy C-276',density:8.89,source:'Haynes International C-276 datasheet'},
    {name:'Titanium Grade 2',density:4.51,source:'Smiths Advanced Metals technical datasheet'},
    {name:'Carbon steel (typical)',density:7.85,source:'Typical engineering estimate'},
    {name:'Aluminium (typical)',density:2.70,source:'Typical engineering estimate'}
  ];
  // Nominal dimensional reference for a limited set of common stainless pipe sizes.
  // Verify actual pipe specification before ordering. Values are millimetres.
  const pipeSizes = [
    ['1/2',15,21.34,1.65,2.11,2.77,3.73],
    ['3/4',20,26.67,1.65,2.11,2.87,3.91],
    ['1',25,33.40,1.65,2.77,3.38,4.55],
    ['1 1/4',32,42.16,1.65,2.77,3.56,4.85],
    ['1 1/2',40,48.26,1.65,2.77,3.68,5.08],
    ['2',50,60.32,1.65,2.77,3.91,5.54],
    ['2 1/2',65,73.02,2.11,3.05,5.16,7.01],
    ['3',80,88.90,2.11,3.05,5.49,7.62],
    ['4',100,114.30,2.11,3.05,6.02,8.56],
    ['5',125,141.30,2.77,3.40,6.55,9.52],
    ['6',150,168.28,2.77,3.40,7.11,10.97],
    ['8',200,219.08,2.77,3.76,8.18,12.70],
    ['10',250,273.0,3.40,4.19,9.27,12.70],
    ['12',300,323.8,3.96,4.57,9.52,12.70]
  ].map(([nps,dn,od,s5,s10,s40,s80])=>({nps,dn,od,walls:{'5S':s5,'10S':s10,'40S':s40,'80S':s80}}));
  function num(v,label,min=0,allowZero=false){if(v===null||v===undefined||!['number','string'].includes(typeof v)||(typeof v==='string'&&!/^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?\s*$/i.test(v)))throw new Error(label+' is required.');const n=Number(v);if(!Number.isFinite(n)||n<min||(!allowZero&&n===0))throw new Error(label+' must be '+(allowZero?'non-negative':'positive')+'.');return n;}
  function integer(v,label,allowZero=false){const n=num(v,label,0,allowZero);if(!Number.isInteger(n))throw new Error(label+' must be a whole number.');return n;}
  function massPerMeter(area,density){return num(area,'Cross-sectional area')*num(density,'Density')/1000;}
  function pipe(od,t,density){od=num(od,'Outer diameter');t=num(t,'Wall thickness');if(2*t>=od)throw new Error('Wall thickness must be less than half the outside diameter.');const area=Math.PI*t*(od-t);return {area,kgPerM:massPerMeter(area,density),id:od-2*t};}
  function rectangular(w,h,t,density){w=num(w,'Width');h=num(h,'Height');t=num(t,'Wall thickness');if(2*t>=Math.min(w,h))throw new Error('Wall thickness must be less than half the smaller outside dimension.');const area=w*h-(w-2*t)*(h-2*t);return {area,kgPerM:massPerMeter(area,density)};}
  function bar(d,density){d=num(d,'Diameter');let area=Math.PI*d*d/4;return {area,kgPerM:massPerMeter(area,density)};}
  function solidRectangular(w,h,density){w=num(w,'Width');h=num(h,'Height');const area=w*h;return {area,kgPerM:massPerMeter(area,density)};}
  function hexBar(af,density){af=num(af,'Across flats');const area=Math.sqrt(3)/2*af*af;return {area,kgPerM:massPerMeter(area,density)};}
  function bend(od,t,r,angle,density){const p=pipe(od,t,density);r=num(r,'Centerline radius');angle=num(angle,'Angle');if(r<=Number(od)/2)throw new Error('Centerline radius must exceed half the outside diameter.');if(angle>360)throw new Error('Angle cannot exceed 360 degrees.');const arcLength=angle*Math.PI/180*r/1000;return {kg:p.kgPerM*arcLength,arcLength,area:p.area};}
  function reducer(large,small,t,height,density){large=num(large,'Large outside diameter');small=num(small,'Small outside diameter');t=num(t,'Radial wall');height=num(height,'Axial height');density=num(density,'Density');if(small>large)throw new Error('Small end cannot exceed large end.');if(2*t>=small)throw new Error('Radial wall must be less than half the small end diameter.');const frustum=(a,b)=>Math.PI*height*(a*a+a*b+b*b)/12;return {kg:(frustum(large,small)-frustum(large-2*t,small-2*t))*density/1e6};}
  function plate(w,l,t,density){w=num(w,'Width');l=num(l,'Length');t=num(t,'Thickness');density=num(density,'Density');return {kg:w*l*t*density/1e6};}
  function perforatedPlate(w,l,t,density,n,hole){
    w=num(w,'Width');l=num(l,'Length');t=num(t,'Thickness');density=num(density,'Density');
    n=integer(n,'Hole count',true);
    if(!Number.isSafeInteger(n))throw new Error('Hole count is outside the supported range.');
    hole=num(hole,'Hole diameter',0,n===0);
    if(hole>Math.min(w,l))throw new Error('Hole diameter cannot exceed either side of the sheet.');
    // All areas and masses are per sheet. Placement is unknown without a hole pattern.
    const area=w*l,removed=n*Math.PI*(hole/2)**2;
    if(removed>=area)throw new Error('Hole area must be smaller than the sheet area.');
    const grossKg=area*t*density/1e6,removedKg=removed*t*density/1e6;
    const kg=(area-removed)*t*density/1e6,openPercent=removed/area*100;
    if(![grossKg,removedKg,kg,openPercent].every(Number.isFinite)||kg<=0||(n>0&&removedKg===0))
      throw new Error('Sheet dimensions are outside the supported range.');
    return {grossKg,removedKg,kg,openPercent};
  }
  function plateYield(w,l,blankW,blankL,gap=0,allowRotation=false){
    w=num(w,'Stock width');l=num(l,'Stock length');
    blankW=num(blankW,'Blank width');blankL=num(blankL,'Blank length');
    gap=num(gap,'Spacing / kerf',0,true);
    function fit(side,blank){
      if(blank>side)return 0;
      // n blanks need n - 1 gaps. Allow for roundoff at an exact decimal fit.
      const slots=(side+gap)/(blank+gap);
      const nearest=Math.round(slots);
      return Math.abs(slots-nearest)<=2*Number.EPSILON*slots ? nearest : Math.floor(slots);
    }
    function grid(width,length,rotated){
      const columns=fit(w,width),rows=fit(l,length);
      return {columns,rows,count:columns*rows,rotated};
    }
    let best=grid(blankW,blankL,false);
    if(allowRotation){
      const rotated=grid(blankL,blankW,true);
      if(rotated.count>best.count)best=rotated;
    }
    const leftoverMm2=Math.max(0,w*l-best.count*blankW*blankL);
    if(!Number.isSafeInteger(best.count)||!Number.isFinite(leftoverMm2))
      throw new Error('Plate dimensions are outside the supported range.');
    return {...best,leftoverMm2};
  }
  function flange(od,id,t,density,n=0,hole=0,pcd=0){od=num(od,'Outside diameter');id=num(id,'Inside diameter',0,true);t=num(t,'Thickness');density=num(density,'Density');n=integer(n,'Hole count',true);if(id>=od)throw new Error('Inside diameter must be smaller than outside diameter.');let grossArea=Math.PI*(od*od-id*id)/4,removed=0;
    if(n){hole=num(hole,'Bolt-hole diameter');pcd=num(pcd,'Bolt circle diameter');if((id>0&&pcd-hole<id)||pcd+hole>od||pcd<hole)throw new Error('Bolt holes must fit entirely inside the ring.');if(n>1&&pcd*Math.sin(Math.PI/n)<hole)throw new Error('Bolt holes overlap.');removed=n*Math.PI*hole*hole/4;}
    if(removed>=grossArea)throw new Error('Hole area must be smaller than ring area.');
    return {grossKg:grossArea*t*density/1e6,removedKg:removed*t*density/1e6,kg:(grossArea-removed)*t*density/1e6};
  }
  // Ideal concentric geometry only; no allowance for manufacturing tolerances.
  function tubeClearance(outerOD,wall,innerOD){
    outerOD=num(outerOD,'Outer tube outside diameter');
    wall=num(wall,'Outer tube wall thickness');
    innerOD=num(innerOD,'Inner tube outside diameter');
    if(2*wall>=outerOD)throw new Error('Wall thickness must be less than half the outer tube diameter.');
    const bore=outerOD-2*wall;
    const raw=bore-innerOD;
    // Suppress only floating-point roundoff at equality, not a physical tolerance.
    const roundoff=Number.EPSILON*Math.max(outerOD,innerOD)*4;
    const diametral=Math.abs(raw)<=roundoff?0:raw;
    return {bore,diametral,radial:diametral/2,status:diametral>0?'clearance':diametral<0?'interference':'zero'};
  }
  function mass(length,kgPerM,pieces=1){return num(length,'Length')*num(kgPerM,'Weight per meter')*integer(pieces,'Pieces');}
  function lengthFromMass(kg,kgPerM){return num(kg,'Mass',0,true)/num(kgPerM,'Weight per meter');}
  function piecesFromMass(kg,kgPerPiece){
    kg=num(kg,'Available weight',0,true);kgPerPiece=num(kgPerPiece,'Weight per piece');
    const ratio=kg/kgPerPiece;
    if(!Number.isFinite(ratio)||ratio>Number.MAX_SAFE_INTEGER)throw new Error('Piece count is outside the supported range.');
    const nearest=Math.round(ratio);
    const tolerance=Math.min(1e-8,2*Number.EPSILON*Math.max(1,ratio));
    const count=Math.abs(ratio-nearest)<=tolerance?nearest:Math.floor(ratio);
    return {count,remainderKg:Math.max(0,kg-count*kgPerPiece)};
  }
  function pipeLookup(dn,schedule){const p=pipeSizes.find(x=>x.dn===Number(dn));if(!p||!Object.hasOwn(p.walls,schedule))throw new Error('This pipe size or schedule is not available in the reference.');return {od:p.od,t:p.walls[schedule],dn:p.dn,nps:p.nps};}
  function mmToIn(mm){return num(mm,'Millimetres',0,true)/25.4;}
  function inToMm(inches){return num(inches,'Inches',0,true)*25.4;}
  function kgToLb(kg){return num(kg,'Kilograms',0,true)/0.45359237;}
  function lbToKg(lb){return num(lb,'Pounds',0,true)*0.45359237;}
  function bomTotals(rows){if(!Array.isArray(rows))throw new Error('BOM must be an array.');return rows.reduce((acc,r)=>({count:acc.count+1,pieces:acc.pieces+integer(r.pieces,'Pieces'),kg:acc.kg+num(r.kg,'Line mass'),value:acc.value+(r.value===null||r.value===undefined?0:num(r.value,'Line value',0,true)),priced:acc.priced+(r.value===null||r.value===undefined?0:1)}),{count:0,pieces:0,kg:0,value:0,priced:0});}
  function bomGroups(rows){
    if(!Array.isArray(rows))throw new Error('BOM must be an array.');
    const groups=new Map();
    for(const row of rows){
      // A density alone does not identify a grade. Keep custom densities at full precision.
      const material=row.material||'Custom density',shape=row.shape,density=num(row.density,'Density');
      const key=JSON.stringify([material,shape,density]);
      if(!groups.has(key))groups.set(key,{material,shape,density,lines:[]});
      groups.get(key).lines.push(row);
    }
    return Array.from(groups.values(),({lines,...group})=>({...group,...bomTotals(lines)}));
  }
  function csvCell(value){const s=String(value??'');const safe=/^[\s]*[=+@-]|^[\t\r\n]/.test(s)?"'"+s:s;return '"'+safe.replace(/"/g,'""')+'"';}
  function bomCSV(rows){bomTotals(rows);const header=['shape','dimensions','density_g_cm3','pieces','theoretical_mass_kg','estimated_value'];return [header.map(csvCell).join(','),...rows.map(r=>[r.shape,r.dimensions,r.density,r.pieces,Number(r.kg).toFixed(6),r.value===null||r.value===undefined?'':Number(r.value).toFixed(2)].map(csvCell).join(','))].join('\r\n')+'\r\n';}
  const savedRows=rows=>rows.map(({material,code,notes,shape,dimensions,density,pieces,kg,value})=>({material,code,notes,shape,dimensions,density,pieces,kg,value}));
  // Saving checks the list with the reader, so that a list is never saved that could not be restored.
  function bomToJSON(rows){
    const text=JSON.stringify({version:1,rows:savedRows(rows)});
    bomFromJSON(text);
    return text;
  }
  function bomFromJSON(text){
    if(text?.length>1e6)throw new Error('The list is longer than 1,000,000 characters.');
    let data;
    try{data=JSON.parse(text);}catch(e){throw new Error('The saved list is not valid JSON.');}
    if(data?.version!==1||!Array.isArray(data.rows))throw new Error('The saved list has an unknown format.');
    return checkRows(data.rows);
  }
  // A project is the inputs of the calculator and the list. The page checks that the shape exists and can be calculated.
  function projectToJSON(inputs,rows){
    const text=JSON.stringify({format:'openmetalcalc-project',version:1,inputs,rows:savedRows(rows)});
    projectFromJSON(text);
    return text;
  }
  function projectFromJSON(text){
    if(text.length>1e6)throw new Error('The project is longer than 1,000,000 characters.');
    let data;
    try{data=JSON.parse(text);}catch(e){throw new Error('The file is not valid JSON.');}
    if(data?.format!=='openmetalcalc-project')throw new Error('The file is not an OpenMetalCalc project.');
    if(data.version!==1)throw new Error('The project has an unknown version.');
    const {shape,fields,material,density,rate}=data.inputs??{};
    if(typeof shape!=='string'||fields===null||typeof fields!=='object'||(material!==null&&typeof material!=='string'))throw new Error('The inputs of the project are incomplete.');
    if([density,...Object.values(fields)].some(n=>typeof n!=='number')||(rate!==null&&typeof rate!=='number'))throw new Error('The inputs of the project must be numbers.');
    num(density,'Density');
    for(const n of Object.values(fields))num(n,'Every input of the project',0,true);
    if(rate!==null)num(rate,'Rate',0,true);
    if(!Array.isArray(data.rows))throw new Error('The project has no material list.');
    return {inputs:{shape,fields,material,density,rate},rows:checkRows(data.rows)};
  }
  function checkRows(list){
    if(list.length>1000)throw new Error('The list has more than 1000 lines.');
    const rows=list.map((row,i)=>{
      const line='Line '+(i+1)+' ';
      const {shape,dimensions,density,pieces,kg,value}=row??{};
      if(typeof shape!=='string'||typeof dimensions!=='string')throw new Error(line+'shape and dimensions must be text.');
      if([density,pieces,kg].some(n=>typeof n!=='number')||(value!==null&&typeof value!=='number'))throw new Error(line+'values must be numbers.');
      num(density,line+'density');integer(pieces,line+'pieces');num(kg,line+'mass');
      if(!Number.isSafeInteger(pieces))throw new Error(line+'pieces is too large.');
      if(value!==null)num(value,line+'value',0,true);
      const saved={shape,dimensions,density,pieces,kg,value};
      for(const key of ['material','code','notes']){
        if(row[key]===undefined)continue;
        if(typeof row[key]!=='string')throw new Error(line+key+' must be text.');
        saved[key]=row[key];
      }
      return saved;
    });
    const totals=bomTotals(rows);
    if(!Number.isSafeInteger(totals.pieces)||!Number.isFinite(totals.kg)||!Number.isFinite(totals.value))throw new Error('The totals of the list are too large.');
    return rows;
  }
  return {tubeClearance,materials,pipeSizes,pipe,rectangular,bar,solidRectangular,hexBar,bend,reducer,plate,perforatedPlate,plateYield,flange,mass,lengthFromMass,piecesFromMass,pipeLookup,mmToIn,inToMm,kgToLb,lbToKg,bomTotals,bomGroups,bomCSV,bomToJSON,bomFromJSON,projectToJSON,projectFromJSON,integer,num};
});
