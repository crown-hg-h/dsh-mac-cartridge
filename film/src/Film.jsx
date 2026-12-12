import React from 'react'
import {AbsoluteFill,useCurrentFrame} from 'remotion'
import {at,fill,clamp,p,out,mix,Light,Arc,Pad,Head,Icon,font} from './Design'
import {Frame,App,Home,tasks} from './Workspace'
const base={fontFamily:font,background:'#03050a',color:'#18191e',overflow:'hidden',WebkitFontSmoothing:'antialiased'}
const paint=(txt,gradient='linear-gradient(115deg,#1267df 5%,#464fe9 52%,#983bc9 90%)')=><span style={{background:gradient,WebkitBackgroundClip:'text',color:'transparent'}}>{txt}</span>
const note='AI 多步任务演示　·　需启用 Computer Use'
const row={display:'flex',alignItems:'center',justifyContent:'center'}

function Intro({t}){
 const enter=out(t,-8,23), fold=p(t,61,89),appear=out(t,19,48)
 const icons=['notes','safari','maps','freeform','wps','wechat','ths','image','mail','music']
 return <div style={{...fill}}>
  <Light t={t} dark/><Arc t={t} alpha={.74}/>
  <Head text={<>能让 {paint('AI','linear-gradient(97deg,#79eaff,#a497ff 66%,#efbbff)')} 直接操作 Mac 应用吗？</>} y={160-62*fold} size={101} enter={enter} color="#fff" alpha={1-p(t,63,78)}/>
  {icons.map((id,i)=>{
   const left=i<5,sign=left?-1:1,d=left?4-i:i-5
   const a=out(t,-11+d*2,15+d*2)
   const dist=104+d*156+121*appear+(1-a)*106
   const x=960+sign*dist*(1-fold)
   const y=516+15*d*d+32*Math.cos(t/23+i*.41)+56*fold
   const z=(193-d*23)*(.8+.2*a)*(1-.9*fold)
   return <Icon key={id} name={id} size={z} style={{...at(x-z/2,y-z/2,z,z),opacity:(.99-d*.13)*a*(1-fold),transform:'rotate('+(sign*(d*4+2))+'deg) scaleX('+Math.cos((d*9+18*(1-a))*Math.PI/180)+')'}}/>
  })}
  <Pad y={490+80*fold} size={mix(38,241,appear)*(1+.06*Math.sin(t*.06))} turn={-50*(1-appear)+7*fold} tilt={10-9*appear} shine={clamp((t-28)/35)} alpha={appear*(1-fold)}/>
  <Head text="DSH 卡带" y={718} size={72} enter={out(t,25,45)} color="#fff" alpha={1-p(t,63,77)}/>
 </div>
}
function Launch({t}){
 const up=out(t,76,101),focus=p(t,97,117),open=p(t,119,142),zoom=p(t,155,193),end=p(t,194,208)
 const s=1.04+.71*focus-.55*open+.074*zoom+.17*end
 const x=960+240*s*focus
 const y=609-369*focus+348*open+19*zoom+95*(1-up)
 return <div style={{...fill,opacity:p(t,76,91)}}>
   <Light dark t={t}/><Arc t={t} alpha={.74}/>
   <Frame s={s} x={x} y={y} ax={17*(1-up)+4*(focus-open)} r={25} crop={480*focus} alpha={1-end}>
    <Home t={t}/>
   </Frame>
   <div style={{...at(0,0,1920,348),background:'linear-gradient(#040713 19%,#040713dd 55%,transparent)',opacity:p(t,99,109)-p(t,130,145)}}/>
   <Head text="打开「所有应用」。" y={88} size={78} enter={out(t,80,96)} alpha={1-p(t,116,126)} color="white"/>
   <Head text="选好应用，给 AI 布置任务。" y={52} size={73} enter={out(t,134,146)} alpha={1-p(t,192,201)} color="white"/>
 </div>
}
// Replace a line at the same instant as its corresponding application state.
function Steps({task,t,h}) {
 const data=task.icon==='wps'?
  [[0,'先按单号，找出重复记录。'],[73,'按类别汇总，对照预算。'],[137,'设备超支 500 元。']]:
  task.icon==='ths'?[[0,'按涨幅和量比筛选。'],[105,'从 8 只里选出 2 只，看走势。']]:null
 if(!data)return <span style={{opacity:h,transform:'translateX('+(1-h)*40+'px)'}}>{task.line}</span>
 const n=data.findLastIndex(([at])=>t>=at)
 const [start,line]=data[Math.max(n,0)],next=data[n+1]?.[0]??300
 const a=n<1?h:out(t,start,start+10),b=p(t,next-9,next)
 if(n<0)return null
 return <span style={{opacity:a*(1-b),transform:'translateY('+((1-a)*18-b*13)+'px)'}}>{line}</span>
}
function Demo({task,t,index}){
 const {verb,line,tint,tint2,color,span}=task
 const a=out(t,-6,13),z=p(t,span-13,span-3),h=out(t,-1,18)
 const push=1-p(t,17,47),result=p(t,108,178)
 const s=1.102+push*[.46,.064,.25,.08][index]+.045*result
 // Slide the two application windows along the same track. Titles clear first.
 const enter=index===0?0:1-p(t,-12,10)
 const leave=index===3?0:p(t,span-12,span+10)
 const x=960-[320,5,166,22][index]*push+(index===0?174*(1-a):0)+2040*(enter-leave)
 const y=572+push*[134,11,86,17][index]+result*8+42*(1-a)
 const alpha=index===0?p(t,-11,-2):1
 return <div style={{...fill,opacity:alpha}}>
  <div style={{...fill,opacity:index===0?1:p(t,-11,7),background:'radial-gradient(ellipse 63% 62% at '+(8+result*13)+'% 90%,'+tint+',transparent),radial-gradient(ellipse 52% 61% at '+(99-result*10)+'% 84%,'+tint2+',transparent),linear-gradient(#fff 8%,#f0f2f6)'}}/>
  <Frame s={s} x={x} y={y} ax={(1-a)*4} ay={-3*(1-a)} alpha={(index===0?a:1)*(index===3?1-z:1)}>
   <App t={t} task={task}/>
  </Frame>
  <div style={{...at(0,0,1920,302),background:'linear-gradient(white 24%,#fffffffa 46%,transparent)',opacity:push*(index%2===0?1:0)*(1-enter)}}/>
  <div style={{...at(0,45+24*(1-h),1920,106),...row,gap:25,fontWeight:650,letterSpacing:-2.8,fontSize:69,opacity:p(t,-3,5)*(1-z)}}>
   <Icon name={task.icon} size={86} style={{transform:'rotate('+(-15*(1-h))+'deg) scale('+(.65+.35*h)+')'}}/>
   <span style={{color}}>{verb}</span>
   <span style={{width:2,height:63,margin:'0 6px',background:'#20273832'}}/>
   <Steps task={task} t={t} h={h}/>
  </div>
  <div style={{...at(0,919,1920,161),background:'linear-gradient(transparent,rgba(245,247,255,.96) 52%,#f5f7ff)',opacity:push*(index%2===0?1:0)*(1-enter)}}/>
  <Head text={note} size={28} y={1001} spacing={.5} color="#495064" alpha={p(t,1,10)*(1-z)} style={{fontWeight:480}}/>
 </div>
}
function Resolve({t}){
 const a=out(t,-9,26),show=out(t,7,32),fade=1-p(t,109,121),fold=p(t,0,29)
 return <div style={{...fill,opacity:p(t,-11,3)}}>
  <Light t={t} dark/><Arc t={t} alpha={a*.64}/>
  <div style={{...fill,opacity:fade}}>
   {tasks.map(({icon},i)=>{
    const k=i-1.5
    const d=182*(1-.66*fold)
    return <Icon name={icon} key={i} size={d} style={{...at(960+k*(1-fold)*264-d/2,328-d/2+Math.abs(k)*34,d,d),opacity:(1-fold)*a,transform:'rotate('+k*13*(1-fold)+'deg)'}}/>
   })}
   <Pad size={83+225*fold+9*p(t,33,116)} y={328} turn={65*(1-fold)} tilt={16*(1-fold)} shine={clamp((t-25)/56)} alpha={p(t,8,22)}/>
   <Head text="DSH 卡带" enter={show} y={483} size={109} color="#fff"/>
   <Head text={<>在 DeepSeek Harness 打开「卡带」，把复杂任务交给 {paint('AI。','linear-gradient(93deg,#93dcff,#dbb9ff)')}</>} enter={out(t,16,38)} y={672} size={50} spacing={-1} color="#eef0ff" style={{fontWeight:560}}/>
  </div>
 </div>
}
export function Film(){
 const t=useCurrentFrame()
 return <AbsoluteFill style={base}>
  <style>{'*{box-sizing:border-box}'}</style>
  {t<92&&<Intro t={t}/>}
  {t>=76&&t<214&&<Launch t={t}/>}
  {tasks.map((task,i)=>t>=task.start-12&&t<task.start+task.span+10?<Demo key={task.icon} index={i} task={task} t={t-task.start}/>:null)}
  {t>=1069&&<Resolve t={t-1080}/>}
 </AbsoluteFill>
}
export function Cover(){
 return <AbsoluteFill style={base}>
  <style>{'*{box-sizing:border-box}'}</style><Light t={0}/>
  <div style={{...at(0,37,1920,62),...row,gap:22,fontSize:47,fontWeight:650,letterSpacing:-1.5}}>
   <div style={{position:'relative',width:86,height:56}}><Pad x={42} y={26} size={80} shine={.38}/></div>DSH 卡带
  </div>
  <Head text={<>Mac 上的复杂任务，{paint('交给 AI。')}</>} y={115} size={84}/>
  <Frame x={960} y={590} s={1.016}><App t={184} task={tasks[0]}/></Frame>
  <div style={{...at(0,951,1920,85),...row,gap:86}}>
   {tasks.map(task=><div key={task.icon} style={{...row,fontSize:39,fontWeight:620,gap:13,letterSpacing:-1}}><Icon name={task.icon} size={64}/>{task.verb}</div>)}
  </div>
 </AbsoluteFill>
}
