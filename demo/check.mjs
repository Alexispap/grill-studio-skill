import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const browser=await chromium.launch({channel:'chrome'});
try {
  for (const [width,height] of [[1280,720],[1440,900],[390,844],[320,640],[768,1024]]) {
    const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600,colorScheme:width===768?'dark':'light'});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
    await page.goto(pathToFileURL(resolve('pages/index.html')).href);
    await page.evaluate(()=>document.fonts.ready);
    const click=async selector=>{
      await page.locator(selector).click();
      if(process.env.TRACE)console.log(width,selector,(await page.locator('#dock').innerText()).slice(0,200).replaceAll('\n',' '));
    };
    const check=async text=>assert.ok((await page.locator('body').innerText()).includes(text),text);
    const checkWidth=async()=>assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
    const shot=async label=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/v2'+width+label+'.jpg',quality:90})};
    await checkWidth();
    await shot('open');
    if(width>=1060){
      const x=async selector=>(await page.locator(selector).boundingBox()).x;
      assert.ok(await x('.folio-project') < await x('.frage') && await x('.frage') < await x('.product'));
    }
    await click('.variants');
    assert.equal(await page.locator('.alternatives article').count(),2);
    const cards=page.locator('.alternatives article');
    assert.ok((await cards.first().innerText()).includes('Book my spot'));
    assert.ok((await cards.last().innerText()).includes('Send request'));
    const a=await cards.first().boundingBox(), b=await cards.last().boundingBox();
    assert.ok(width<600 ? b.y>=a.y+a.height : b.x>=a.x+a.width);
    await shot('compare');
    await click('.alternatives article:last-child .primary');
    await check('Send request');
    assert.equal(await page.locator('.bestaetigen').evaluate(el=>el===document.activeElement),true);
    await click('.variants');
    assert.equal(await cards.last().getAttribute('data-current'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-option=b]').getAttribute('aria-pressed'),'true');
    await click('.try-flow');
    await click('.play-actions button:nth-of-type(2)');
    await check('Do not book twice');
    await click('.play-actions .primary');
    await click('.play-actions .primary');
    await check('The team checks each request first.');
    await page.keyboard.press('Escape');
    await click('[data-option=b]');
    await check('Send request');
    await click('#sprache');
    await check('Anfrage senden');
    await shot('de');
    await click('#sprache');
    await click('[data-option=a]');
    await check('Book my spot');
    await click('[data-option=b]');
    await checkWidth();
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/pin'+width+'.jpg',quality:90});
    await click('.bestaetigen');
    await page.getByText('How long is one appointment?').waitFor();
    await click('[data-option=b]');
    await check('10:00 – 11:00');
    await click('.bestaetigen');
    await page.getByText('How should guests contribute?').waitFor();
    await click('[data-option=b]');
    await check('€10 per visit');
    await click('.bestaetigen');
    await page.getByText('What if the team declines?').waitFor();
    await click('[data-option=a]');
    await click('.bestaetigen');
    await page.getByText('Your booking flow').waitFor();
    await shot('end');
    await click('[aria-label=Undo]');
    await check('What if the team declines?');
    await click('[aria-label=Redo]');
    await check('Your booking flow');
    await checkWidth();
    await page.locator('.edit-answer').first().click();
    await click('[data-option=a]');
    await click('.bestaetigen');
    await page.getByText('Your booking flow').waitFor();
    await check('Book my spot');
    await check('€10 per visit');
    await page.getByText('Start over').click();
    await check('Who confirms the booking?');
    await check('Pay what you can');
    assert.equal(await page.locator('.punkt').count(),3);
    await click('.tools button[aria-pressed]');
    assert.equal(await page.locator('.gliederung').isVisible(),false);
    await click('.tools button[aria-pressed]');
    const choose=async option=>{
      await click('[data-option='+option+']');
      await click('.bestaetigen');
      await page.waitForTimeout(360);
    };
    for(const scene of ['fit','team']){
      await page.selectOption('.tools select',scene);
      await shot(scene);
      await choose('b');
      if(scene==='team'){
        await choose('b');
        await check('Editors need a private invitation.');
        assert.equal(await page.locator('.edit-answer').count(),0);
      }
      await choose('a');
      await choose('b');
      await choose('a');
      assert.equal(await page.locator('.edit-answer').count(),4);
      await shot(scene+'end');
      await checkWidth();
    }
    assert.deepEqual(errors,[]);
    console.log(width,'ok');
    await page.close();
  }
} finally { await browser.close(); }
