import React from 'react'
import {at,font,Cursor,path,p,out,clamp} from './Design'

const icons=[
 'M3 4H21V15L16 20H3Z M16 20V15H21',
 'M12 8V3H22V14H17 M16 14A7 7 0 1 1 2 14A7 7 0 1 1 16 14Z',
 'M2 4H22V20H2Z M8 9H16M12 9V16M10 16H14',
 'M17 8L9 16Q5 20 3 16Q2 14 5 11L14 2Q17 0 20 3Q23 6 20 9L9 20Q6 23 3 20',
 'M2 4H22V20H2ZM2 17L8 10L14 16L18 12L22 16M17 8a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
 'M3 4H21V20H3ZM9 4V20M5.5 8H6M5.5 12H6',
 'M8 9H4V21H20V9H16M12 15V2M7 7L12 2L17 7',
 'M20 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0M16 16L22 22'
]
function Toolbar({t}){
 return <div style={{...at(0,0,1056,55),background:'linear-gradient(#fafafa,#f3f3f4)',boxShadow:'0 1px #d9d9db',fontSize:17,fontWeight:600}}>
  {['#ff5e57','#febc2e','#28c840'].map((background,i)=><span key={i} style={{...at(16+i*21,21,13,13),background,borderRadius:10,boxShadow:'inset 0 0 1px #0006'}}/>)}
  <span style={{...at(138,16),color:'#29292c'}}>未命名</span>
  {icons.map((d,i)=>{
   const on=(i===4&&t>=29&&t<39)||(i===2&&t>=79&&t<89)
   return <svg key={i} viewBox="-6 -6 36 36" style={{...at([410,460,510,560,610,86,952,1000][i],9,36,36),borderRadius:8,background:on?'#dce9fa':'transparent'}}>
    <path d={d} stroke={on?'#1476dc':'#535459'} fill="none" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"/>
   </svg>
  })}
 </div>
}
const rand=i=>{const v=Math.sin(i*718.37+424.6)*13491.1;return v-Math.floor(v)}
const ripples=Array.from({length:560},(_,i)=>{
 const h=rand(i),y=307+184*h
 const shine=i<310
 const x=shine?691+(rand(i+605)-.5)*(135+270*h)*(rand(i+1800)+.18):940*rand(i+605)
 const w=2+rand(i+1400)*(shine?35:94)*(.5+h)
 return <ellipse key={i} cx={x} cy={y} rx={w/2} ry={.3+rand(i+3100)*(.65+h)} fill={(shine?['#ffb877','#fff7af','#ff887f']:['#ad9df3','#7684fb','#a1bcff'])[i%3]} opacity={(shine?.93:.42)*(.4+rand(i+4000)*.6)*(1-.66*h)}/>
})
function Sunset({t}){
 const id=React.useId().replace(/:/g,'')+'sea'
 const paint=k=>'url(#'+id+k+')'
 const sun=out(t,43,66),coast=out(t,49,68),boat=out(t,60,79)
 return <svg width="940" height="490" viewBox="0 0 940 490" style={at(0,0,940,490)}>
  <defs>
   <clipPath id={id+"clip"}><rect width="940" height="307"/></clipPath>
   {[
    ['sky','#22328c','#6759cb','#c77cd9','#ff909d','#ffbf8b'],
    ['sun','#ffeca0','#ffcf68','#ff9954'],
    ['water','#a778c9','#5455b4','#323c91','#162766','#111d4a'],
    ['land','#533991','#242463','#111d47']
   ].map(([k,...colors])=><linearGradient key={k} id={id+k} x1="0" x2="0" y1="0" y2="1">
     {colors.map((color,i)=><stop key={color} offset={i/(colors.length-1)} stopColor={color}/>)}
   </linearGradient>)}
   <radialGradient id={id+'glow'}><stop stopColor="#ffc364"/><stop offset=".53" stopColor="#ff9168" stopOpacity=".61"/><stop offset="1" stopColor="#ff7099" stopOpacity="0"/></radialGradient>
   <linearGradient id={id+'shade'}><stop stopColor="#172161" stopOpacity=".64"/><stop offset="1" stopColor="#292571" stopOpacity="0"/></linearGradient>
  </defs>
  <rect width="940" height="307" fill={paint('sky')}/>
  <rect y="306" width="940" height="184" fill={paint('water')}/>
  <g opacity={sun} clipPath={paint("clip")}>
   <ellipse cx="690" cy="240" rx="335" ry="264" fill={paint('glow')}/>
   <circle cx="690" cy={238+67*(1-sun)} r={117*sun} fill={paint('sun')}/>
   <path fill="#fff0c4" opacity=".45" d="M476 212Q558 204 622 210L537 213Z M727 177Q860 167 940 169V177Z M775 196L894 189L909 193Z M552 253L705 248L623 253Z"/>
   <path fill="#db769a" d="M0 275L127 243L260 288L381 278L535 298L583 291L637 303L724 293L765 271L940 206V308H0Z"/>
   <path fill="#9e5baf" d="M574 307L720 293L768 274L806 270L842 237L882 231L940 182V308Z"/>
  </g>
  <g opacity={coast}>
   <path fill="#614399" d="M0 198L77 251L125 266L196 275L284 305L396 308H0Z"/>
   <path fill={paint('land')} d="M0 224L48 246L86 280L127 289L176 309L232 317H0ZM699 308L764 293L795 275L814 253L837 247L862 221L892 214L940 180V309Z"/>
   <path fill="#242259" d="M836 249L840 216H849L853 243ZM838 214H851V217H838ZM837 208L844 202L852 208ZM839 208H841V215H839ZM848 208H850V215H848Z"/>
   <rect x="841" y="208" width="7" height="6" fill="#fff1ae"/>
   {ripples}
  </g>
  <rect width="579" height="490" fill={paint('shade')}/>
  <g opacity={boat} transform={'translate('+(529+34*(1-boat))+' 363)'}>
   <path d="M-32 -2H33L21 7H-21Z" fill="#121b4c"/>
   <path d="M-2 -72V-7H-29Q-10 -39 -2 -72" fill="#fff9e9"/>
   <path d="M2 -58L27 -7H2Z" fill="#ffdfa4"/>
   <path d="M-26 11L35 10L-7 14ZM-9 17H24L-4 20Z" fill="#ffe5bd" opacity=".6"/>
  </g>
  {[[523,87,1],[569,70,.69],[591,99,.5],[480,102,.42]].map(([x,y,s])=><path key={x} opacity={boat} transform={'translate('+x+' '+y+') scale('+s+')'} d="M-20 -6Q-5 -6 0 1Q6 -9 22 -10Q7 -5 1 7Q-8 -3 -20 -6" fill="#20235e"/>)}
 </svg>
}
const route=[[0,734,307],[15,734,307],[32,628,26],[38,628,26],[57,835,265],[62,835,265],[82,528,26],[85,528,26],[96,115,201],[101,115,201],[118,116,489],[124,116,489],[139,1020,536]]
const axis=(t,n)=>path(t,route.map(a=>[a[0],a[n]]))
export function Draw({t}){
 const poster=out(t,35,46)
 const title='海边放映会'.slice(0,Math.floor(5*clamp((t-96)/14)))
 const selected=t>=40&&t<82
 return <div style={{...at(0,0,1056,602),fontFamily:font,background:'radial-gradient(circle,#cdd0d6 1px,transparent 1.3px) 0 0 / 22px 22px white',overflow:'hidden'}}>
  <Toolbar t={t}/>
  <div style={{...at(58,83,940,490),color:'#fff',opacity:poster,transform:'scale('+(.92+.08*poster)+')',boxShadow:'0 5px 15px #151d4b26',outline:selected?'2px solid #3893ff':'none'}}>
   <Sunset t={t}/>
   {selected&&[0,940].flatMap(x=>[0,490].map(y=><div key={x+'-'+y} style={{...at(x-5,y-5,10,10),background:'white',border:'2px solid #3286f4',borderRadius:3}}/>))}
   <div style={{...at(51,54),fontSize:20,fontWeight:650,letterSpacing:5,opacity:out(t,106,116)}}>OPEN AIR CINEMA</div>
   <div style={{...at(46,89),fontSize:91,fontWeight:800,letterSpacing:-4,lineHeight:1.18,textShadow:'0 4px 18px #35104e33',whiteSpace:'nowrap'}}>{title}{t>=96&&t<113&&<span style={{display:'inline-block',height:89,borderRight:'3px solid #93eaff',verticalAlign:'middle'}}/>}</div>
   <div style={{...at(54,393,832,80),opacity:out(t,118,133),borderTop:'1.5px solid #fff9',display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:32,fontWeight:650,letterSpacing:1,fontVariantNumeric:'tabular-nums'}}>
    <span>灯塔草坪</span><span>19:00 入场</span><span>19:30 开场</span>
   </div>
  </div>
  <Cursor x={axis(t,1)} y={axis(t,2)} t={t} tap={t<58?32:t<92?82:t<110?96:118} scale={.74} alpha={p(t,11,19)*(1-p(t,131,139))}/>
 </div>
}
