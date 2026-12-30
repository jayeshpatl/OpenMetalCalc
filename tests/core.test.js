const {test}=require('node:test');const a=require('node:assert/strict');const m=require('../core.js');
const near=(x,y,t=1e-9)=>a.ok(Math.abs(x-y)<t, x+' ≠ '+y);
test('pipe results equal hollow-cylinder geometry',()=>{let r=m.pipe(60.32,3.91,7.9);near(r.area,Math.PI/4*(60.32**2-(60.32-2*3.91)**2));near(r.kgPerM,5.474078785172,0.01);near(r.id,52.5);});
test('square tube 150 x 150 x 10, sharp corners, nominal 304 density',()=>near(m.rectangular(150,150,10,7.9).kgPerM,44.24));
test('round bar',()=>near(m.bar(100,7.9).kgPerM,Math.PI*25*0.79));
test('solid square and rectangular bars use full section area',()=>{
  near(m.solidRectangular(50,50,7.9).kgPerM,19.75);
  near(m.solidRectangular(50,25,7.9).kgPerM,9.875);
  near(m.solidRectangular(12.5,8,7.9).area,100);
  for(const x of [0,-1,'',Infinity]) a.throws(()=>m.solidRectangular(x,25,7.9),/Width/);
});
test('plate mass dimensions',()=>near(m.plate(1000,2000,5,7.9).kg,79));
test('perforated sheet reports gross, removed and net kg per sheet and percent of face',()=>{
  // 10 cm x 5 cm x 0.2 cm at 8 g/cm³ is 80 g. Four holes remove 0.2π cm³.
  const r=m.perforatedPlate('100','50','2','8','4','10');
  near(r.grossKg,0.08);
  near(r.removedKg,0.00502654824574);
  near(r.kg,0.07497345175426);
  near(r.openPercent,6.28318530718);
  near(m.perforatedPlate(50,100,2,8,4,10).kg,r.kg);
  near(m.perforatedPlate(100,50,1,4,4,10).openPercent,r.openPercent);
});
test('zero holes leave a solid sheet, and the area estimate assumes no layout',()=>{
  const plain=m.plate(100,50,2,8).kg;
  a.deepEqual(m.perforatedPlate(100,50,2,8,0,0),{grossKg:plain,removedKg:0,kg:plain,openPercent:0});
  near(m.perforatedPlate(100,50,2,8,0,10).kg,plain);
  near(m.perforatedPlate(10,10,1,1,1,10).openPercent,25*Math.PI);
});
test('perforated sheet rejects invalid dimensions, hole counts and excessive removed area',()=>{
  for(const v of [-1,0,'',NaN,Infinity]){
    for(const k of [0,1,2,3,5]){
      const args=[100,50,2,8,4,10];args[k]=v;
      a.throws(()=>m.perforatedPlate(...args));
    }
  }
  for(const n of [-1,1.5,'',null,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])
    a.throws(()=>m.perforatedPlate(100,50,2,8,n,1e-5),/Hole count/);
  a.throws(()=>m.perforatedPlate(100,50,2,8,0,-1),/diameter/);
  a.throws(()=>m.perforatedPlate(100,50,2,8,1,51),/diameter/);
  a.throws(()=>m.perforatedPlate(50,100,2,8,1,51),/diameter/);
  a.throws(()=>m.perforatedPlate(10,10,2,8,2,10),/area/);
  a.throws(()=>m.perforatedPlate(10,5*Math.PI,2,8,2,10),/area/);
  a.throws(()=>m.perforatedPlate(1e300,1e300,2,8,1,1),/range/);
});
test('plate yield counts only the gaps between blanks',()=>{
  a.deepEqual(m.plateYield(320,210,100,100,10),
    {columns:3,rows:2,count:6,rotated:false,leftoverMm2:7200});
  a.equal(m.plateYield(319.99,210,100,100,10).count,4);
  a.equal(m.plateYield(100,100,100,100,15).leftoverMm2,0);
  // Decimal pitch must not cost the last blank on an exact fit.
  a.equal(m.plateYield('70.6',10,10,10,'0.1').count,7);
  a.equal(m.plateYield(70.599,10,10,10,0.1).count,6);
});
test('plate yield compares whole grids, keeping the original orientation on ties',()=>{
  a.equal(m.plateYield(1000,2000,400,300).count,12);
  a.deepEqual(m.plateYield(1000,2000,400,300,0,true),
    {columns:3,rows:5,count:15,rotated:true,leftoverMm2:200000});
  a.equal(m.plateYield(600,600,300,200,0,true).rotated,false);
  a.equal(m.plateYield(800,600,400,300,0,true).count,4);
});
test('plate yield leaves the entire plate when nothing fits',()=>{
  const r=m.plateYield(80,100,101,90,0,true);
  a.equal(r.count,0);
  a.equal(r.leftoverMm2,8000);
});
test('plate yield rejects missing, negative and unrepresentable inputs',()=>{
  for(const v of [0,-1,'',Infinity]){
    a.throws(()=>m.plateYield(v,100,10,10),/Stock width/);
    a.throws(()=>m.plateYield(100,100,10,v),/Blank length/);
  }
  for(const gap of [-1,'',NaN])a.throws(()=>m.plateYield(100,100,10,10,gap),/kerf/);
  a.throws(()=>m.plateYield(1e9,1e9,1,1),/range/);
});
test('flat flange without holes',()=>near(m.flange(200,100,20,7.9).kg,Math.PI/4*(200**2-100**2)*20*7.9/1e6));
test('flat flange with holes',()=>{let r=m.flange(200,100,20,7.9,8,18,150);near(r.grossKg-r.removedKg,r.kg);near(r.removedKg,8*Math.PI*9**2*20*7.9/1e6);});
test('disc and zero bore with holes',()=>a.ok(m.flange(100,0,10,7.9,4,8,50).kg>0));
test('invalid flange holes fail',()=>{a.throws(()=>m.flange(200,100,20,7.9,8,60,150));a.throws(()=>m.flange(200,100,20,7.9,50,18,150));});
test('impossible wall dimensions fail',()=>{a.throws(()=>m.pipe(10,5,7.9));a.throws(()=>m.rectangular(20,10,5,7.9));});
test('positive and integer validation',()=>{for(const x of ['',null,undefined,false,NaN,Infinity,-1,0])a.throws(()=>m.pipe(60,3,x));a.throws(()=>m.mass(1,2,1.5));});
test('zero mass and inverse length',()=>{near(m.lengthFromMass(0,5),0);near(m.lengthFromMass(m.mass(3.5,7,4),7),14);});
test('pipe lookup exact supported dimensions',()=>{a.deepEqual(m.pipeLookup(50,'40S'),{od:60.32,t:3.91,dn:50,nps:'2'});a.throws(()=>m.pipeLookup(999,'40S'));a.throws(()=>m.pipeLookup(50,'160'));});
test('inch conversion',()=>{near(m.mmToIn(25.4),1);near(m.inToMm(10),254);});
test('numeric parser rejects shorthand, blanks and non-numeric objects',()=>{for(const x of [' ','5k','0x10',[],[2],{}])a.throws(()=>m.num(x,'Test'));near(m.num(' 3.91 ','Test'),3.91);});
test('hex bar exact area',()=>near(m.hexBar(30,7.9).area,450*Math.sqrt(3)));
test('bend is pipe mass times arc length',()=>{const p=m.pipe(60.32,3.91,7.9);let b=m.bend(60.32,3.91,76.2,90,7.9);near(b.arcLength,Math.PI*76.2/2000);near(b.kg,p.kgPerM*b.arcLength);a.throws(()=>m.bend(60,3,30,90,7.9));a.throws(()=>m.bend(60,3,76,361,7.9));});
test('reducer equals pipe when end diameters equal',()=>near(m.reducer(100,100,5,1000,7.9).kg,m.pipe(100,5,7.9).kgPerM));
test('reducer shell equals independent mean annulus integral',()=>near(m.reducer(100,60,3,100,7.9).kg,Math.PI*3*(80-3)*100*7.9/1e6));
test('reject invalid reducer',()=>{a.throws(()=>m.reducer(50,60,3,100,7.9));a.throws(()=>m.reducer(100,60,30,100,7.9));});
test('kg lb round trip',()=>{near(m.lbToKg(1),0.45359237);near(m.lbToKg(m.kgToLb(23)),23);});
test('BOM totals, mixed pricing and CSV',()=>{const rows=[{shape:'Pipe',dimensions:'60, 3',density:7.9,pieces:4,kg:10,value:500},{shape:'Plate',dimensions:'100',density:7.9,pieces:2,kg:6,value:null}];a.deepEqual(m.bomTotals(rows),{count:2,pieces:6,kg:16,value:500,priced:1});a.match(m.bomCSV(rows),/"60, 3"/);a.match(m.bomCSV(rows),/"6.000000",""/);});
test('BOM groups keep first-seen order, mixed prices, quantities and original lines',()=>{
  const rows=Object.freeze([
    {material:'Steel',shape:'Plate',dimensions:'A',density:7.85,pieces:2,kg:10,value:15},
    {material:'Steel',shape:'Bar',density:7.85,pieces:1,kg:3,value:0},
    {material:'Steel',shape:'Plate',dimensions:'B',density:7.85,pieces:5,kg:2,value:null},
    {material:'Alloy',shape:'Plate',density:7.85,pieces:4,kg:4}
  ].map(Object.freeze));
  const csv=m.bomCSV(rows);
  a.deepEqual(m.bomGroups([]),[]);
  a.deepEqual(m.bomGroups(rows),[
    {material:'Steel',shape:'Plate',density:7.85,count:2,pieces:7,kg:12,value:15,priced:1},
    {material:'Steel',shape:'Bar',density:7.85,count:1,pieces:1,kg:3,value:0,priced:1},
    {material:'Alloy',shape:'Plate',density:7.85,count:1,pieces:4,kg:4,value:0,priced:0}
  ]);
  a.deepEqual(m.bomTotals(rows),{count:4,pieces:12,kg:19,value:15,priced:2});
  a.equal(m.bomCSV(rows),csv);
});
test('BOM groups distinguish custom densities before display rounding',()=>{
  const line={shape:'Plate',density:7.851,kg:1,pieces:1};
  const groups=m.bomGroups([line,{...line,density:7.852},{...line,material:'Steel'},line]);
  a.deepEqual(groups.map(g=>[g.material,g.density,g.pieces,g.priced]),[
    ['Custom density',7.851,2,0],['Custom density',7.852,1,0],['Steel',7.851,1,0]
  ]);
  a.throws(()=>m.bomGroups([{...line,kg:-1}]));
  a.throws(()=>m.bomGroups(null));
});
test('a saved list comes back unchanged',()=>{
  const rows=[
    {shape:'Pipe / tube',dimensions:'Outside diameter (mm): 60.32; <b>"x"</b>',density:7.9,pieces:4,kg:0.1+0.2,value:0},
    {shape:'Plate / flat stock',dimensions:'',density:8,pieces:2**50,kg:1e-7,value:null},
    {material:'Carbon steel (typical)',code:'PL-01',notes:'<i>first</i>\nsecond',shape:'Plate',dimensions:'',density:7.85,pieces:1,kg:1,value:2}
  ];
  a.deepEqual(m.bomFromJSON(m.bomToJSON(rows)),rows);
  a.deepEqual(m.bomGroups(m.bomFromJSON(m.bomToJSON(rows))),m.bomGroups(rows));
  a.deepEqual(m.bomFromJSON(m.bomToJSON([])),[]);
});
test('a saved list has limits, and a list beyond them is not saved either',()=>{
  const line={shape:'Bar',dimensions:'',density:7.9,pieces:1,kg:1,value:1};
  const rejects=(rows,why)=>{
    a.throws(()=>m.bomFromJSON(JSON.stringify({version:1,rows})),why);
    a.throws(()=>m.bomToJSON(rows),why);
  };
  rejects([line,{...line,pieces:1e100}],/^Error: Line 2 pieces/);
  rejects([line,{...line,pieces:2**53}],/^Error: Line 2 pieces/);
  rejects([line,{...line,pieces:2**53-1}],/^Error: The totals /);
  rejects([{...line,kg:1e308},{...line,kg:1e308}],/^Error: The totals /);
  rejects([{...line,value:1e308},{...line,value:1e308}],/^Error: The totals /);
  const full=Array(1000).fill(line);
  a.equal(m.bomFromJSON(m.bomToJSON(full)).length,1000);
  rejects([...full,line],/^Error: The list has more than 1000 lines/);
  rejects([{...line,dimensions:'x'.repeat(1e6)}],/^Error: The list is longer than /);
});
test('a saved list with one bad line is rejected whole',()=>{
  const good={shape:'Bar',dimensions:'',density:7.9,pieces:1,kg:1,value:null};
  const save=row=>JSON.stringify({version:1,rows:[good,row]});
  a.equal(m.bomFromJSON(save(good)).length,2);
  for(const bad of [{shape:1},{dimensions:null},{density:0},{density:'7.9'},{pieces:1.5},{pieces:0},{kg:-1},{kg:null},{value:-1},{value:'5'},{value:undefined},{material:1},{code:null},{notes:{}}])
    a.throws(()=>m.bomFromJSON(save({...good,...bad})),/^Error: Line 2 /,JSON.stringify(bad));
  for(const row of [null,3,[],'x'])a.throws(()=>m.bomFromJSON(save(row)),/^Error: Line 2 /);
  for(const text of ['','{','null','[]','{"version":1}','{"version":2,"rows":[]}'])a.throws(()=>m.bomFromJSON(text),/^Error: The saved list /);
});
const project={shape:'pipe',fields:{od:60.32,t:3.91,length:1.5,pieces:2},material:'Stainless 304 / 304L',density:7.9,rate:0};
test('a project comes back unchanged',()=>{
  const rows=[{material:'Steel',code:'PL-01',notes:'<b>"x"</b>',shape:'Plate',dimensions:'',density:7.85,pieces:1,kg:0.1+0.2,value:null}];
  a.deepEqual(m.projectFromJSON(m.projectToJSON(project,rows)),{inputs:project,rows});
  const custom={...project,fields:{od:1e-7},material:null,rate:null};
  a.deepEqual(m.projectFromJSON(m.projectToJSON(custom,[])),{inputs:custom,rows:[]});
});
test('a project with anything invalid is rejected whole, and not saved either',()=>{
  const line={shape:'Bar',dimensions:'',density:7.9,pieces:1,kg:1,value:null};
  const text=(inputs,rows=[line],more={})=>JSON.stringify({format:'openmetalcalc-project',version:1,inputs,rows,...more});
  a.equal(m.projectFromJSON(text(project)).rows.length,1);
  for(const bad of [{shape:1},{fields:null},{fields:'x'},{fields:{od:'60'}},{fields:{od:null}},{fields:{od:-1}},{material:1},{density:0},{density:'7.9'},{rate:-1},{rate:'5'}]){
    a.throws(()=>m.projectFromJSON(text({...project,...bad})),JSON.stringify(bad));
    a.throws(()=>m.projectToJSON({...project,...bad},[line]),JSON.stringify(bad));
  }
  for(const inputs of [undefined,null,3,[],{}])a.throws(()=>m.projectFromJSON(text(inputs)),/^Error: The inputs /);
  a.throws(()=>m.projectFromJSON(text(project).replace('60.32','1e400')),/^Error: Every input /);
  a.throws(()=>m.projectFromJSON(text(project,[line,{...line,kg:-1}])),/^Error: Line 2 /);
  a.throws(()=>m.projectFromJSON(text(project,Array(1001).fill(line))),/more than 1000 lines/);
  a.throws(()=>m.projectFromJSON(text(project,null)),/no material list/);
  a.throws(()=>m.projectFromJSON(text(project,[],{version:2})),/unknown version/);
  a.throws(()=>m.projectFromJSON(text(project,[],{format:undefined})),/not an OpenMetalCalc project/);
  a.throws(()=>m.projectFromJSON('{"version":1,"rows":[]}'),/not an OpenMetalCalc project/);
  for(const other of ['','{'])a.throws(()=>m.projectFromJSON(other),/not valid JSON/);
  a.throws(()=>m.projectToJSON(project,[{...line,dimensions:'x'.repeat(1e6)}]),/longer than/);
});
test('BOM CSV escapes malicious formula strings',()=>a.match(m.bomCSV([{shape:'=IMPORTXML()',dimensions:'"quoted"',density:7.9,pieces:1,kg:1,value:0}]),/"'=IMPORTXML\(\)","""quoted"""/));

test('available mass to whole pieces, with remainder and decimal fit',()=>{a.deepEqual(m.piecesFromMass(320,150),{count:2,remainderKg:20});a.deepEqual(m.piecesFromMass(2,3),{count:0,remainderKg:2});a.deepEqual(m.piecesFromMass(0,3),{count:0,remainderKg:0});a.equal(m.piecesFromMass(0.3,0.1).count,3);a.equal(m.piecesFromMass(299.99,150).count,1);for(const [kg,unit] of [[-1,3],[10,0],[10,-2],['',3],[Infinity,3],[1e20,1]])a.throws(()=>m.piecesFromMass(kg,unit));});
