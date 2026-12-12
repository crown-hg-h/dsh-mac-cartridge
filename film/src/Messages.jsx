import React from 'react'
import {at,p,clamp,Cursor,path} from './Design'
import {Draw} from './Draw'

const flex={display:'flex',alignItems:'center'}
function Avatar({x,y,s=48,sun=false}){
 return <svg width={s} height={s} style={{...at(x,y,s,s),borderRadius:s*.19}} viewBox="0 0 60 60">
  <rect width="60" height="60" fill={sun?'#ffcb95':'#91ceeb'}/><circle cx="40" cy="18" r="10" fill={sun?'#fff6d7':'#f6fbff'}/>
  <path d="M-5 48L15 16L42 49L54 31L70 57V70H-5Z" fill={sun?'#dd644c':'#286a93'}/><path d="M-2 41Q14 51 34 39T69 36V62H-2" fill={sun?'#7e3861':'#123953'}/>
 </svg>
}
function Question({y,text,select}){
 return <><Avatar x={319} y={y} sun/>
  <div style={{...at(387,y),borderRadius:10,padding:'9px 17px',background:'#fff',fontSize:25,lineHeight:'35px',boxShadow:'0 1px 2px #0001'}}>
    <div style={{...at(-5,17,12,12),transform:'rotate(45deg)',background:'white'}}/>
    <span style={{background:'linear-gradient(90deg,#cde3ff '+select*100+'%,transparent '+select*100+'%)'}}>{text}</span>
  </div></>
}
export function Messages({t}){
 const message='在灯塔草坪见！19:00 入场，19:30 开始，咱们早点去～'
 const draft=message.slice(0,Math.floor(clamp((t-87)/49)*message.length))
 const height=163
 const x=path(t,[[0,593],[35,593],[49,441],[64,556],[77,650],[85,363],[100,361]])
 const y=path(t,[[0,289],[35,289],[49,275],[64,349],[77,358],[85,511],[100,511]])
 return <div style={{...at(0,0,1056,602),color:'#19191b',background:'#f4f4f4'}}>
  <div style={{...at(0,0,73,602),background:'#e2e3e5'}}>
   {['#ff5e57','#febc2e','#28c840'].map((background,i)=><span key={i} style={{...at(10+i*20,16,13,13),borderRadius:10,background}}/>)}
   <Avatar x={15} y={58} s={44}/>
   <svg width="74" height="467" style={at(0,124)} stroke="#696c70" strokeWidth="2.2" fill="none"><path d="M21 20Q21 7 37 7Q52 7 52 20Q52 33 37 33L32 32L24 36L26 29Q21 25 21 20" fill="#09b959" stroke="none"/><circle cx="37" cy="75" r="9"/><path d="M21 100Q22 87 37 87Q52 87 53 100M22 137H34L39 142H52V162H22ZM23 434H50M23 443H50M23 452H50"/><circle cx="37" cy="211" r="14"/><path d="M29 218L33 207L45 204L41 215Z"/></svg>
  </div>
  <div style={{...at(73,0,220,602),background:'#f9f9f9',borderRight:'1px solid #dededf'}}>
   <div style={{...at(13,17,151,36),background:'#eee',color:'#777',borderRadius:8,lineHeight:'36px',paddingLeft:14,fontSize:17}}>搜索</div>
   <div style={{...at(171,17,35,36),borderRadius:7,textAlign:'center',background:'#eee',fontSize:25}}>＋</div>
   <div style={{...at(0,70,219,86),background:'#dedfe1'}}><Avatar x={12} y={19} sun/>
    <div style={{...at(74,16),fontSize:21,fontWeight:550}}>小夏</div><div style={{...at(74,47),fontSize:16,color:'#666'}}>几点入场呀？</div></div>
  </div>
  <div style={{...at(293,0,763,70),...flex,borderBottom:'1px solid #dedede',fontSize:24,padding:'0 24px',fontWeight:580}}>小夏<span style={{marginLeft:'auto',fontSize:27}}>···</span></div>
  <Avatar x={982} y={85}/>
  <div style={{...at(674,85,288,150),borderRadius:10,overflow:'hidden',boxShadow:'0 1px 4px #0001'}}>
    <div style={{...at(-58*.3064,-83*.3064),transformOrigin:'0 0',transform:'scale(.3064)'}}><Draw t={180}/></div>
  </div>
  <Question y={239} text="周六在哪儿碰头？" select={p(t,36,49)-p(t,67,79)}/>
  <Question y={313} text="几点入场呀？几点开场？" select={p(t,51,66)-p(t,70,80)}/>
  <div style={{...at(293,602-height,763,height),background:'#fff',borderTop:'1px solid #dedede'}}>
   <svg width="220" height="26" style={at(25,14)} stroke="#53565a" strokeWidth="1.9" fill="none" strokeLinecap="round"><circle cx="13" cy="13" r="11"/><path d="M9 10h.5M16 10h.5M8 16Q13 21 18 16M48 4h9l4 4h10v14H48ZM102 2l12 19M114 2l-12 19"/><circle cx="101" cy="20" r="4"/><circle cx="115" cy="20" r="4"/><path d="M150 4h23v15h-13l-7 5v-5h-3Z"/></svg>
   <div style={{...at(25,50,707,89),fontSize:26,lineHeight:'39px'}}>{draft}<span style={{borderLeft:'2px solid #16ae57',opacity:t>84&&t%32<23?1:0}}/></div>
   <div style={{...at(641,111,101,38),...flex,justifyContent:'center',background:'#f0f1f2',borderRadius:7,color:'#09994b',fontSize:19}}>发送</div>
  </div>
  <Cursor x={x} y={y} t={t} tap={85} alpha={p(t,29,42)-p(t,89,99)} scale={.72}/>
 </div>
}
