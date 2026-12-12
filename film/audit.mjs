import {bundle} from '@remotion/bundler'
import {openBrowser,selectComposition,renderStill} from '@remotion/renderer'
import fs from 'node:fs'
import path from 'node:path'
const url=await bundle({entryPoint:path.resolve('src/index.jsx'),publicDir:path.resolve('public')})
const c='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browserExecutable=fs.existsSync(c)?c:undefined
const browser=await openBrowser('chrome',{browserExecutable,chromiumOptions:{flags:{"disable-gpu":true,"disable-gpu-compositing":true,"disable-gpu-rasterization":true,"run-all-compositor-stages-before-draw":true}}})
const options={serveUrl:url,puppeteerInstance:browser,browserExecutable}
const composition=await selectComposition({...options,id:'Cartridge'})
const frames=process.argv.slice(2).map(Number)
const group=frames.length?frames:[36,98,106,118,144,191,204,215,231,284,375,413,427,471,497,524,570,603,642,664,704,783,826,851,884,940,972,1017,1054,1074,1114,1156]
fs.mkdirSync('build/review',{recursive:true})
async function run(){
 for(;;){
  const f=group.shift();if(f===undefined) return
  await renderStill({...options,composition,frame:f,output:'build/review/'+String(f).padStart(4,'0')+'.png',scale:2/3})
  console.log(f)
 }
}
try{await Promise.all([run(),run(),run()]);const cover=await selectComposition({...options,id:'Cover'});await renderStill({...options,composition:cover,output:'build/cover.png',frame:0})}finally{await browser.close({silent:true})}
