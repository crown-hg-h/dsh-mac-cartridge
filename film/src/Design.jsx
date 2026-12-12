import React from 'react'
import {Img,staticFile} from 'remotion'

export const abs={position:'absolute'},fill={...abs,inset:0}
export const font='-apple-system,BlinkMacSystemFont,"PingFang SC","Helvetica Neue",sans-serif'
export const clamp=x=>Math.min(1,Math.max(0,x))
export const ease=x=>{x=clamp(x);return x<.5?4*x*x*x:1-((-2*x+2)**3)/2}
export const p=(t,a,b)=>ease((t-a)/(b-a)),out=(t,a,b)=>1-(1-clamp((t-a)/(b-a)))**4
export const mix=(a,b,t)=>a+(b-a)*t
export function path(t,keys){
 for(let i=1;i<keys.length;i++){const [a,x]=keys[i-1],[b,y]=keys[i];if(t<=b)return mix(x,y,p(t,a,b))}
 return keys[keys.length-1][1]
}
export const at=(x,y,w,h)=>({...abs,left:x,top:y,width:w,height:h})
export function Icon({name,size=74,style}){return <Img src={staticFile(name+'.png')} style={{width:size,height:size,display:'block',...style}}/>}
export function Light({t=0,dark=false}){
 const x=Math.cos(t/130)*120
 return <div style={{...fill,overflow:'hidden',background:dark?'#02030a':'#f5f6fb'}}>
  <div style={{...at(-250,-140,2420,1430),transform:'translateX('+x+'px)',background:dark?
  'radial-gradient(ellipse 41% 40% at 67% 85%,#30267f 0%,#1b144760 60%,transparent),radial-gradient(ellipse 38% 43% at 29% 80%,#063a6e 0%,#091b3960 65%,transparent),linear-gradient(#010208 20%,#070919 80%)':
  'radial-gradient(ellipse 47% 65% at 25% 74%,#b2d4ff,transparent),radial-gradient(ellipse 46% 63% at 88% 80%,#d5c8fa,transparent),linear-gradient(#fff 15%,#eff1fa 80%)'}}/>
 </div>
}
export function Arc({t,alpha=1}){
 const d=Math.sin(t*.017)*22
 return <svg width="2200" height="1140" style={{...at(-140,0,2200,1140),opacity:alpha,transform:'translateY('+d+'px)'}} viewBox="0 0 2200 1140">
 <defs>
 <linearGradient id="r" x2="1" y2=".18"><stop stopColor="#0074f7" stopOpacity="0"/><stop offset=".2" stopColor="#52d6ff"/><stop offset=".37" stopColor="#375efe"/><stop offset=".62" stopColor="#9270ff"/><stop offset=".81" stopColor="#f5b5fa"/><stop offset="1" stopColor="#ff4cae" stopOpacity="0"/></linearGradient>
 </defs>
 {Array.from({length:29},(_,i)=><path key={i} d={'M-60 '+(635-i*10)+' C 470 '+(1340-i*14)+' 1240 '+(990+i*9)+' 1640 '+(699+i*7)+' S 2310 '+(530-i*10)+' 2500 340'} fill="none" stroke="url(#r)" opacity={i===0?.78:.26*(1-i/29)**1.8} strokeWidth={i===0?2:1.4}/>)}
 </svg>
}
export function Pad({x=960,y=390,size=250,turn=0,tilt=0,shine=.5,alpha=1,roll=0}){
 const w=308,h=188,r=66
 return <div style={{...at(x-w/2,y-h/2,w,h),opacity:alpha,transform:turn===0&&tilt===0?'scale('+size/w+')':'perspective(1450px) scale('+size/w+') rotateZ('+roll+'deg) rotateX('+tilt+'deg) rotateY('+turn+'deg)'}}>
   <div style={{...fill,borderRadius:r,boxShadow:'0 36px 92px #464dfb88,0 1px 72px #4ddfff55'}}/>
   {Array.from({length:10},(_,i)=><div key={i} style={{...fill,borderRadius:r,transform:'translate('+((i-10)*.028*turn)+'px,'+((10-i)*.68)+'px)',background:'linear-gradient(114deg,#b3f7ff 0%,#357ac6 22%,#12254c 38%,#212954 64%,#cb9aff 94%)',border:'1px solid #b7c6ff26'}}/>)}
   <div style={{...fill,borderRadius:r,overflow:'hidden',background:'radial-gradient(ellipse at 10% 0%,#c4fcff 0%,#3db3ff 19%,transparent 55%),radial-gradient(ellipse at 105% 105%,#ffb5e5 1%,#ae6dff 22%,transparent 59%),linear-gradient(155deg,#223df7 10%,#172dbe 70%,#6717ea)',boxShadow:'inset 0 2px 2px #fff,inset -1px -3px 3px #babcff,inset 0 -10px 19px #25168a99,inset 0 9px 20px #fff8,0 0 0 1.5px #e2f5ff'}}>
     <div style={{...at(-80,-100,480,190),transform:'rotate(-16deg)',background:'linear-gradient(#ffffff03,#ffffff45)',borderRadius:'100%'}}/>
     <div style={{...at(-210+shine*570,-60,148,300),transform:'rotate(27deg)',background:'linear-gradient(90deg,transparent,#ffffff54,transparent)'}}/>
     <div style={{...fill,borderRadius:r-2,border:'2px solid #ffffff85'}}/>
     <svg viewBox="0 0 308 188" style={fill}><g stroke="white" strokeWidth="19" strokeLinecap="round"><path d="M58 94h67M91.5 60.5v67"/></g><g fill="white"><circle cx="208" cy="78" r="15.6"/><circle cx="245" cy="110" r="15.6"/></g></svg>
   </div>
 </div>
}
export function Head({text,y=90,size=76,enter=1,alpha=1,color='#11121a',spacing=-3,style={}}){
 return <div style={{...at(0,y+(1-enter)*34,1920,undefined),textAlign:'center',color,letterSpacing:spacing,fontWeight:650,fontSize:size,lineHeight:1.25,opacity:alpha*enter,whiteSpace:'nowrap',...style}}>{text}</div>
}
export function Cursor({x,y,t,tap,scale=1,alpha=1}){
 const k=clamp((t-tap)/17)
 const hit=1-.18*(p(t,tap-3,tap)-p(t,tap,tap+5))
 return <div style={{...at(x,y,44,54),pointerEvents:'none',opacity:alpha,transformOrigin:'0 0',transform:'scale('+scale*hit+')'}}>
   <div style={{...at(-47,-47,94,94),transform:'scale('+(k+.18)+')',opacity:(k>0?1:0)*(1-k),borderRadius:90,border:'3px solid #5288ff',background:'#71a6ff44'}}/>
   <svg width="37" height="47" viewBox="0 0 37 47" style={{filter:'drop-shadow(0 3px 4px #05091666)'}}><path d="M2 2L3 38L12 29L19.5 44L26 41L19 26L33 25Z" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" fill="#121316"/></svg>
 </div>
}
