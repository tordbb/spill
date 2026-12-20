const {test, expect}=require('@playwright/test');
const fs=require('node:fs');
const BASE=process.env.SPILL_TEST_URL||'http://127.0.0.1:4173';
const captures='tower-defense-captures';
async function tapTile(page,x,y){
  const box=await page.locator('#board').boundingBox();
  await page.touchscreen.tap(box.x+(x+.5)*box.width/9,box.y+(y+.5)*box.height/12);
}
async function assertFits(page,viewport){
  const canvas=await page.locator('#board').boundingBox(),toolbar=await page.locator('.toolbar').boundingBox();
  expect(canvas).not.toBeNull();expect(canvas.width/canvas.height).toBeCloseTo(.75,1);
  expect(canvas.x).toBeGreaterThanOrEqual(0);
  expect(canvas.x+canvas.width).toBeLessThanOrEqual(viewport.width+1);
  expect(canvas.y+canvas.height).toBeLessThanOrEqual(viewport.height+1);
  expect(toolbar.y+toolbar.height).toBeLessThanOrEqual(viewport.height+1);
  const hudFits=await page.locator('.hud').evaluate(hud=>{
    const bounds=hud.getBoundingClientRect();
    const items=[...hud.children];
    return items.every((item,i)=>{
      const rect=item.getBoundingClientRect();
      return rect.left>=bounds.left && rect.right<=bounds.right &&
        item.scrollWidth<=item.clientWidth+1 &&
        (!i || items[i-1].getBoundingClientRect().right<=rect.left+1);
    });
  });
  expect(hudFits).toBe(true);
}
for (const mode of [
  {name:'portrait',viewport:{width:393,height:740},root:'/'},
  {name:'landscape',viewport:{width:740,height:393},root:'/v2/'}
]){
  test('Tower Defense '+mode.name+' — launcher, controls, and navigation',async({browser})=>{
    const context=await browser.newContext({viewport:mode.viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>{if(page.url().includes('/tower-defense/'))errors.push(e.message)});
    await page.goto(BASE+mode.root);
    await expect(page.locator('#card-tower-defense')).toBeAttached();
    await expect(page.locator('#card-cave')).toBeAttached();
    await expect(page.locator('#card-cake')).toBeAttached();
    await page.locator('#card-tower-defense').tap();
    await expect(page).toHaveURL(BASE+mode.root+'tower-defense/');
    await expect(page.locator('#wave')).toHaveAttribute('aria-label',/Wave 0 of 10/);
    await assertFits(page,mode.viewport);
    await page.locator('#level').tap();
    await expect(page.locator('[data-map="1"]')).toBeEnabled();
    await expect(page.locator('[data-map="2"]')).toBeDisabled();
    await expect(page.locator('[data-map="5"]')).toBeDisabled();
    await page.locator('#closeMap').tap();
    await page.locator('[data-type="cannon"]').tap();
    await tapTile(page,4,0);await expect(page.locator('#money')).toHaveAttribute('aria-label','165 credits');
    await tapTile(page,5,0);await expect(page.locator('#money')).toHaveAttribute('aria-label','95 credits');
    await page.locator('#undo').tap();await expect(page.locator('#money')).toHaveAttribute('aria-label','165 credits');
    await expect(page.locator('#undo')).toBeDisabled();
    await tapTile(page,4,0);await expect(page.locator('#towerActions')).toBeVisible();
    await page.locator('#upgradeAction').tap();
    await expect(page.locator('#money')).toHaveAttribute('aria-label','75 credits');
    await page.locator('#sellAction').tap();await expect(page.locator('#towerActions')).toBeHidden();
    await page.locator('[data-type="frost"]').tap();await tapTile(page,4,3);
    await page.locator('#start').tap();await expect(page.locator('#wave')).toHaveAttribute('aria-label',/Wave 1 of 10/);
    await page.locator('#pause').tap();await expect(page.locator('#pause')).toHaveAttribute('aria-label','Resume game');
    fs.mkdirSync(captures,{recursive:true});await page.screenshot({path:captures+'/'+mode.name+'.png'});
    await page.locator('#homeLink').tap();await expect(page).toHaveURL(BASE+mode.root);
    await expect(page.locator('#home')).toBeVisible();
    await page.locator('#card-cave').tap();await expect(page).toHaveURL(BASE+mode.root+'cave/');
    await page.locator('#cave-home').tap();await expect(page).toHaveURL(BASE+mode.root);
    expect(errors).toEqual([]);
    await context.close();
  });
}
test('Unlocked maps render different routes and reject missing tiles',async({browser})=>{
  const context=await browser.newContext({viewport:{width:393,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.addInitScript(()=>localStorage.setItem('spill.tenLives.progress.v1',JSON.stringify({unlocked:5,current:2})));
  const page=await context.newPage();
  await page.goto(BASE+'/tower-defense/');
  await expect(page.locator('#level')).toHaveAttribute('aria-label',/Map 2 of 5: River Bend/);
  await assertFits(page,{width:393,height:740});
  await page.locator('[data-type="cannon"]').tap();
  await tapTile(page,4,3);await expect(page.locator('#money')).toHaveAttribute('aria-label','350 credits');
  await expect(page.locator('#toast')).toHaveText('Cannot build on missing tiles.');
  await tapTile(page,3,3);await expect(page.locator('#money')).toHaveAttribute('aria-label','280 credits');
  await page.locator('#undo').tap();
  await page.locator('#level').tap();
  await expect(page.locator('[data-map="5"]')).toBeEnabled();
  await page.locator('[data-map="5"]').tap();
  await expect(page.locator('#level')).toHaveAttribute('aria-label',/Map 5 of 5: The Fortress/);
  await expect(page.locator('#money')).toHaveAttribute('aria-label','500 credits');
  await page.locator('[data-type="mortar"]').tap();
  await tapTile(page,4,2);await expect(page.locator('#toast')).toHaveText('Cannot build on missing tiles.');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('spill.tenLives.progress.v1')).current)).toBe(5);
  fs.mkdirSync(captures,{recursive:true});await page.screenshot({path:captures+'/fortress.png'});
  await page.locator('#homeLink').tap();await expect(page).toHaveURL(BASE+'/');
  await context.close();
});

for(const mode of [
  {name:'portrait',viewport:{width:393,height:740},root:'/'},
  {name:'landscape',viewport:{width:740,height:393},root:'/v2/'}
]){
  test('Tower Defense '+mode.name+' — Frost shows current slowdown and damage towers show the last wave',async({browser})=>{
    const context=await browser.newContext({viewport:mode.viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(BASE+mode.root+'tower-defense/');
    await page.locator('[data-type="frost"]').tap();await tapTile(page,2,0);
    await page.locator('[data-type="cannon"]').tap();await tapTile(page,3,0);await tapTile(page,4,0);
    await tapTile(page,2,0);
    await expect(page.locator('#towerActions')).toBeVisible();
    await expect(page.locator('#towerPerformance')).toBeVisible();
    await expect(page.locator('#performanceWave')).toHaveText('Lv 1');
    await expect(page.locator('#performanceValue')).toHaveText('❄️ −47%');
    await page.locator('[data-speed="3"]').tap();
    await page.locator('#start').tap();
    await expect(page.locator('#start')).toHaveAttribute('aria-label','Start wave 2',{timeout:20000});
    // Frost always reports its theoretical slowdown, independent of the wave.
    await expect(page.locator('#performanceWave')).toHaveText('Lv 1');
    await expect(page.locator('#towerPerformance')).toHaveAttribute('aria-label','Frost level 1: 47% speed reduction within its zone');
    await expect(page.locator('#performanceValue')).toHaveText('❄️ −47%');
    const popup=await page.locator('#towerActions').boundingBox(),map=await page.locator('#board').boundingBox();
    const perf=await page.locator('#towerPerformance').boundingBox(),upgrade=await page.locator('#upgradeAction').boundingBox();
    expect(perf.y+perf.height).toBeLessThanOrEqual(upgrade.y);
    expect(popup.x).toBeGreaterThanOrEqual(map.x);expect(popup.y).toBeGreaterThanOrEqual(map.y);
    expect(popup.x+popup.width).toBeLessThanOrEqual(map.x+map.width);
    expect(popup.y+popup.height).toBeLessThanOrEqual(map.y+map.height);
    fs.mkdirSync(captures,{recursive:true});await page.screenshot({path:captures+'/'+mode.name+'-frost-performance.png'});
    await tapTile(page,3,0);await expect(page.locator('#performanceWave')).toHaveText('🌊 1');await expect(page.locator('#performanceValue')).toHaveText('💥 341');
    await tapTile(page,4,0);await expect(page.locator('#performanceValue')).toHaveText('💥 99');
    await page.screenshot({path:captures+'/'+mode.name+'-damage-performance.png'});
    // New towers do not inherit a previous wave's stats. Upgrade frost immediately.
    await tapTile(page,2,0);await page.locator('#upgradeAction').tap();
    await expect(page.locator('#performanceWave')).toHaveText('Lv 2');
    await expect(page.locator('#performanceValue')).toHaveText('❄️ −54.5%');
    await page.screenshot({path:captures+'/'+mode.name+'-upgraded-frost.png'});
    // Sell both old damage towers to afford another damage tower.
    await tapTile(page,3,0);await page.locator('#sellAction').tap();
    await tapTile(page,4,0);await page.locator('#sellAction').tap();
    await page.locator('[data-type="cannon"]').tap();await tapTile(page,5,0);await tapTile(page,5,0);
    await expect(page.locator('#towerPerformance')).toBeHidden();
    await tapTile(page,2,0);await expect(page.locator('#performanceValue')).toHaveText('❄️ −54.5%');
    await page.locator('#start').tap();
    await expect(page.locator('#start')).toHaveAttribute('aria-label','Wave 2 running');
    await expect(page.locator('#performanceWave')).toHaveText('Lv 2');
    await expect(page.locator('#performanceValue')).toHaveText('❄️ −54.5%');
    await page.locator('#pause').tap();
    await page.locator('#homeLink').tap();await expect(page).toHaveURL(BASE+mode.root);
    expect(errors).toEqual([]);await context.close();
  });
}
