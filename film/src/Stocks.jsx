import React from 'react'
import {at,fill,font,p,out,mix,Icon} from './Design'

const red='#ff575e', green='#29d8a1', ink='#f3f5fb', muted='#9eaabb', line='#303846'
const flex={display:'flex',alignItems:'center'}
const quotes=[
 ['星屿智造',26.48,3.84,1.78,9.32],
 ['澜穹光电',15.20,-1.05,0.72,3.41],
 ['青屿新材',34.67,4.21,1.16,5.23],
 ['云岬科技',48.32,5.62,2.31,16.85],
 ['川镜微电',21.80,1.72,1.86,8.15],
 ['南汀能源',13.74,-2.14,0.82,2.25],
 ['森岚精工',52.17,3.27,1.23,7.91],
 ['海栖通信',39.09,0.38,0.91,4.06],
]
const first=quotes.filter(q=>q[2]>3)
const both=first.filter(q=>q[3]>1.5)
const sorted=[...both].sort((a,b)=>b[2]-a[2])
const change=v=>(v>0?'+':'')+v.toFixed(2)+'%'
const columns={display:'grid',alignItems:'center',gridTemplateColumns:'72px 196px 146px 180px 152px 1fr',textAlign:'right',paddingRight:31}
const series=[
 [34,38,42,36,32,30,35,31,26,24,31,38,36,43,48,44,52,63,59,64,57,51,49,46,53,57,52,61,69,66,72,80,74,68,72,77,85,93],
 [55,47,52,40,44,35,26,32,28,34,38,44,49,43,46,37,41,48,53,59,55,58,65,73,77,68,72,66,60,53,56,62,57,49,57,63,73,79],
]
function Chart({id,t}){
 const [name,price,rate]=sorted[id]
 const values=series[id]
 const X=i=>10+i*12.6,Y=v=>163-v*1.47
 const show=out(t,102+id*4,135+id*4)
 return <div style={{...at(id*528,261,528,308),background:'#141922',borderRight:'1px solid '+line,borderTop:'1px solid #454e5f',opacity:show,transform:'translateY('+((1-show)*15)+'px)'}}>
  <div style={{...at(21,0,486,54),...flex,fontWeight:600,fontSize:25,gap:17}}>
   {name}<span style={{color:red}}>{price.toFixed(2)}</span><span style={{color:red}}>{change(rate)}</span>
   <span style={{marginLeft:'auto',fontSize:18,fontWeight:500,color:muted}}>日 K</span>
  </div>
  <svg width="486" height="236" style={at(21,54)}>
   {[0,54,108,162,174,231].map(y=><path key={y} d={'M0 '+y+'H486'} stroke={line}/>)}
   {[0,121,243,365,485].map(x=><path key={x} d={'M'+x+' 0V231'} stroke={line} strokeDasharray="4 4"/>)}
   <g opacity={.95}>
   {values.map((v,i)=>{
     const open=(values[i-1]??(v-6))+Math.sin(i*13.8)*3
     const top=Math.min(Y(open),Y(v)),bottom=Math.max(Y(open),Y(v))
     const up=v>=open,c=up?red:green
     const volume=6+Math.abs(open-v)*1.45+Math.abs(Math.sin(i*12.1+id))*13+(i>34?15:0)
     return <g key={i} transform={'translate('+X(i)+' 0)'}>
       <path d={'M0 '+(top-3-i%5*1.7)+' V'+(bottom+3+i%4*2)} stroke={c} strokeWidth="1.5"/>
       <rect x="-4" width="8" y={top} height={Math.max(2,bottom-top)} stroke={c} strokeWidth="1.6" fill={up?'#141922':c}/>
       <rect x="-4.5" width="9" y={231-volume} height={volume} fill={c} opacity=".85"/>
     </g>
   })}
   </g>
   {[5,10].map((n,k)=><polyline key={n} fill="none" stroke={k?'#ffcf56':'#eaeefd'} strokeWidth="1.7"
    points={values.map((_,i)=>i<n-1?'':X(i)+','+Y(values.slice(i-n+1,i+1).reduce((s,v)=>s+v,0)/n)).join(' ')}/>)}
   <text x="6" y="20" fill="#eaeefd" fontSize="16">MA5</text><text x="54" y="20" fill="#ffcf56" fontSize="16">MA10</text>
  </svg>
 </div>
}

export function Stocks({t}){
 const a=p(t,42,57),b=p(t,65,80),s=p(t,83,98)
 const count=b===1?both.length:a===1?first.length:quotes.length
 const compare=p(t,96,108)
 return <div style={{...fill,width:1056,height:602,overflow:'hidden',fontFamily:font,fontVariantNumeric:'tabular-nums',whiteSpace:'nowrap',background:'#141922',color:ink}}>
  <div style={{...at(0,0,1056,56),...flex,background:'#252b36',borderBottom:'1px solid '+line,padding:'0 20px',gap:28,fontSize:21}}>
   <span style={{...flex,gap:7,fontWeight:650,marginRight:12}}><Icon name="ths" size={36}/>同花顺</span>
   {['自选股','行情','板块','资讯'].map((label,i)=><span key={label} style={{lineHeight:'53px',color:i?muted:ink,borderBottom:'3px solid '+(i?'transparent':red)}}>{label}</span>)}
   <span style={{marginLeft:'auto',color:'#ffd18a',fontWeight:600,fontSize:23}}>模拟行情</span>
  </div>
  <div style={{...at(0,56,1056,62),...flex,padding:'0 23px',gap:13,fontSize:23,background:'#1a202a'}}>
   <span style={{fontWeight:600,marginRight:14}}>全部自选　{count}</span>
   <svg width="23" height="23" viewBox="0 0 24 24"><path d="M2 4H22L14 13V19L10 21V13Z" fill="none" stroke={muted} strokeWidth="2" strokeLinejoin="round"/></svg>
   <span style={{color:muted}}>条件筛选</span>
   {['涨幅 > 3%','量比 > 1.5'].map((v,i)=>{
    const alpha=out(t,35+i*21,47+i*21)
    return <span key={v} style={{opacity:alpha,transform:'translateX('+((1-alpha)*14)+'px)',fontWeight:550,color:'#ffb9b6',background:'#44292e',border:'1px solid #864247',padding:'3px 14px',borderRadius:6}}>{v}</span>
   })}
   <span style={{marginLeft:'auto',color:'#abcaff',opacity:compare}}>已选 2 只　个股对比</span>
  </div>
  <div style={{...at(0,118,1056,43),...columns,background:'#222936',fontSize:21,color:muted}}>
   <span style={{textAlign:'center'}}>序号</span><span style={{textAlign:'left',paddingLeft:14}}>名称</span><span>最新价</span><span style={{color:t>=83?ink:muted}}>涨幅{t>=83?' ↓':''}</span><span>量比</span><span>成交额（亿）</span>
  </div>
  {quotes.map((q,i)=>{
   const [name,price,rate,ratio,amount]=q,c=rate>0?red:green
   const j=first.indexOf(q),k=both.indexOf(q),rank=sorted.indexOf(q)
   const pos=mix(mix(mix(i,Math.max(j,0),a),Math.max(k,0),b),Math.max(rank,0),s)
   const alpha=j<0?1-p(t,42,49):k<0?1-p(t,65,72):1
   if(!alpha)return null
   const selected=rank>=0?p(t,94+rank*5,103+rank*5):0
   return <div key={name} style={{...at(0,161+pos*50,1056,50),...columns,opacity:alpha*(rank===1?1-.96*Math.sin(Math.PI*s):1),background:'rgba(74,128,210,'+(.19*selected)+')',borderBottom:'1px solid '+line,fontSize:26,fontWeight:550,transform:'translateX('+(rank===0?-16*Math.sin(Math.PI*s):rank===1?16*Math.sin(Math.PI*s):0)+'px)'}}>
    <span style={{fontSize:21,textAlign:'center',color:selected?'#99c2ff':muted}}>{selected>.5?'✓':Math.round(pos)+1}</span>
    <span style={{textAlign:'left',paddingLeft:14}}>{name}</span><span style={{color:c}}>{price.toFixed(2)}</span><span style={{color:c}}>{change(rate)}</span><span>{ratio.toFixed(2)}</span><span>{amount.toFixed(2)}</span>
   </div>
  })}
  <Chart id={0} t={t}/><Chart id={1} t={t}/>
  <div style={{...at(0,569,1056,33),...flex,background:'#222936',padding:'0 21px',fontSize:17,color:muted}}>自选股　／　全部自选<span style={{marginLeft:'auto'}}>虚构证券 · 仅供演示</span></div>
 </div>
}
