const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const BASE=process.env.SPILL_TEST_URL||'http://127.0.0.1:4173';
const captures='kakefall-captures';
const palette=['#63b9ff','#a98bff','#ffb347','#ffe169','#72d6a8','#ed91dc','#ff6b8a'];
const shapes=['I','J','L','O','S','T','Z'];
async function boardRows(page){
  return page.locator('#board').evaluate((canvas,{palette,shapes})=>{
    const ctx=canvas.getContext('2d');
    return Array.from({length:20},(_,y)=>Array.from({length:10},(_,x)=>{
      const rgba=ctx.getImageData(x*30+15,y*30+12,1,1).data;
      const hex='#'+[...rgba].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
      return shapes[palette.indexOf(hex)]||'.';
    }).join(''));
  },{palette,shapes});
}
async function assertFits(page,viewport){
  for(const selector of ['#board','#left','#right','#rotate','#hold-btn','#drop','#home','#pause']){
    const b=await page.locator(selector).boundingBox();
    expect(b).not.toBeNull();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x+b.width).toBeLessThanOrEqual(viewport.width+1);
    expect(b.y+b.height).toBeLessThanOrEqual(viewport.height+1);
    if(selector==='#board')expect(b.width/b.height).toBeCloseTo(.5,1);
  }
  expect(await page.locator(".stats .label").evaluateAll(labels=>labels.every(l=>l.scrollWidth<=l.clientWidth+1))).toBe(true);
}
for(const mode of [
  {name:'portrait',viewport:{width:393,height:740},root:'/'},
  {name:'landscape',viewport:{width:740,height:393},root:'/v2/'}
]){
  test('Kakefall '+mode.name+' — real taps clear only full rows, top-out, restart and home',async({browser})=>{
    const context=await browser.newContext({viewport:mode.viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    // Same fixed seven-bag order for both viewports; the game still receives real tap input.
    await context.addInitScript(()=>{Math.random=()=>.999999;});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>{if(page.url().includes('/cake/'))errors.push(e.message);});
    await page.goto(BASE+mode.root);
    await expect(page.locator('#card-cake')).toBeAttached();
    await page.locator('#card-cake').tap();
    await expect(page).toHaveURL(BASE+mode.root+'cake/');
    await expect(page.locator('#lines')).toHaveText('0');
    await assertFits(page,mode.viewport);
    // Z, T, S, O, L: place five pieces to complete one row.
    const taps=[-3,2,0,-2,4];
    for(let i=0;i<taps.length;i++){
      const x=taps[i];for(let j=0;j<Math.abs(x);j++)await page.locator(x<0?'#left':'#right').tap();
      await page.locator('#drop').tap();
      if(i<4){
        await expect(page.locator('#lines')).toHaveText('0');
        const rows=await boardRows(page);
        expect(rows.slice(10).join('').replaceAll('.','').length).toBe((i+1)*4);
      }
    }
    await expect(page.locator('#lines')).toHaveText('1');
    const rows=await boardRows(page);
    expect(rows[18]).toBe('..OO.....L');
    expect(rows[19]).toBe('.ZZSSTTT..');
    expect(rows.slice(10).join('').replaceAll('.','').length).toBe(10);
    fs.mkdirSync(captures,{recursive:true});
    await page.screenshot({path:captures+'/'+mode.name+'-clear.png'});
    // Pause freezes canvas and inputs; resume, rotate and hold still work.
    await page.locator('#pause').tap();await expect(page.locator('#overlay-title')).toHaveText('Pause');
    const paused=await page.locator('#board').evaluate(c=>c.toDataURL());
    await page.waitForTimeout(850);
    expect(await page.locator('#board').evaluate(c=>c.toDataURL())).toBe(paused);
    await page.locator('#overlay-button').tap();
    await expect(page.locator('#overlay')).toBeHidden();
    await page.locator('#rotate').tap();
    await page.locator('#hold-btn').tap();
    await expect(page.locator('#hold-btn')).toBeDisabled();
    await page.locator('#drop').tap();
    // Keep dropping in the middle until spawn is blocked.
    for(let i=0;i<35&&await page.locator('#overlay').isHidden();i++)await page.locator('#drop').tap();
    await expect(page.locator('#overlay-title')).toHaveText('Spill slutt!');
    await expect(page.locator('#overlay-text')).toContainText('Brettet er fullt.');
    await expect(page.locator('#overlay-button')).toBeVisible();
    await expect(page.locator('#drop')).toBeDisabled();
    expect(await page.locator('#board').evaluate(c=>c.toDataURL())).not.toBe(paused);
    const ended=await page.locator('#board').evaluate(c=>c.toDataURL());
    await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowDown');
    expect(await page.locator('#board').evaluate(c=>c.toDataURL())).toBe(ended);
    const button=await page.locator('#overlay-button').boundingBox();
    expect(button.y+button.height).toBeLessThanOrEqual(mode.viewport.height);
    await page.screenshot({path:captures+'/'+mode.name+'-end.png'});
    await page.locator('#overlay-button').tap();await expect(page.locator('#overlay')).toBeHidden();
    await expect(page.locator('#lines')).toHaveText('0');await expect(page.locator('#score')).toHaveText('0');
    expect((await boardRows(page)).slice(10).join('').replaceAll('.','')).toBe('');
    await expect(page.locator('#drop')).toBeEnabled();
    await page.locator('#home').tap();await expect(page).toHaveURL(BASE+mode.root);
    await expect(page.locator('#card-cake')).toBeVisible();
    await expect(page.locator('#card-tower-defense')).toBeAttached();
    expect(errors).toEqual([]);await context.close();
  });
}
