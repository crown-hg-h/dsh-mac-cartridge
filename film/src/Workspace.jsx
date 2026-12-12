import React from 'react'
import {at,fill,p,clamp,out,mix,Icon,Cursor,path} from './Design'
import {Draw} from './Draw'
import {Sheet} from './Sheet'
import {Messages} from './Messages'
import {Stocks} from './Stocks'

export const W=1536,H=651,L=1056
const C=W-L
const grid=[
 ['ths','同花顺'],['wechat','微信'],['wps','WPS Office'],['preview','预览'],['notes','备忘录'],['safari','Safari 浏览器'],['maps','地图'],['music','音乐'],['calc','计算器'],
 ['image','照片'],['calendar','日历'],['mail','邮件'],['reminders','提醒事项'],['freeform','无边记'],['weather','天气'],['shortcuts','快捷指令'],['books','图书'],['time','时钟'],
 ['podcasts','播客'],['text','文本编辑'],['home','家庭'],['stock','股市'],['dictionary','词典'],['store','App Store'],['tv','视频'],['quicktime','QuickTime'],['facetime','FaceTime']
]
export const tasks=[
 {icon:'freeform',name:'无边记',title:'未命名',app:Draw,start:210,span:210,verb:'作图',line:'从空白画布到一张海报。',color:'#5c46e8',tint:'#cdc6ff',tint2:'#ffdac7',
  ask:['画一张海边放映会海报。','用日落和帆船做背景，写上','灯塔草坪、19:00 入场、','19:30 开场。'],
  doing:'正在绘制海报',answer:[<>海报画好了。左下角是地点，</>,<>右侧是<b>入场和开场时间</b>。</>]},
 {icon:'wps',name:'WPS Office',title:'海边放映会支出 · 副本.xlsx',app:Sheet,start:420,span:225,verb:'做表格',line:'算清每一笔，找出超支项。',color:'#047460',tint:'#ace5d8',tint2:'#bed7fa',
  ask:['在副本里按单据编号去重，','按类别汇总支出。对照预算，','标出超支项。'],
  doing:'正在核对账目',answer:[<>去掉 1 条重复记录，</>,<>共支出 <b>8,300 元</b>。</>,<>只有设备超支，多了 <b>500 元</b>。</>]},
 {icon:'wechat',name:'微信',title:'小夏',app:Messages,start:645,span:210,verb:'回消息',line:'写好草稿，等你点头。',color:'#00834c',tint:'#ade9cb',tint2:'#c8e1fc',
  ask:['看完小夏的问题，照着海报','帮我回。语气轻松点，','写进输入框，先别发。'],
  doing:'正在起草回复',answer:[<>地点和两个时间都写好了。</>,<><b>草稿还在输入框里，未发送。</b></>]},
 {icon:'ths',name:'同花顺',title:'自选股',app:Stocks,start:855,span:225,verb:'看股票',line:'按条件筛选，并排看走势。',color:'#bb3548',tint:'#b8c9eb',tint2:'#ffd7cd',
  ask:['筛出涨幅 > 3%、量比 > 1.5','的自选股。按涨幅降序排列，','对比日 K 线和成交量。'],
  doing:'正在筛选自选股',answer:[<>共有 <b>2 只</b>符合条件。</>,<>云岬科技　<b>+5.62%</b>　量比 2.31</>,<>星屿智造　<b>+3.84%</b>　量比 1.78</>]}
]
const base={...at(0,0,W,H),display:'flex',background:'#fff',color:'#1b1c20'}
export function Home({t}){
 const show=out(t,75,104), drawer=out(t,119,135)
 const press=p(t,114,118)-p(t,118,124)
 const active=p(t,176,190)-p(t,198,205), hit=p(t,189,194)-p(t,194,199)
 const tile=(i,open)=>{
   const [id,name]=grid[i]
   const j=i%9,k=Math.floor(i/9)
   const a=open?out(t,120+k*2.3+j*.68,138+k*2.3+j*.68):out(t,83+1.3*i,105+1.3*i)
   return <div key={name} style={{...at(32+j*111.1,open?92+k*146:159,103,115),opacity:a,transform:'translateY('+(1-a)*33+'px) scale('+((.78+.22*a)*(1+(open&&i===13?active*.1-hit*.11:0)))+')',borderRadius:16,textAlign:'center',fontSize:open?16:14,background:open&&i===13?'rgba(255,255,255,'+active*.15+')':'transparent'}}>
    <Icon name={id} size={open?77:63} style={{margin:'8px auto 6px',filter:'drop-shadow(0 5px 6px #0004)'}}/>{name}
   </div>
 }
 return <div style={base}>
  <div style={{...at(0,0,L,H),overflow:'hidden',color:'white',background:'radial-gradient(120% 80% at 15% 0%,#3b6e8f 0%,transparent 60%),radial-gradient(90% 70% at 100% 100%,#5b3f86 0%,transparent 60%),linear-gradient(160deg,#1d2b3a,#141a26)'}}>
   <div style={{...fill,opacity:1-drawer}}>
    <div style={{...at(40,42),opacity:show,fontSize:56,letterSpacing:-1.4,lineHeight:1,fontWeight:300}}>09:41</div>
    <div style={{...at(41,106),opacity:show*.84,fontSize:15}}>7月18日星期六</div>
    {grid.slice(0,9).map((_,i)=>tile(i,false))}
    <div style={{...at(449,571,158,52),borderRadius:28,background:'rgba(255,255,255,'+(.16+.12*p(t,105,115))+')',fontSize:20,fontWeight:510,textAlign:'center',lineHeight:'52px',transform:'scale('+(1-.1*press)+')'}}>⋯　所有应用</div>
   </div>
   {drawer>0&&<div style={{...fill,opacity:drawer,transform:'translateY('+(1-drawer)*22+'px)',background:'#101522a3'}}>
    <div style={{...at(33,21,923,46),background:'#ffffff19',borderRadius:24,lineHeight:'46px',fontSize:18,color:'#ffffffbb',paddingLeft:23}}>搜索应用</div>
    <div style={{...at(968,21,46,46),borderRadius:32,background:'#ffffff1e',textAlign:'center',fontSize:26,lineHeight:'44px'}}>×</div>
    {grid.map((_,i)=>tile(i,true))}
   </div>}
  </div>
  <div style={{...at(L,0,C,53),opacity:1-p(t,94,101),lineHeight:'53px',borderBottom:'1px solid #e9e9ea',paddingLeft:16,fontSize:18,fontWeight:600}}>DSH</div>
  <div style={{...at(L+45,260,C-90),opacity:1-p(t,94,101),fontSize:20,color:'#67696f',lineHeight:1.75,textAlign:'center'}}>在中间选择一个应用。插入后，这里就是和它绑定的对话：DSH 能看到应用当前的界面，并替你操作它。</div>
  <Cursor t={t} tap={t<160?118:194} x={path(t,[[84,790],[115,549],[126,549],[155,675],[167,651],[190,544]])} y={path(t,[[93,380],[115,597],[139,597],[158,442],[190,287]])} alpha={p(t,91,103)} scale={.94}/>
 </div>
}
function Chat({t,task}){
 const show=out(t,1,21),reply=out(t,132,149)
 const top=95,h=task.ask.length*40+36,end=top+h+35
 return <div style={{...at(L,0,C,H),borderLeft:'1px solid #dddfe4',background:'#fff'}}>
   <div style={{...at(0,0,C,53),background:'rgba(196,218,255,'+(.42*(1-p(t,15,43)))+')',borderBottom:'1px solid #e7e8ed',display:'flex',alignItems:'center',gap:12,padding:'0 18px'}}>
     <Icon name={task.icon} size={30} style={{transform:'scale('+(1+.3*(1-p(t,12,37)))+')'}}/><b style={{fontSize:20}}>{task.name}</b><div style={{width:9,height:9,borderRadius:6,background:'#3fae6a',boxShadow:'0 0 0 3px #42ac7325'}}/>
     <span style={{color:'#6f7176',fontSize:17,borderLeft:'1px solid #ddd',paddingLeft:11}}>后台 · {task.title}</span>
   </div>
   <div style={{...at(55,top+(1-show)*197,399,h),borderRadius:24,background:'#292a2e',color:'white',fontSize:26,padding:'18px 20px',lineHeight:'40px',opacity:show,letterSpacing:-.32,whiteSpace:'nowrap'}}>{task.ask.map((line,i)=><div key={i}>{line}</div>)}</div>
   <div style={{...at(28,end+2),color:'#565961',opacity:p(t,23,35)-p(t,118,130),fontSize:23}}>{task.doing}
    {[0,1,2].map(i=><span key={i} style={{display:'inline-block',width:6,height:6,marginLeft:6,verticalAlign:'middle',borderRadius:5,background:'#60677b',opacity:.53+.41*Math.sin(t*.21-i*.93)}}/>)}
   </div>
   <div style={{...at(28,end+(1-reply)*15,C-49),lineHeight:'41px',fontSize:26,letterSpacing:-.36,opacity:reply,whiteSpace:'nowrap'}}>
    {task.answer.map((line,i)=><div style={{opacity:out(t,132+4*i,149+4*i)}} key={i}>{line}</div>)}
    <svg width="65" height="20" viewBox="0 0 65 20" style={{marginTop:11,opacity:.58}} fill="none" stroke="#5b5f68" strokeWidth="1.5"><rect x="5" y="6" width="11" height="11" rx="3"/><path d="M2 13V6Q2 3 5 3H12M46 5a7 7 0 1 1-2 6M46 1v5h6"/></svg>
   </div>
   <div style={{...at(19,H-145,C-38,123),borderRadius:24,border:'1px solid #dee0e4',boxShadow:'0 6px 19px #1113250d',padding:'19px 18px',fontSize:17,color:'#888b92'}}>
    发送消息或创建任务，/ 调用指令，@ 对话或文件
    <svg style={{...at(19,72)}} width="401" height="35" viewBox="0 0 401 35" fill="none" stroke="#737578" strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.7">
     <circle cx="16" cy="17" r="16" fill="#f5f6f7" stroke="none"/><path d="M9 17h14M16 10v14M57 11l8-4 8 4v10l-8 5-8-5Z M62 15h7M62 19h4 M83 16l4 4 4-4M335 15v3a7 7 0 0 0 14 0v-3M342 25v4"/><rect x="339" y="6" width="6" height="15" rx="3"/>
     <circle cx="382" cy="17" r="17" fill="#b5c4f4" stroke="none"/><path d="M382 24V10M376 16l6-6 6 6" stroke="white" strokeWidth="2"/>
    </svg>
   </div>
 </div>
}
export function App({t,task}){
 const Screen=task.app
 const macro=task.icon==='wechat'?.34*(p(t,56,88)-p(t,147,171)):task.icon==='wps'?.26*(p(t,25,41)-p(t,63,79)):0
 const origin=task.icon==='wechat'?'100% 100%':'0 70%'
 return <div style={base}>
   <div style={{...at(0,0,L,49),borderBottom:'1px solid #e4e5e7',background:'#fff'}}>
    <div style={{...at(14,8,110,32),lineHeight:'30px',fontSize:16,borderRadius:6,border:'1px solid #dddfe4',textAlign:'center'}}>←　返回桌面</div>
    <div style={{...at(L/2-16,23,32,3),borderRadius:3,background:'#97989b'}}/>
   </div>
   <div style={{...at(0,49,L,602),overflow:'hidden'}}><div style={{...fill,transformOrigin:origin,transform:'scale('+(1+macro)+')'}}><Screen t={t}/></div></div>
   <Chat t={t} task={task}/>
 </div>
}
export function Frame({children,x=960,y=563,s=1,ax=0,ay=0,rz=0,alpha=1,r=22,crop=0}){
 return <div style={{...at(x-W/2,y-H/2,W-crop,H),transformOrigin:'768px 325.5px',transform:'perspective(3800px) scale('+s+') rotateX('+ax+'deg) rotateY('+ay+'deg) rotateZ('+rz+'deg)',opacity:alpha,borderRadius:r,background:'#fff',boxShadow:'0 62px 86px -33px #10153945,0 18px 40px -15px #14194522, 0 0 0 1px #12163313,inset 0 2px 1px #fff',overflow:'hidden'}}>
  {children}
 </div>
}
