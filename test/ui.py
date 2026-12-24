# Arayuz testi: sahte Android koprusuyle tum ekranlar (playwright gerekir)
from playwright.sync_api import sync_playwright
import pathlib,sys,json
src=pathlib.Path(__file__).resolve().parent.parent/'app/src/main/assets/www/index.html'
mock="""window.log=[];window.Android={hasIr:()=>true,send:s=>log.push(['send',s]),play:s=>log.push(['play',s]),stop:()=>{},haptic:()=>{},
keepScreenOn:()=>{},setGap:()=>{},sensitivity:()=>{},startAudio:s=>log.push(['audio',s]),schedule:s=>{log.push(['sch',s]);return true},cancel:()=>{}};"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':390,'height':800},has_touch=False);errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.add_init_script(mock);pg.goto(src.as_uri())
    shot=lambda n:(pg.wait_for_timeout(700),pg.screenshot(path=f'/home/claude/{n}.png'))
    tab=lambda t:pg.click(f'[data-t={t}]')
    pg.click('[data-col=red]');shot('s1')
    tab('modes');pg.click('[data-m=police] [data-run]');shot('s2')
    tab('custom')
    a=pg.locator('.handle').nth(0).bounding_box();c=pg.locator('.step').nth(1).bounding_box()
    before=pg.evaluate('cfg.steps.map(s=>s.c)')
    pg.mouse.move(a['x']+10,a['y']+10);pg.mouse.down();pg.mouse.move(a['x']+10,c['y']+c['height']*.8,steps=8);pg.mouse.up()
    print('surukle',before,'->',pg.evaluate('cfg.steps.map(s=>s.c)'))
    pg.click('#run');shot('s3');pg.fill('#sname','Deneme');pg.click('#ssave')
    tab('music');pg.click('#sys');pg.evaluate("onNativeLevel(1,.6,.3,'purple',1)");shot('s4')
    pg.set_input_files('#file','/home/claude/t.wav');pg.wait_for_function("document.querySelector('#info').textContent.includes('BPM')")
    print(pg.inner_text('#info'));pg.evaluate('log.length=0');pg.click('#mp3play');pg.wait_for_timeout(4500)
    print('mp3 sirasinda gonderim',pg.evaluate("log.filter(x=>x[0]==='send').length"))
    tab('time');pg.click('#sgo');pg.click('#oon');pg.click('#won');shot('s5')
    tab('settings');pg.click('#otest');pg.select_option('#rem','k44');shot('s6')
    print('zamanlamalar',[json.loads(x[1])['id'] for x in pg.evaluate("log.filter(x=>x[0]==='sch')")])
    print('HATALAR',errs);b.close()
