import {expenseDistribution,money} from '../lib/finance';

const percent=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:2});
function displayShare(share){
 if(share>0&&share<0.0001)return '<0,01%';
 if(share<1&&share>=0.99995)return '>99,99%';
 return percent.format(share);
}

export default function ExpenseDistribution({summary}){
 const rows=expenseDistribution(summary);
 const width=rows.length*100;
 const line=rows.map((row,index)=>`${index*100+50},${100-row.cumulativeShare*100}`).join(' ');

 return <section className="finance-card finance-distribution-card">
  <h2>Despesas por categoria</h2>
  {rows.length===0?<p className="finance-empty">Nenhuma despesa no período.</p>:<>
   <div className="finance-distribution-legend">
    <span><i className="finance-distribution-bar-key" aria-hidden="true"/>% da categoria</span>
    <span><i className="finance-distribution-line-key" aria-hidden="true"/>% acumulado</span>
   </div>
   <div className="finance-distribution-chart">
    <div className="finance-distribution-axis" aria-hidden="true">
     {[100,75,50,25,0].map(tick=><span key={tick} style={{bottom:`${tick}%`}}>{tick}%</span>)}
    </div>
    <div className="finance-distribution-scroll" tabIndex={0} role="region" aria-label="Participação individual e acumulada das despesas">
     <div className="finance-distribution-inner" style={{minWidth:rows.length*84}}>
      <div className="finance-distribution-plot" aria-hidden="true">
       <svg viewBox={`0 0 ${width} 100`} preserveAspectRatio="none">
        {[0,25,50,75,100].map(tick=><line key={tick} className="finance-distribution-gridline" x1="0" x2={width} y1={tick} y2={tick} vectorEffect="non-scaling-stroke"/>)}
        {rows.map((row,index)=><rect key={row.id} className="finance-distribution-bar" x={index*100+24} y={100-row.share*100} width="52" height={row.share*100}/>)}
        <polyline className="finance-distribution-line" points={line} vectorEffect="non-scaling-stroke"/>
       </svg>
       {rows.map((row,index)=><span key={row.id} className="finance-distribution-point" style={{left:`${(index+.5)/rows.length*100}%`,bottom:`${row.cumulativeShare*100}%`}}>
        <strong>{displayShare(row.cumulativeShare)}</strong>
       </span>)}
      </div>
      <ul className="finance-distribution-labels" style={{gridTemplateColumns:`repeat(${rows.length}, minmax(0, 1fr))`}}>
       {rows.map(row=><li key={row.id}>
        <span>{row.name}</span>
        <small>{money(row.value)}</small>
        <small className="finance-distribution-share">{displayShare(row.share)}<span className="finance-distribution-sr"> da categoria, {displayShare(row.cumulativeShare)} acumulado</span></small>
       </li>)}
      </ul>
     </div>
    </div>
   </div>
  </>}
 </section>;
}
