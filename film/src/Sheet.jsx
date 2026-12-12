import React from 'react'
import {at,fill,font,p,Cursor,path} from './Design'

const green='#168357', line='1px solid #d8dfe1'
const center={display:'flex',alignItems:'center',justifyContent:'center'}
const columns=[52,203,172,225,194,210]
const entries=[
 ['#A01','场地','草坪租赁','7月11日',3000],
 ['#A02','设备','投影仪租赁','7月12日',2400],
 ['#A03','设备','音响租赁','7月13日',900],
 ['#A04','物料','座椅与指示牌','7月14日',1200],
 ['#A05','宣传','海报推广','7月15日',800],
]
const money=n=>'¥'+n.toLocaleString('en-US')
const raw=[['单据编号','类别','支出项目','日期','金额'],...[...entries,entries[2]].map(r=>[...r.slice(0,4),money(r[4])])]
const totals=Object.entries({场地:3000,设备:2800,物料:1500,宣传:1000}).map(([name,budget])=>{
 const items=entries.filter(r=>r[1]===name)
 const cost=items.reduce((sum,r)=>sum+r[4],0)
 return [name,items.length,cost,budget]
})
const total=['合计',...[1,2,3].map(i=>totals.reduce((sum,r)=>sum+r[i],0))]
const summary=[['支出类别','笔数','实际支出','预算','超支金额'],...[...totals,total].map(([name,count,cost,budget])=>
 [name,count,money(cost),money(budget),cost>budget?money(cost-budget):''])]
function Ribbon({refText,value}){
 return <>
  <div style={{...at(0,0,1056,42),...center,background:'#edf1f4',borderBottom:line,justifyContent:'flex-start',gap:29,paddingLeft:17,fontSize:18}}>
   <div style={{...center,width:26,height:26,borderRadius:5,color:'white',fontWeight:700,background:green}}>S</div>
   {['文件','开始','插入','页面布局','公式','数据','审阅','视图'].map(label=><span key={label} style={{lineHeight:'39px',fontWeight:label==='开始'?650:450,color:label==='开始'?green:'#414951',borderBottom:'3px solid '+(label==='开始'?green:'transparent')}}>{label}</span>)}
   <span style={{marginLeft:'auto',paddingRight:20,fontWeight:550}}>海边放映会支出 · 副本.xlsx</span>
  </div>
  <div style={{...at(0,42,1056,44),...center,gap:22,borderBottom:line,fontSize:19,color:'#343b41'}}>
    <span>↶　↷</span>
    {['等线　　　 ▾','12　▾'].map(label=><div key={label} style={{padding:'2px 9px',border:line,borderRadius:4,fontSize:16}}>{label}</div>)}
    <b>B</b><i>I</i><u>U</u><span style={{borderBottom:'3px solid #c73d39'}}>A</span>
    <svg width="154" height="25" stroke="currentColor" strokeWidth="2">
      <path d="M2 2h20v20H2ZM2 12h20M12 2v20M53 4h22M53 12h15M53 20h22M95 4h22M99 12h14M95 20h22M132 4h22M139 12h15M132 20h22"/>
    </svg>
    <span style={{fontSize:17,borderLeft:line,paddingLeft:19}}>合并居中 ▾</span>
    <span style={{fontSize:17,borderLeft:line,paddingLeft:19}}>常规　　 ▾</span>
    <span>¥　%　Σ</span>
  </div>
  <div style={{...at(0,86,1056,35),...center,justifyContent:'flex-start',fontSize:18,borderBottom:line}}>
    <span style={{width:117,textAlign:'center'}}>{refText}　▾</span>
    <i style={{width:74,borderLeft:line,borderRight:line,textAlign:'center',fontFamily:'Georgia',color:'#59646b'}}>ƒx</i>
    <span style={{paddingLeft:14}}>{value}</span>
  </div>
 </>
}
export function Sheet({t}){
 const result=t>=84, marked=t>=124
 const highlight=p(t,35,41)*(1-p(t,60,66))
 const select=t>=67 && !result
 const rows=result?summary:raw
 const refText=result?(marked?'E3':'C2'):select?'A1:E6':t>=35&&t<64?'A7':'A2'
 const value=result?(marked?'=IF(C3>D3,C3-D3,"")':'=SUMIF(支出清单!B2:B6,A2,支出清单!E2:E6)'):select?'单据编号':refText==='A7'?'#A03':'#A01'
 const cursorX=path(t,[[0,364],[31,364],[43,220],[64,220],[75,140],[83,273],[108,694],[124,1009]])
 const cursorY=path(t,[[0,355],[31,355],[43,486],[64,486],[75,186],[83,574],[108,246],[124,292]])
 return <div style={{...fill,background:'#fff',fontFamily:font,color:'#1f2d32',fontVariantNumeric:'tabular-nums',whiteSpace:'nowrap'}}>
  <Ribbon refText={refText} value={value}/>
  {Array.from({length:9},(_,n)=>{
   const y=n?150+(n-1)*51:121
   const reveal=result?p(t,83+n*3,89+n*3):n===7?1-p(t,56,63):1
   return <div key={n} style={{...at(0,y,1056,n?51:29),display:'flex'}}>
    {columns.map((w,c)=>{
     const axis=!c||!n, head=n===1&&c>0, sum=result&&n===6&&c>0
     const over=result&&n===3&&c===5
     const duplicate=!result&&(n===4||n===7)&&c>0
     const label=axis?(n||['','A','B','C','D','E'][c]):rows[n-1]?.[c-1]
     const numeric=!axis&&!head&&(result?c>=3:c===5)
     const active=(!n&&c===refText.charCodeAt(0)-64)||(!c&&n===Number(refText[1]))
     return <div key={c} style={{width:w,height:'100%',boxSizing:'border-box',borderRight:line,borderBottom:line,
      ...center,justifyContent:numeric?'flex-end':'center',paddingRight:numeric?31:0,
      color:active?green:axis?'#657178':head?'white':over?'#b4331b':sum?'#105f46':'#1c292e',
      background:active?'#d9f0e6':axis?'#f2f4f6':head?green:sum?'#e5f4ed':over?'rgba(255,218,205,'+p(t,121,128)+')':duplicate?'rgba(255,202,73,'+highlight*(c===1?.67:.28)+')':'white',
      fontSize:axis?17:head?23:26,fontWeight:axis?500:head||sum||over?650:500}}>
       <span style={{opacity:axis?1:over?p(t,121,128):reveal}}>{label}</span>
     </div>
    })}
   </div>
  })}
  <div style={{...at(result?(marked?846:427):52,select?150:refText==='A7'?456:marked?252:201,
    select?1004:result?(marked?210:225):203,select?306:51),border:'3px solid '+green,boxSizing:'border-box',
    background:select?'#18926014':'transparent',opacity:result&&!marked?p(t,90,96):1}}>
   <div style={{...at(undefined,undefined,8,8),bottom:-5,right:-4,background:green}}/>
  </div>
  <div style={{...at(0,558,1056,44),...center,justifyContent:'flex-start',background:'#f0f3f5',borderTop:line,fontSize:19}}>
    <span style={{padding:'0 23px',color:'#657178'}}>‹　›</span>
    {['支出清单','分类汇总'].map((label,i)=> <span key={label} style={{...center,width:142,height:42,background:i===Number(result)?'white':'transparent',color:i===Number(result)?green:'#565f68',fontWeight:600,borderBottom:'3px solid '+(i===Number(result)?green:'transparent')}}>{label}</span>)}
    <span style={{paddingLeft:18,fontSize:24}}>＋</span>
    <span style={{marginLeft:'auto',paddingRight:21,color:'#59646b',fontSize:16}}>−　━━●━━━━　＋　 125%</span>
  </div>
  <Cursor t={t} x={cursorX} y={cursorY} tap={t<69?48:t<107?83:124} scale={.81} alpha={p(t,25,34)*(1-p(t,128,137))}/>
 </div>
}
