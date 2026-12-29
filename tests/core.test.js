const {test}=require('node:test');const a=require('node:assert/strict');const m=require('../core.js');
const near=(x,y,t=1e-9)=>a.ok(Math.abs(x-y)<t, x+' ≠ '+y);
test('pipe results equal hollow-cylinder geometry',()=>{let r=m.pipe(60.32,3.91,7.9);near(r.area,Math.PI/4*(60.32**2-(60.32-2*3.91)**2));near(r.kgPerM,5.474078785172,0.01);near(r.id,52.5);});
test('square tube 150 x 150 x 10, sharp corners, nominal 304 density',()=>near(m.rectangular(150,150,10,7.9).kgPerM,44.24));
test('round bar',()=>near(m.bar(100,7.9).kgPerM,Math.PI*25*0.79));
test('plate mass dimensions',()=>near(m.plate(1000,2000,5,7.9).kg,79));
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
test('BOM totals, mixed pricing and CSV',()=>{
 const rows=[
  {code:'PIPE-001',notes:'Main pipe',shape:'Pipe',dimensions:'60, 3',density:7.9,pieces:4,kg:10,value:500},
  {code:'',notes:'',shape:'Plate',dimensions:'100',density:7.9,pieces:2,kg:6,value:null}
 ];
 a.deepEqual(m.bomTotals(rows),{count:2,pieces:6,kg:16,value:500,priced:1});
 const csv=m.bomCSV(rows);
 a.match(csv,/item_code.*notes.*shape/);
 a.match(csv,/"PIPE-001","Main pipe"/);
 a.match(csv,/"60, 3"/);
 a.match(csv,/"6.000000",""/);
});

test('BOM CSV supports old rows without optional fields',()=>{
 const csv=m.bomCSV([
  {shape:'Pipe',dimensions:'60, 3',density:7.9,pieces:1,kg:1,value:null}
 ]);
 a.match(csv,/"","","Pipe"/);
});

test('BOM CSV safely escapes quoted and multiline text',()=>{
 const csv=m.bomCSV([
  {code:'PART-01',notes:'Part "A", line 1\nline 2',shape:'Pipe',dimensions:'60',density:7.9,pieces:1,kg:1,value:0}
 ]);
 a.ok(csv.includes('"Part ""A"", line 1\nline 2"'));
});

test('BOM CSV protects optional fields from spreadsheet formulas',()=>{
 const csv=m.bomCSV([
  {code:'=IMPORTXML()',notes:'  @SUM(1,2)',shape:'Pipe',dimensions:'60',density:7.9,pieces:1,kg:1,value:0}
 ]);
 a.ok(csv.includes('"\'=IMPORTXML()"'));
 a.ok(csv.includes('"\'  @SUM(1,2)"'));
});
