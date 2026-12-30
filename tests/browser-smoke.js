'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {readFile}=require('node:fs/promises');
const assert=require('node:assert/strict');

async function checkTubeClearance(browser){
  for(const filename of ['index.html','OpenMetalCalc.html']){
    const p=await browser.newPage({viewport:{width:375,height:812}});
    try{
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.goto(pathToFileURL(path.resolve(__dirname,'..',filename)).href);
      const result=p.locator('#tubeFitResult');
      await p.locator('#tubeOuter').fill('60');
      await p.locator('#tubeWall').fill('3');
      for(const [inner,expected] of [['52',/Positive clearance/],['54',/Zero clearance/],['55',/Interference/]]){
        await p.locator('#tubeInner').fill(inner);
        await p.locator('#tubeFitForm').getByRole('button',{name:'Check clearance'}).click();
        assert.match(await result.innerText(),expected,filename+' '+inner);
      }
      await p.locator('#tubeWall').fill('30');
      assert.match(await result.innerText(),/wall|bore|diameter/i,filename+' invalid wall');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(errors,[]);
    }finally{await p.close();}
  }
}

// Check native form validity as well as the calculator and BOM paths, since
// live input updates alone can conceal a blocked Calculate submission.
async function checkPieces(browser){
  const valid=[1,2,10,100], invalid=['0','-1','1.5',''];
  const formatted=kg=>kg.toLocaleString('en-IN',{maximumFractionDigits:3,minimumFractionDigits:3});
  const viewports=[
    {viewport:{width:1440,height:1000}},
    {viewport:{width:375,height:812},isMobile:true,hasTouch:true}
  ];
  for(const filename of ['index.html','OpenMetalCalc.html']){
    for(const options of viewports){
      const p=await browser.newPage(options);
      try{
        const errors=[];p.on('pageerror',e=>errors.push(e.message));
        await p.goto(pathToFileURL(path.resolve(__dirname,'..',filename)).href);
        await p.evaluate(()=>{
          window.calcSubmissions=0;
          document.querySelector('#calc').addEventListener('submit',()=>window.calcSubmissions++);
        });
        const tabs=await p.getByRole('tab').allTextContents();
        assert.equal(tabs.length,11);
        assert.deepEqual(await p.locator('#tabs .product-name').allTextContents(),['Pipes / tubes','Butt-weld fittings','Forged fittings','Flanges','Plates / sheets','Rods / bars']);
        assert.equal(await p.getByRole('group',{name:'Forged fittings'}).getByRole('tab').count(),0);
        assert.match(await p.getByRole('group',{name:'Flanges'}).innerText(),/WNRF, BLRF, SORF/);
        assert.doesNotMatch(await p.locator('#tabs').innerText(),/tongue|groove/i);
        await p.getByRole('tab',{name:'Square bar',exact:true}).click();
        assert.equal(await p.locator('#mainValue').innerText(),'19.750 kg');
        await p.getByRole('tab',{name:'Rectangular bar',exact:true}).click();
        assert.equal(await p.locator('#mainValue').innerText(),'9.875 kg');
        for(const name of tabs){
          await p.getByRole('tab',{name,exact:true}).click();
          const pieces=p.locator('#f_pieces');
          const calculate=p.getByRole('button',{name:'Calculate',exact:true});
          const add=p.getByRole('button',{name:'Add to list'});
          const context=filename+' '+options.viewport.width+' '+name;
          const massPerPiece=await p.evaluate(()=>last.total);
          assert.ok(massPerPiece>0,context+' default mass');
          let count=0;
          for(const quantity of valid){
            await pieces.fill(String(quantity));
            assert.equal(await pieces.evaluate(el=>el.validity.stepMismatch),false,context+' step mismatch at '+quantity);
            assert.equal(await p.locator('#calc').evaluate(el=>el.checkValidity()),true,context+' form validity at '+quantity);
            const before=await p.evaluate(()=>window.calcSubmissions);
            await calculate.click();
            assert.equal(await p.evaluate(()=>window.calcSubmissions),before+1,context+' Calculate submits');
            const expected=formatted(massPerPiece*quantity);
            assert.equal(await p.locator('#mainValue').innerText(),expected+' kg',context+' calculated total');
            await add.click();
            ++count;
            const row=p.locator('#bomRows tr').last().locator('td');
            assert.equal(await p.locator('#bomRows tr').count(),count);
            assert.equal(await row.nth(3).innerText(),String(quantity),context+' list quantity');
            assert.equal(await row.nth(4).innerText(),expected,context+' list mass');
          }
          assert.equal(await p.locator('#bomCount').innerText(),'4 lines · 113 pieces');
          assert.equal(await p.locator('#bomTotal').innerText(),formatted(massPerPiece*113)+' kg');
          for(const quantity of invalid){
            await pieces.fill(quantity);
            assert.equal(await pieces.evaluate(el=>el.checkValidity()),false,context+' invalid quantity '+JSON.stringify(quantity));
            const before=await p.evaluate(()=>window.calcSubmissions);
            await calculate.click();
            assert.equal(await p.evaluate(()=>window.calcSubmissions),before,context+' invalid submit blocked');
            assert.equal(await p.locator('#mainValue').innerText(),'—');
            await add.click();
            assert.equal(await p.locator('#bomRows tr').count(),count,context+' invalid list insertion blocked');
          }
          await p.getByRole('button',{name:'Clear list'}).click();
        }
        // Other numeric fields retain decimal support; bolt holes retain zero.
        await p.getByRole('tab',{name:'Plate / flat stock'}).click();
        await p.locator('#f_w').fill('1234');
        await p.locator('#f_l').fill('876');
        await p.locator('#f_t').fill('4.5');
        const customPlateMass=1234*876*4.5*7.9/1e6;
        assert.equal(await p.locator('#mainValue').innerText(),formatted(customPlateMass)+' kg');
        await p.locator('#reset').click();
        const grid=p.locator('#cutResult');
        assert.match(await grid.innerText(),/12 blanks/);
        await p.locator('#cutRotation').selectOption('allow');
        assert.match(await grid.innerText(),/15 blanks.*90°/);
        assert.match(await grid.innerText(),/7\.900 kg/);
        await p.locator('#cutGap').fill('-1');
        assert.doesNotMatch(await grid.innerText(),/blanks/);
        assert.match(await grid.innerText(),/non-negative/);
        assert.equal(await p.locator('#mainValue').innerText(),'79.000 kg');
        assert.equal(await p.locator('#calc').evaluate(el=>el.checkValidity()),true);
        await p.locator('#cutGap').fill('0');
        await p.locator('#f_w').fill('200');
        assert.match(await grid.innerText(),/0 blanks/);
        await p.locator('#reset').click();
        assert.match(await grid.innerText(),/12 blanks/);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await p.locator('#f_w').fill('10.5');
        await p.locator('#density').fill('7.95');
        assert.equal(await p.locator('#calc').evaluate(el=>el.checkValidity()),true);
        await p.getByRole('tab',{name:'Ring / flat flange'}).click();
        assert.equal(await grid.isVisible(),false);
        await p.locator('#f_n').fill('0');
        assert.equal(await p.locator('#f_n').evaluate(el=>el.checkValidity()),true);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await p.getByRole('tab',{name:'Perforated sheet'}).click();
        assert.equal(await p.locator('#cut').isVisible(),false);
        for(const [id,value] of Object.entries({f_w:100,f_l:50,f_t:2,f_n:4,f_hole:10,f_pieces:3,density:8,rate:100}))
          await p.locator('#'+id).fill(String(value));
        assert.equal(await p.locator('#mainValue').innerText(),'0.225 kg');
        assert.match(await p.locator('#details').innerText(),/6\.283%/);
        assert.match(await p.locator('#warning').innerText(),/spacing and edge margins/);
        await p.locator('#addBOM').click();
        const line=p.locator('#bomRows tr td');
        assert.equal(await line.nth(4).innerText(),'0.225');
        assert.equal(await line.nth(5).innerText(),'22.49');
        assert.match(await line.nth(1).innerText(),/Holes per sheet: 4/);
        await p.locator('#f_n').fill('0');
        await p.locator('#f_hole').fill('0');
        assert.equal(await p.locator('#mainValue').innerText(),'0.240 kg');
        await p.locator('#f_n').fill('1');
        assert.equal(await p.locator('#mainValue').innerText(),'—');
        await p.locator('#addBOM').click();
        assert.equal(await p.locator('#bomRows tr').count(),1);
        await p.locator('#f_pieces').fill('9007199254740992');
        await p.locator('#f_hole').fill('10');
        assert.match(await p.locator('#error').innerText(),/Piece count/);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.deepEqual(errors,[]);
      }finally{await p.close();}
    }
  }
}

async function checkBOMGroups(p){
  const toggle=p.getByRole('checkbox',{name:'Group by material and shape'});
  const rows=p.locator('#bomRows tr');
  assert.equal(await toggle.isChecked(),false);
  await toggle.check();
  assert.equal(await rows.count(),0);
  assert.equal(await p.locator('#export').isDisabled(),true);
  await toggle.uncheck();
  await p.getByRole('tab',{name:'Plate / flat stock',exact:true}).click();
  await p.locator('#f_l').fill('1000');
  await p.locator('#f_t').fill('1');
  for(const [material,width,pieces,price] of [
    ['Carbon steel (typical)','1000','2','2'],['Aluminium (typical)','1000','4','0'],
    ['Carbon steel (typical)','500','3',''],['Custom density','1000','1','']
  ]){
    await p.locator('#material').selectOption({label:material});
    if(material==='Custom density')await p.locator('#density').fill('7.85');
    await p.locator('#f_w').fill(width);
    await p.locator('#f_pieces').fill(pieces);
    await p.locator('#rate').fill(price);
    await p.locator('#addBOM').click();
  }
  const original=await rows.allTextContents();
  assert.equal(original.length,4);
  async function csv(){
    const download=p.waitForEvent('download');
    await p.locator('#export').click();
    const file=await download;
    return readFile(await file.path(),'utf8');
  }
  const detailCSV=await csv();
  await toggle.check();
  assert.equal(await rows.count(),3);
  assert.deepEqual((await rows.nth(0).locator('td').allTextContents()).slice(1,6),
    ['Carbon steel (typical)','7.85','5','27.475','31.40 (1/2 lines priced)']);
  assert.equal(await rows.nth(1).locator('td').nth(5).textContent(),'0.00');
  assert.equal(await rows.nth(2).locator('td').nth(5).textContent(),'—');
  assert.equal(await p.locator('#bomTotal').innerText(),'Grand total · 46.125 kg');
  assert.equal(await p.locator('#bomCount').innerText(),'4 lines · 10 pieces');
  assert.match(await p.locator('#bomValue').innerText(),/31\.40 \(2\/4 lines priced/);
  assert.equal(await csv(),detailCSV);
  assert.equal(await rows.locator('button').count(),0);
  await toggle.uncheck();
  assert.deepEqual(await rows.allTextContents(),original);
  await rows.nth(2).locator('button').click();
  await toggle.check();
  assert.equal(await rows.nth(0).locator('td').nth(5).textContent(),'31.40');
  await p.locator('#clearBOM').click();
  assert.equal(await rows.count(),0);
  await toggle.uncheck();
}

// The list survives a reload only when asked to, and nothing overwrites a saved one before it is restored.
async function checkSavedList(browser){
  for(const filename of ['index.html','OpenMetalCalc.html']){
    const url=pathToFileURL(path.resolve(__dirname,'..',filename)).href;
    const context=await browser.newContext({viewport:{width:375,height:812}});
    const errors=[];context.on('weberror',e=>errors.push(e.error().message));
    try{
      const p=await context.newPage();
      const keep=p.locator('#keepBOM'),restore=p.locator('#restoreBOM'),remove=p.locator('#deleteSaved');
      const status=p.locator('#keepStatus'),rows=p.locator('#bomRows tr');
      const add=()=>p.locator('#addBOM').click();
      const saved=()=>p.evaluate(()=>localStorage.getItem('openmetalcalc.bom'));
      await p.goto(url);
      await add();
      assert.equal(await saved(),null,filename+' saves nothing unasked');
      await p.reload();
      assert.equal(await rows.count(),0);
      assert.equal(await restore.isVisible(),false);
      assert.equal(await remove.isVisible(),false);

      await keep.check();
      await add();await add();
      await p.reload();
      assert.equal(await rows.count(),0);
      assert.equal(await keep.isVisible(),false);
      assert.match(await status.innerText(),/2 lines/);
      const before=await saved();
      await p.locator('#f_pieces').fill('3');
      await add();
      assert.equal(await saved(),before,filename+' keeps the saved list until it is restored');
      await restore.click();
      assert.deepEqual(await rows.locator('td:nth-child(4)').allInnerTexts(),['1','1','3']);
      assert.equal(await keep.isChecked(),true);
      assert.equal(await p.evaluate(()=>document.activeElement.id),'keepBOM');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

      // A second tab that restores and changes the list stops the first from overwriting it.
      const other=await context.newPage();
      await other.goto(url);
      await other.locator('#restoreBOM').click();
      await other.locator('#addBOM').click();
      await status.filter({hasText:'Another tab'}).waitFor();
      await add();
      assert.equal(JSON.parse(await saved()).rows.length,4);

      // Not even an empty list from the other tab lets this one save again unasked.
      const empty='{"version":1,"rows":[]}',changed=()=>status.evaluate(e=>{e.textContent='waiting';});
      await p.locator('#clearBOM').click();
      await changed();
      await other.locator('#clearBOM').click();
      await p.waitForFunction(()=>document.querySelector('#keepStatus').textContent!=='waiting');
      assert.equal(await keep.isChecked(),false,filename+' stays paused after another tab empties the list');
      await add();
      assert.equal(await saved(),empty);
      await keep.check();
      await p.locator('#clearBOM').click();
      await changed();
      await other.evaluate(()=>{localStorage.removeItem('openmetalcalc.bom');localStorage.setItem('openmetalcalc.bom','{"version":1,"rows":[]}');});
      await status.filter({hasText:'Another tab'}).waitFor();
      assert.equal(await keep.isChecked(),false,filename+' pauses for an empty list too');
      await add();
      assert.equal(await saved(),empty);

      // The saved material decides the group of a restored line.
      await keep.check();
      await p.locator('#clearBOM').click();
      await p.locator('#material').selectOption({label:'Carbon steel (typical)'});
      await add();
      await p.reload();
      await restore.click();
      await p.locator('#groupBOM').check();
      assert.equal(await rows.locator('td:nth-child(2)').innerText(),'Carbon steel (typical)');
      await p.locator('#groupBOM').uncheck();

      // Lines that fit alone but not together leave the current list and the saved one alone.
      const large=pieces=>JSON.stringify({version:1,rows:[{shape:'Bar',dimensions:'',density:1,pieces,kg:1,value:null}]});
      await p.evaluate(value=>localStorage.setItem('openmetalcalc.bom',value),large(Number.MAX_SAFE_INTEGER));
      await p.reload();
      await add();
      await restore.click();
      assert.match(await status.innerText(),/totals/);
      assert.equal(await rows.count(),1);
      assert.equal(await saved(),large(Number.MAX_SAFE_INTEGER));
      assert.equal(await restore.isVisible(),true);
      await other.close();

      await p.reload();
      await remove.click();
      assert.equal(await saved(),null);
      assert.equal(await keep.isVisible(),true);
      assert.equal(await keep.isChecked(),false);

      // An empty list keeps the choice; clearing the box deletes the copy.
      await keep.check();
      await add();
      await p.locator('#clearBOM').click();
      await p.reload();
      assert.equal(await keep.isChecked(),true);
      await add();
      await keep.uncheck();
      assert.equal(await saved(),null);

      for(const text of ['{"version":2,"rows":[]}','{"version":1,"rows":[{"shape":"<img src=x onerror=alert(1)>"}]}']){
        await p.evaluate(value=>localStorage.setItem('openmetalcalc.bom',value),text);
        await p.reload();
        assert.match(await status.innerText(),/cannot be restored/);
        assert.equal(await restore.isVisible(),false);
        await add();
        assert.equal(await saved(),text);
        await remove.click();
      }

      const full=await context.newPage();
      await full.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError');};});
      await full.goto(url);
      await full.locator('#keepBOM').click();
      assert.match(await full.locator('#keepStatus').innerText(),/could not save/);
      assert.equal(await full.locator('#keepBOM').isChecked(),false);
      await full.close();

      // A copy that cannot be deleted is not reported as gone.
      const stuck=await context.newPage();
      await stuck.addInitScript(()=>{Storage.prototype.removeItem=()=>{throw new DOMException('blocked','SecurityError');};});
      await stuck.goto(url);
      await stuck.locator('#keepBOM').check();
      await stuck.locator('#addBOM').click();
      await stuck.locator('#keepBOM').click();
      const failed=async()=>{
        assert.match(await stuck.locator('#keepStatus').innerText(),/could not delete the saved list/);
        assert.equal(await stuck.locator('#deleteSaved').isVisible(),true);
        assert.equal(JSON.parse(await stuck.evaluate(()=>localStorage.getItem('openmetalcalc.bom'))).rows.length,1);
      };
      await failed();
      await stuck.locator('#addBOM').click();
      await stuck.locator('#deleteSaved').click();
      await failed();
      await stuck.reload();
      await stuck.locator('#deleteSaved').click();
      await failed();
      assert.equal(await stuck.locator('#restoreBOM').isVisible(),true);
      await stuck.evaluate(()=>localStorage.clear());
      await stuck.close();

      const blocked=await context.newPage();
      await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');}}));
      await blocked.goto(url);
      assert.equal(await blocked.locator('#keepBOM').isDisabled(),true);
      await blocked.locator('#addBOM').click();
      assert.equal(await blocked.locator('#bomRows tr').count(),1);
      assert.deepEqual(errors,[]);
    }finally{await context.close();}
  }
}

async function checkProject(browser){
  for(const filename of ['index.html','OpenMetalCalc.html']){
    const context=await browser.newContext({viewport:{width:375,height:812},acceptDownloads:true});
    try{
      const p=await context.newPage();
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.goto(pathToFileURL(path.resolve(__dirname,'..',filename)).href);
      const status=p.locator('#projectStatus'),rows=p.locator('#bomRows tr');
      const add=()=>p.getByRole('button',{name:'Add to list'}).click();
      const tab=name=>p.getByRole('tab',{name,exact:true}).click();
      const state=()=>p.evaluate(()=>[...document.querySelectorAll('#calc input, #calc select')].map(e=>e.id+'='+e.value).concat(
        document.querySelector('[role=tab][aria-selected=true]').textContent,document.querySelector('#mainValue').textContent,document.querySelector('#bomRows').innerText));
      const save=async()=>{
        const [file]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save project'}).click()]);
        assert.equal(file.suggestedFilename(),'openmetalcalc-project.json');
        return readFile(await file.path(),'utf8');
      };
      // Chooses a file with this text, and answers the question if the page asks one.
      const open=async(text,answer)=>{
        let asked=null;
        const dialog=d=>{asked=d.message();return answer?d.accept():d.dismiss();};
        p.on('dialog',dialog);
        await status.evaluate(e=>{e.textContent='waiting';});
        const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.getByRole('button',{name:'Open project'}).click()]);
        await chooser.setFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(text)});
        await p.waitForFunction(()=>document.querySelector('#projectStatus').textContent!=='waiting');
        p.off('dialog',dialog);
        return asked;
      };

      // Every shape comes back with the inputs, the material and the price it was saved with.
      const names=await p.getByRole('tab').allInnerTexts();
      for(const [i,name] of names.entries()){
        await tab(name);
        await p.locator('#f_pieces').fill(String(i+2));
        await p.locator('#material').selectOption({index:i%11});
        await p.locator('#rate').fill(i%2?'0':'12.5');
        if(name==='Pipe / tube'){await p.locator('#nb').selectOption('200');await p.locator('#schedule').selectOption('80S');}
        else if(i%2)await p.locator('#density').fill('7.123');
        await add();
        const before=await state(),text=await save();
        await tab(names[(i+1)%names.length]);
        await p.locator('#clearBOM').click();
        const elsewhere=await state();
        assert.match(await open(text,false),/^Replace /);
        assert.deepEqual(await state(),elsewhere,filename+' keeps everything when the answer is no');
        assert.match(await open(text,true),/^Replace /);
        assert.deepEqual(await state(),before,filename+' '+name);
      }
      await tab('Pipe / tube');
      await p.locator('#f_od').fill('61');
      const custom=await state(),good=await save();
      await tab('Round bar');
      await open(good,true);
      assert.deepEqual(await state(),custom);
      assert.equal(await p.locator('#schedule').isDisabled(),true);

      // Nothing changes, and nothing is asked, when the file has anything wrong with it.
      const change=f=>{const d=JSON.parse(good);f(d);return JSON.stringify(d);};
      for(const [text,why] of [
        ['{',/not valid JSON/],
        ['{"version":1,"rows":[]}',/not an OpenMetalCalc project/],
        [change(d=>{d.version=2;}),/unknown version/],
        [change(d=>{d.inputs.shape='constructor';}),/no such shape/],
        [change(d=>{delete d.inputs.fields.t;}),/Wall thickness \(mm\) is missing/],
        [change(d=>{d.inputs.fields.t=40;}),/half the outside diameter/],
        [change(d=>{d.inputs.fields.pieces=1.5;}),/whole number/],
        [change(d=>{d.rows[0].shape={};}),/Line 1 /],
        [' '.repeat(3e6+1),/larger than 3 MB/]
      ]){
        assert.equal(await open(text,true),null);
        assert.match(await status.innerText(),why);
        assert.deepEqual(await state(),custom);
      }

      // Text from the file is only shown as text, and the opened list is the one that is kept in the browser.
      await p.locator('#keepBOM').check();
      await open(change(d=>{d.rows=[{...d.rows[0],shape:'<img src=x onerror=alert(1)>'}];}),true);
      assert.equal(await rows.locator('td').first().innerText(),'<img src=x onerror=alert(1)>');
      assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('openmetalcalc.bom'))).rows.length,1);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

      // Inputs that cannot be calculated are not saved.
      await p.locator('#f_od').fill('');
      await p.getByRole('button',{name:'Save project'}).click();
      assert.match(await status.innerText(),/^The project was not saved\. Outer diameter/);
      assert.deepEqual(errors,[]);
    }finally{await context.close();}
  }
}

(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve(__dirname,'../OpenMetalCalc.html')).href);
    assert.equal(await p.locator('#f_od').inputValue(),'60.32');
    assert.match(await p.locator('#mainValue').innerText(),/kg/);
    await p.locator('#nb').selectOption('200');
    assert.equal(await p.locator('#f_od').inputValue(),'219.08');
    await p.getByRole('tab',{name:'Square / rectangular tube'}).click();
    assert.equal(await p.locator('#mainValue').innerText(),'44.240 kg');
    await p.getByRole('button',{name:'Add to list'}).click();
    assert.equal(await p.locator('#bomTotal').innerText(),'44.240 kg');
    await p.locator('#f_t').fill('75');
    assert.match(await p.locator('#error').innerText(),/half/);
    await p.getByRole('tab',{name:'Ring / flat flange'}).click();
    assert.match(await p.locator('#mainValue').innerText(),/kg/);
    await p.getByRole('tab',{name:'Pipe bend'}).click();
    assert.match(await p.locator('#mainValue').innerText(),/kg/);
    await p.getByRole('button',{name:'Add to list'}).click();
    assert.equal(await p.locator('#bomRows tr').count(),2);
    const downloadPromise=p.waitForEvent('download');
    await p.getByRole('button',{name:'Export CSV'}).click();
    const download=await downloadPromise;assert.equal(download.suggestedFilename(),'openmetalcalc-bom.csv');
    await p.getByRole('button',{name:'Remove Pipe bend line 2'}).click();
    assert.equal(await p.locator('#bomTotal').innerText(),'44.240 kg');
    await p.getByRole('button',{name:'Clear list'}).click();
    assert.equal(await p.locator('#bomRows tr').count(),0);
    await p.locator('summary').click();
    await p.locator('#mm').fill('50.8');
    assert.equal(await p.locator('#inches').inputValue(),'2');
    await p.setViewportSize({width:375,height:812});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    await p.getByRole('tab',{name:'Plate / flat stock',exact:true}).click();
    await p.locator('#f_w').fill('1250');await p.locator('#f_l').fill('2500');await p.locator('#f_t').fill('6');await p.locator('#material').selectOption('1');
    await p.locator('#availableMass').fill('320');
    assert.equal(await p.locator('#pieceCount').innerText(),'2 pieces');
    assert.equal(await p.locator('#pieceRemainder').innerText(),'20.000 kg remaining');
    await p.locator('#f_pieces').fill('4');assert.equal(await p.locator('#pieceCount').innerText(),'2 pieces');
    await p.locator('#density').fill('0');assert.equal(await p.locator('#pieceCount').innerText(),'—');
    assert.equal(await p.locator('#developer-demo video source').getAttribute('src'),'media/developer-demo.mp4');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await checkBOMGroups(p);
    assert.deepEqual(errors,[]);
    await checkPieces(browser);
    await checkTubeClearance(browser);
    await checkSavedList(browser);
    await checkProject(browser);
    console.log('Browser smoke tests passed (including Pieces on all shapes, both builds and viewports).');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
