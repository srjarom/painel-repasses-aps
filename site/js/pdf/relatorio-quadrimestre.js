/* PDF principal: "Relatório do quadrimestre" (botão "Relatório do quadrimestre (PDF)"). */

/* =========================================================================
   RELATÓRIO DO QUADRIMESTRE (PDF principal, v1.25.0)
   -------------------------------------------------------------------------
   Substitui o antigo PDF de 4 páginas (gráficos de barras + cartões de
   diagnóstico). Formato pensado para entregar à coordenação da APS:
   página 1 — quanto o repasse mudou, por componente, a classificação das
   equipes e o que puxou a mudança; página 2 (só quando o relatório
   "Qualidade – Conceito obtido por indicador" estiver carregado no Raio-X)
   — o conceito de cada indicador, um quadrado por equipe, comparando o
   quadrimestre anterior com o atual, as prioridades sugeridas e o ganho
   possível no próximo quadrimestre. Tudo calculado por regras fixas a partir
   dos dois relatórios públicos do SIAPS — nada sai do navegador.
   ========================================================================= */
// Nome do indicador na tabela da página 2 (sem o sufixo "na APS", que só ocupa espaço)
const IND_NOME_TABELA={
  '1ª Consulta Odontológica programada na APS':'1ª Consulta Odontológica programada',
  'Média de atendimentos da eMulti por pessoa':'Média de atendimentos por pessoa',
  'Ações interprofissionais realizadas pela eMulti na APS':'Ações interprofissionais'
};
// Nome curto, usado nas frases ("O que puxou a melhora", prioridades)
const IND_NOME_CURTO={
  'Cuidado da Pessoa com Hipertensão':'Hipertensão',
  'Cuidado da Pessoa com Diabetes Mellitus':'Diabetes',
  'Cuidado da Pessoa Idosa':'Pessoa Idosa',
  'Cuidado da Gestante e da Puérpera':'Gestante e Puérpera',
  'Cuidado no Desenvolvimento Infantil':'Desenvolvimento Infantil',
  'Cuidado Integral à Saúde da Mulher':'Saúde da Mulher',
  'Mais Acesso à Atenção Primária à Saúde':'Mais Acesso à APS',
  '1ª Consulta Odontológica programada na APS':'1ª consulta odontológica',
  'Tratamento Odontológico concluído na APS':'Tratamento odontológico concluído',
  'Taxa de exodontias na APS':'Exodontias',
  'Escovação Supervisionada na APS':'Escovação supervisionada',
  'Procedimentos Odontológicos preventivos na APS':'Procedimentos preventivos',
  'Tratamento Restaurador Atraumático na APS':'TRA',
  'Média de atendimentos da eMulti por pessoa':'eMulti – atendimentos por pessoa',
  'Ações interprofissionais realizadas pela eMulti na APS':'Ações interprofissionais'
};
function indNomeTabela(n){return IND_NOME_TABELA[n]||String(n).replace(/\s+na APS$/i,'');}
function indNomeCurto(n){return IND_NOME_CURTO[n]||indNomeTabela(n).replace(/\s*\(e[A-Za-z]+\)\s*$/,'');}
// Normaliza o tipo de equipe do relatório por indicador (o SIAPS já usa "eSF", "eSB"…,
// mas não custa aceitar variações de caixa/acentuação).
function normTipoInd(t){
  const s=String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
  if(s.includes('multi'))return 'eMulti';
  if(s.includes('sb')||s.includes('bucal'))return 'eSB';
  if(s==='eap'||s.includes('atencaoprimaria'))return 'eAP';
  if(s.includes('sf')||s.includes('familia'))return 'eSF';
  return String(t||'').trim();
}

// Monta, a partir do relatório por indicador, a comparação quadrimestre atual × anterior,
// indicador por indicador, na ordem em que o próprio SIAPS lista os indicadores.
function buildIndicadorComparativo(indRows,targetKey){
  if(!indRows||!indRows.length)return null;
  const keys=[...new Set(indRows.map(r=>quadKey(r.quad)).filter(k=>k>0))].sort((a,b)=>a-b);
  if(!keys.length)return null;
  const curKey=keys.includes(targetKey)?targetKey:keys[keys.length-1];
  const anteriores=keys.filter(k=>k<curKey);
  const prevKey=anteriores.length?anteriores[anteriores.length-1]:null;
  const ORDEM=['eSF','eAP','eSB','eMulti'];
  const porTipo=new Map();
  indRows.forEach(r=>{
    const k=quadKey(r.quad);if(!k)return;
    const tipo=normTipoInd(r.tipo);
    if(!porTipo.has(tipo))porTipo.set(tipo,new Map());
    const m=porTipo.get(tipo);
    if(!m.has(r.indicador))m.set(r.indicador,new Map());
    const h=m.get(r.indicador);
    const c=h.get(k)||{Regular:0,Suficiente:0,Bom:0,'Ótimo':0};
    c.Regular+=r.regular||0;c.Suficiente+=r.suficiente||0;c.Bom+=r.bom||0;c['Ótimo']+=r.otimo||0;
    h.set(k,c);
  });
  const tipos=[...porTipo.keys()].sort((a,b)=>{
    const ia=ORDEM.indexOf(a),ib=ORDEM.indexOf(b);return(ia<0?99:ia)-(ib<0?99:ib);
  });
  const out=[];
  tipos.forEach(tipo=>{
    const itens=[];
    porTipo.get(tipo).forEach((hist,indicador)=>{
      const cur=hist.get(curKey),tc=clsTotal(cur);
      if(!tc)return;
      const pc=prevKey!=null?hist.get(prevKey):null,tp=clsTotal(pc);
      let streak=0;
      for(let i=keys.indexOf(curKey);i>=0;i--){const c=hist.get(keys[i]);if(c&&c.Regular>0)streak++;else break;}
      itens.push({indicador,tipo,cur:{c:cur,total:tc,score:indScore(cur)},
        prev:tp?{c:pc,total:tp,score:indScore(pc)}:null,streak});
    });
    if(itens.length)out.push({tipo,itens});
  });
  return out.length?{curKey,prevKey,tipos:out}:null;
}
function indDirecao(it){
  if(!it.prev)return 0;
  const d=it.cur.score-it.prev.score;
  return Math.abs(d)<1e-9?0:(d>0?1:-1);
}
// Descreve em uma frase curta o que mudou num indicador entre dois quadrimestres
// (ex.: "de 1 para 2 equipes eSF em Ótimo", "1 eSF passou de Regular para Bom").
function descreverMudanca(p,c,uni){
  const sp=indScore(p),sc=indScore(c);
  if(sp==null||sc==null||Math.abs(sc-sp)<1e-9)return null;
  const up=sc>sp,dir=up?1:-1;
  const tp=clsTotal(p),tc=clsTotal(c);
  const U=n=>uni||(n>1?'equipes':'equipe');
  if(tp!==tc)return{dir,text:`nota do indicador ${up?'subiu':'caiu'} de ${Math.round(sp*100)}% para ${Math.round(sc*100)}%`};
  const diff={};CLASS_ORDEM.forEach(k=>diff[k]=(c[k]||0)-(p[k]||0));
  const only=CLASS_ORDEM.find(k=>c[k]===tc);
  if(tc===1){const pc=CLASS_ORDEM.find(k=>p[k]===1);return{dir,text:`de ${pc} para ${only}`};}
  if(only){
    const antes=CLASS_ORDEM.filter(k=>k!==only&&p[k]>0).map(k=>`${p[k]} em ${k}`);
    return{dir,text:`as ${tc} ${U(tc)} agora em ${only}`+(antes.length?` (antes ${joinPt(antes)})`:'')};
  }
  const eqU=n=>`${n===1?'equipe':'equipes'}${uni?' '+uni:''}`;
  if(up&&p['Ótimo']>0&&diff['Ótimo']>0)return{dir,text:`de ${p['Ótimo']} para ${c['Ótimo']} ${eqU(c['Ótimo'])} em Ótimo`};
  if(!up&&c['Ótimo']>0&&diff['Ótimo']<0)return{dir,text:`de ${p['Ótimo']} para ${c['Ótimo']} ${eqU(c['Ótimo'])} em Ótimo`};
  const pos=CLASS_ORDEM.filter(k=>diff[k]>0),neg=CLASS_ORDEM.filter(k=>diff[k]<0);
  if(!pos.length||!neg.length)return null;
  const m=pos.reduce((s,k)=>s+diff[k],0);
  const src=up?neg[0]:neg[neg.length-1],dst=up?pos[pos.length-1]:pos[0];
  const verbo=up?(m>1?'passaram':'passou'):(m>1?'caíram':'caiu');
  return{dir,text:`${m} ${U(m)} ${verbo} de ${src} para ${dst}`};
}
// Cada item devolvido carrega .it (o indicador de referência), usado pelo Raio-X para a ação sugerida.
// Prioridades sugeridas (regras fixas, sem IA): indicadores com equipe em Regular primeiro
// (mais equipes e há mais tempo), depois Suficiente, depois o grupo "todo em Bom" mais
// próximo de virar Ótimo e, por fim, o indicador que mais caiu. Máximo de 5.
function buildPrioridades(comp){
  const all=[];comp.tipos.forEach(t=>t.itens.forEach(it=>all.push(it)));
  const quedas=[],regs=[],sufs=[],bons=[];
  all.forEach(it=>{
    const c=it.cur.c,t=it.cur.total;
    if(indDirecao(it)<0){quedas.push(it);return;}
    if(c.Regular>0)regs.push(it);
    else if(c.Suficiente>0)sufs.push(it);
    else if(c.Bom===t)bons.push(it);
  });
  regs.sort((a,b)=>b.cur.c.Regular-a.cur.c.Regular||b.streak-a.streak||a.cur.score-b.cur.score);
  sufs.sort((a,b)=>b.cur.c.Suficiente-a.cur.c.Suficiente||a.cur.score-b.cur.score);
  quedas.sort((a,b)=>(a.cur.score-a.prev.score)-(b.cur.score-b.prev.score));
  const lbl=it=>`${indNomeCurto(it.indicador)} (${it.tipo}):`;
  const eq=n=>n>1?`${n} equipes`:'1 equipe';
  const fReg=it=>{
    const c=it.cur.c,k=c.Regular;
    const subiu=(it.prev&&it.prev.total===it.cur.total)?it.prev.c.Regular-k:0;
    let t=`${eq(k)} ${subiu>0?'ainda ':''}em Regular`;
    if(it.streak>=2)t+=` há ${numExt(it.streak)} quadrimestres`;
    if(subiu>0){
      const ganhos=CLASS_ORDEM.filter(cl=>cl!=='Regular'&&(c[cl]||0)>(it.prev.c[cl]||0));
      const dst=ganhos.length?ganhos[ganhos.length-1]:null;
      t+=`; ${subiu>1?'as que subiram':'a que subiu'}${dst?' para '+dst:''} pode${subiu>1?'m':''} servir de referência`;
    }
    return Object.assign([{t:lbl(it),b:true},{t:' '+t+'.'}],{it});
  };
  const fSuf=it=>Object.assign([{t:lbl(it),b:true},{t:` ${eq(it.cur.c.Suficiente)} em Suficiente.`}],{it});
  const fQueda=it=>{
    const m=descreverMudanca(it.prev.c,it.cur.c,null);
    return Object.assign([{t:lbl(it),b:true},{t:' '+(m?m.text:'piorou em relação ao quadrimestre anterior')+'; vale verificar.'}],{it});
  };
  let bonItem=null;
  if(bons.length){
    const estaveis=bons.filter(it=>indDirecao(it)===0),pool=estaveis.length?estaveis:bons;
    const grupos=new Map();
    pool.forEach(it=>{const key=it.tipo+'|'+it.cur.total;if(!grupos.has(key))grupos.set(key,[]);grupos.get(key).push(it);});
    let best=null;
    grupos.forEach(g=>{if(!best||g[0].cur.total>best[0].cur.total||(g[0].cur.total===best[0].cur.total&&g.length>best.length))best=g;});
    const n=best[0].cur.total,nomes=best.map(it=>indNomeCurto(it.indicador));
    const t=best.length===1
      ?(n>1?`as ${n} equipes em Bom (o mais próximo de virar Ótimo).`:'a equipe está em Bom (o mais próximo de virar Ótimo).')
      :`${n>1?n+' equipes':'a equipe'} em Bom ${best.length===2?'nos dois':'em todos'} (os mais próximos de virar Ótimo).`;
    bonItem=Object.assign([{t:`${joinPt(nomes)} (${best[0].tipo}):`,b:true},{t:' '+t}],{it:best[0],grupo:best});
  }
  const out=[];
  const regTop=regs.slice(0,3);regTop.forEach(it=>out.push(fReg(it)));
  const sufTop=sufs.slice(0,Math.max(0,3-out.length));sufTop.forEach(it=>out.push(fSuf(it)));
  if(bonItem)out.push(bonItem);
  if(quedas.length)out.push(fQueda(quedas[0]));
  const resto=[...regs.slice(regTop.length).map(fReg),...sufs.slice(sufTop.length).map(fSuf),...quedas.slice(1).map(fQueda)];
  while(out.length<5&&resto.length)out.push(resto.shift());
  return out.slice(0,5);
}
// Frase do quadro final ("Se as 2 eSF em Bom subirem para Ótimo em Qualidade, e a eSF em
// Bom no Vínculo (CVAT) também, o repasse mensal aumenta em até:") a partir dos mesmos
// "próximos passos" (subir um nível) usados no Resumo p/ secretário.
function fraseProximoPasso(passos){
  if(!passos.length)return null;
  const top=passos[0].gain;
  const sel=passos.filter((p,i)=>i<3&&p.gain>=0.25*top);
  const TL=Object.fromEntries(TIPOS_EQUIPE.map(t=>[t.k,t.l]));
  const compNome=p=>p.comp==='vin'?'no Vínculo (CVAT)':'em Qualidade';
  const segs=[{t:'Se '}];
  sel.forEach((p,i)=>{
    const n=Math.round(p.n),art=n>1?'as ':'a ',grupo=`${n>1?n+' ':''}${TL[p.tipo]||p.tipo} em ${p.classeAtual}`;
    const verbo=n>1?'subirem':'subir';
    if(i>0)segs.push({t:i===sel.length-1?', e ':', '});
    const mesmo=i>0&&p.classeAtual===sel[0].classeAtual&&p.classeProxima===sel[0].classeProxima;
    if(mesmo){segs.push({t:art},{t:`${grupo} ${compNome(p)}`,b:true},{t:' também'});}
    else{segs.push({t:art},{t:grupo,b:true},{t:` ${verbo} para ${p.classeProxima} ${compNome(p)}`});}
  });
  segs.push({t:', o repasse mensal aumenta em até:'});
  return{segs,total:sel.reduce((s,p)=>s+p.gain,0)};
}

function generatePDF(){
  if(!parsed||!lastRes){return;}
  if(!window.jspdf){alert(PDF_MSG_SEM_LIB);return;}
  const btn=document.getElementById('btn-pdf');
  const prevTxt=btn.textContent;
  btn.textContent='Gerando…';btn.classList.add('disabled');
  try{
    const {jsPDF}=window.jspdf;
    const doc=prepararFontesPdf(new jsPDF({unit:'pt',format:'a4'}));
    const PW=doc.internal.pageSize.getWidth(),PH=doc.internal.pageSize.getHeight();
    const MX=46,tW=PW-2*MX,FOOT_TOP=PH-76;
    const P=PDF_PAL;
    const last=lastRes[lastRes.length-1],prev=lastRes.length>1?lastRes[lastRes.length-2]:null;
    const hasEstrato=!!(lastParams&&lastParams.estrato);
    const muni=parsed.nomeMuni||'Município';
    const destEl=document.getElementById('inp-destinatario');
    const destinatario=destEl?destEl.value.trim():'';
    const comp=indicador?buildIndicadorComparativo(indicador.rows,quadKey(last.quad)):null;
    let y=0;

    const setF=(style,size,color)=>pdfSetF(doc,style,size,color);
    const richLayout=(segs,maxW,size)=>pdfRichLayout(doc,segs,maxW,size);
    const richDraw=(lines,x,y0,size,lh,cNorm,cBold)=>pdfRichDraw(doc,lines,x,y0,size,lh,cNorm,cBold);
    const seta=(x,yc,dir,color)=>pdfSeta(doc,x,yc,dir,color);
    const drawConceito=(c,colX,colW,yc)=>pdfDrawConceito(doc,c,colX,colW,yc);

    // ---- cabeçalho: página 1 institucional leve; páginas 2+ cabeçalho corrido discreto ----
    let contSub=`Avaliação ${qCode(last.quad)}`;
    function newPage(sub){
      doc.addPage();
      if(sub)contSub=sub;
      y=pdfHeaderCont(doc,{mx:MX,muni,tipo:'Relatório do quadrimestre',sub:contSub});
    }
    function ensure(h){if(y+h>FOOT_TOP)newPage();}
    function secTitle(t,desc){
      ensure(desc?72:56);
      y=pdfSecTitle(doc,MX,y,t,desc);
    }

    // tabela limpa (sem fundo chapado no cabeçalho)
    function cleanTable(cols,rows,o={}){
      const fs=o.fs||9.3,rowH=o.rowH||21;
      setF('bold',6.8);
      const headLines=cols.map(c=>c.lines?c.lines.map(x=>String(x).toUpperCase()):doc.splitTextToSize(String(c.label).toUpperCase(),c.w-10));
      const nl=Math.max(...headLines.map(l=>l.length)),headH=10+nl*8.5;
      ensure(headH+rowH*Math.min(rows.length,3));
      let cx=MX;
      cols.forEach((c,i)=>{
        const L=headLines[i];
        setF('bold',6.8,P.MUTED);
        L.forEach((ln,j)=>{
          const ty=y+headH-6-(L.length-1-j)*8.5;
          const tx=c.align==='right'?cx+c.w-6:c.align==='center'?cx+c.w/2:cx+6;
          doc.text(ln,tx,ty,{align:c.align||'left'});
        });
        cx+=c.w;
      });
      y+=headH;
      doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.9);doc.line(MX,y,MX+tW,y);
      rows.forEach(r=>{
        ensure(rowH);
        let cx2=MX;
        cols.forEach(c=>{
          const v=r[c.key];const cell=(v&&typeof v==='object')?v:{t:v==null?'':String(v)};
          setF(cell.b?'bold':'normal',fs,cell.c||P.INK);
          const tx=c.align==='right'?cx2+c.w-6:c.align==='center'?cx2+c.w/2:cx2+6;
          doc.text(cell.t,tx,y+rowH/2+3.2,{align:c.align||'left'});
          cx2+=c.w;
        });
        y+=rowH;
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.6);doc.line(MX,y,MX+tW,y);
      });
    }

    // ================= PÁGINA 1 =================
    const subP1=[parsed.uf||'',`Avaliação ${qCode(last.quad)}`,'Saúde Brasil 360 (Portaria GM/MS nº 3.493/2024)'].filter(Boolean).join('  |  ');
    y=pdfHeaderCapa(doc,{
      mx:MX,
      tipo:'Relatório do quadrimestre',
      muni,
      sub:subP1,
      destinatario
    });

    // diferenças sempre calculadas sobre os valores já arredondados que aparecem impressos
    const R0=v=>Math.round(v||0);
    const delta=prev?R0(last.total)-R0(prev.total):0;
    const dir=!prev?0:(delta>0?1:(delta<0?-1:0));
    secTitle(!prev?'Repasse mensal neste quadrimestre'
      :dir>0?'O repasse subiu neste quadrimestre':dir<0?'O repasse caiu neste quadrimestre':'O repasse se manteve neste quadrimestre');
    setF('normal',10,P.SUB);
    doc.text('Repasse federal mensal estimado da APS, conforme o relatório mais recente do SIAPS:',MX,y);
    y+=34;
    setF('titulo',31,P.NAVY);
    const bigTxt=fmtBRL(last.total)+(hasEstrato?'':' *');
    doc.text(bigTxt,MX,y);
    const bigW=doc.getTextWidth(bigTxt);
    if(prev){
      const chipTxt=dir===0?`sem alteração frente ao ${qCode(prev.quad)}`
        :`${dir>0?'+':'-'} ${fmtBRL(Math.abs(delta))} / mês frente ao ${qCode(prev.quad)}`;
      setF('bold',9);
      const cw=doc.getTextWidth(chipTxt)+18,ch=20,cx=MX+bigW+16,cy=y-17;
      doc.setFillColor(...hex2rgb(dir>0?P.GREEN_BG:dir<0?P.RED_BG:P.SURFACE));
      doc.roundedRect(cx,cy,cw,ch,2.5,2.5,'F');
      setF('bold',9,dir>0?P.GREEN:dir<0?P.RED:P.MUTED);
      doc.text(chipTxt,cx+9,cy+13.2);
    }
    y+=19;
    let antes;
    if(prev){
      const iguais=[];
      for(let i=lastRes.length-2;i>=0;i--){if(R0(lastRes[i].total)===R0(prev.total))iguais.unshift(qCode(lastRes[i].quad));else break;}
      antes=`Antes: ${fmtBRL(prev.total)}/mês (${joinPt(iguais)}).`;
      if(dir>0)antes+=` O ganho representa cerca de ${fmtBRL(delta*4)} a mais no quadrimestre.`;
      else if(dir<0)antes+=` A queda representa cerca de ${fmtBRL(-delta*4)} a menos no quadrimestre.`;
    }else{
      antes=`Primeira avaliação disponível no relatório (${qCode(last.quad)}), cerca de ${fmtBRL(last.total*4)} no quadrimestre.`;
    }
    if(!hasEstrato)antes+=' * Sem o Componente Fixo/IED: o estrato do município não foi selecionado no painel.';
    setF('normal',8.8,P.MUTED);
    const antesL=doc.splitTextToSize(antes,tW);
    antesL.forEach((ln,i)=>doc.text(ln,MX,y+i*11));
    y+=antesL.length*11+6;
    // aviso de estimativa junto do valor
    y+=desenharAvisoEstimativa(doc,MX,y,tW,avisoEstimativaPdf(parsed.rows,lastParams||{}),{fs:7.8})+14;

    // ---- 4 indicadores-resumo em grade tabular limpa (sem caixas cinzas nem azul genérico) ----
    const gap=Math.max(0,R0(last.potencial)-R0(last.total));
    const pct=last.potencial>0?Math.round(last.total/last.potencial*100):100;
    const tileSub=(cur,old)=>{
      if(!prev)return{t:'',c:P.MUTED};
      const d=R0(cur)-R0(old);
      if(d===0)return{t:'sem alteração',c:P.MUTED};
      return{t:`${d>0?'+':'-'} ${fmtBRL(Math.abs(d))} (era ${fmtBRL(old)})`,c:d>0?P.GREEN:P.RED,b:true};
    };
    const tiles=[
      {lbl:'Qualidade',val:fmtBRL(last.qual),sub:tileSub(last.qual,prev?prev.qual:0)},
      {lbl:'Vínculo (CVAT)',val:fmtBRL(last.vin),sub:tileSub(last.vin,prev?prev.vin:0)},
      {lbl:'Fixo / IED',val:hasEstrato?fmtBRL(last.fixo):'—',sub:hasEstrato?tileSub(last.fixo,prev?prev.fixo:0):{t:'estrato IED não selecionado',c:P.MUTED}},
      {lbl:'Do potencial máximo',val:`${pct}%`,sub:{t:gap>0?`margem de ${fmtBRL(gap)}/mês`:'todas as equipes em Ótimo',c:P.MUTED}}
    ];
    const colW4=tW/4;
    tiles.forEach(t=>{
      let fs=7.6;setF(t.sub.b?'bold':'normal',fs);
      while(t.sub.t&&doc.getTextWidth(t.sub.t)>colW4-14&&fs>6.5){fs-=0.2;doc.setFontSize(fs);}
      t.subFs=fs;t.subL=t.sub.t?doc.splitTextToSize(t.sub.t,colW4-14):[];
    });
    const TH=46+Math.max(1,...tiles.map(t=>t.subL.length))*9.5;
    ensure(TH+10);
    doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.7);
    doc.line(MX,y,MX+tW,y);
    doc.line(MX,y+TH,MX+tW,y+TH);
    tiles.forEach((t,i)=>{
      const tx=MX+i*colW4;
      if(i>0){
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.7);
        doc.line(tx,y+6,tx,y+TH-6);
      }
      const px=i===0?tx:tx+10;
      setF('normal',8,P.SUB);doc.text(t.lbl,px,y+14);
      setF('titulo',14.5,P.NAVY);doc.text(t.val,px,y+33);
      setF(t.sub.b?'bold':'normal',t.subFs,t.sub.c);
      t.subL.forEach((ln,j)=>doc.text(ln,px,y+46+j*9.5));
    });
    y+=TH+14;

    // ---- margem em aberto por quadrimestre em faixa tabular limpa (sem pílulas rosadas) ----
    {
      const itens=lastRes.slice(-6).map(r=>{const g=Math.max(0,R0(r.potencial)-R0(r.total));return{q:qShort(r.quad),v:g>0?fmtBRL(g):'R$ 0',g};});
      setF('bold',8.2,P.SUB);doc.text('Margem mensal abaixo do potencial máximo por quadrimestre:',MX,y+8);
      y+=14;
      const sw=tW/itens.length,rh=26;
      doc.setFillColor(...hex2rgb(P.SURFACE));
      doc.rect(MX,y,tW,rh,'F');
      doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.6);
      doc.line(MX,y,MX+tW,y);doc.line(MX,y+rh,MX+tW,y+rh);
      let fs=8.3;
      while(!itens.every(it=>{setF('bold',fs);return doc.getTextWidth(it.v)+10<=sw;})&&fs>6.6)fs-=0.2;
      itens.forEach((it,i)=>{
        const cx=MX+i*sw;
        if(i>0){doc.setDrawColor(...hex2rgb(P.LINE2));doc.line(cx,y+4,cx,y+rh-4);}
        setF('normal',7.2,P.MUTED);doc.text(it.q,cx+sw/2,y+10,{align:'center'});
        setF('bold',fs,it.g>0?P.RED:P.GREEN);doc.text(it.v,cx+sw/2,y+21,{align:'center'});
      });
      y+=rh+24;
    }

    // ---- classificação das equipes ----
    const clsCounts=(quad,field)=>{
      const c={Regular:0,Suficiente:0,Bom:0,'Ótimo':0};
      parsed.rows.forEach(r=>{if(r.quad===quad&&c[r.classe]!==undefined)c[r.classe]+=(+r[field]||0);});
      return c;
    };
    const LINHAS=[
      {k:'esf',f:'qEsf',lbl:'eSF (Saúde da Família)',comp:'qual'},
      {k:'eap',f:'qEap',lbl:'eAP (Atenção Primária)',comp:'qual'},
      {k:'esb',f:'qEsb',lbl:'eSB (Saúde Bucal)',comp:'qual'},
      {k:'emulti',f:'qEmulti',lbl:'eMulti (Multiprofissional)',comp:'qual'},
      {k:'esfr',f:'qEsfr',lbl:'eSFR (Saúde da Família Ribeirinha)',comp:'qual'},
      {k:'eapp',f:'qEapp',lbl:'eAPP (Atenção Primária Prisional)',comp:'qual'},
      {k:'ecr',f:'qEcr',lbl:'eCR (Consultório na Rua)',comp:'qual'},
      {k:'esf',f:'vEsf',lbl:'Vínculo (CVAT) · eSF',comp:'vin'},
      {k:'eap',f:'vEap',lbl:'Vínculo (CVAT) · eAP',comp:'vin'}
    ].map(L=>({...L,cur:clsCounts(last.quad,L.f),prev:prev?clsCounts(prev.quad,L.f):null}))
     .filter(L=>clsTotal(L.cur)>0);
    if(LINHAS.length){
      secTitle('Classificação das equipes em Qualidade e Vínculo');
      const temSuf=LINHAS.some(L=>L.cur.Suficiente>0),temReg=LINHAS.some(L=>L.cur.Regular>0);
      const qc=qShort(last.quad),qp=prev?qShort(prev.quad):null;
      const countCols=[];
      if(prev)countCols.push({key:'otP',cls:'Ótimo',q:qp});
      countCols.push({key:'otC',cls:'Ótimo',q:qc},{key:'bomC',cls:'Bom',q:qc});
      if(temSuf)countCols.push({key:'sufC',cls:'Suficiente',q:qc});
      if(temReg)countCols.push({key:'regC',cls:'Regular',q:qc});
      setF('bold',6.8);
      const W=t=>doc.getTextWidth(String(t).toUpperCase());
      const TIPO_MIN=128,wEq=Math.max(W('Equipes')+14,tW*0.08);
      countCols.forEach(c=>{c.one=Math.max(44,W(`${c.cls} · ${c.q}`)+14);c.two=Math.max(38,Math.max(W(c.cls),W(c.q))+14);});
      const margOne=Math.max(W('Margem até tudo Ótimo')+14,tW*0.2),margTwo=Math.max(W('Margem até'),W('tudo Ótimo'))+14;
      let two=false,margTwoUse=false;
      const sum=k=>countCols.reduce((acc,c)=>acc+c[k],0);
      if(tW-wEq-margOne-sum('one')<TIPO_MIN)two=true;
      const cntSum=sum(two?'two':'one');
      if(tW-wEq-margOne-cntSum<TIPO_MIN)margTwoUse=true;
      const wMarg=margTwoUse?margTwo:margOne;
      const sobra=tW-wEq-wMarg-cntSum;
      const wTipo=Math.max(TIPO_MIN,Math.min(tW*0.29,sobra));
      const extra=Math.max(0,sobra-wTipo)/countCols.length;
      const cols=[{key:'tipo',label:'Tipo de equipe',w:wTipo},{key:'n',label:'Equipes',w:wEq,align:'center'},
        ...countCols.map(c=>({key:c.key,lines:two?[c.cls,c.q]:[`${c.cls} · ${c.q}`],w:c[two?'two':'one']+extra,align:'center'})),
        {key:'marg',lines:margTwoUse?['Margem até','tudo Ótimo']:['Margem até tudo Ótimo'],w:wMarg,align:'right'}];
      const rows=LINHAS.map(L=>{
        const bt=last.byType[L.k]||{};
        const marg=Math.max(0,L.comp==='vin'?(bt.vinOt||0)-(bt.vin||0):(bt.qualOt||0)-(bt.qual||0));
        const otC=L.cur['Ótimo'],otP=L.prev?L.prev['Ótimo']:null;
        return{tipo:L.lbl,n:String(clsTotal(L.cur)),
          otP:otP==null?'':String(otP),
          otC:{t:String(otC),b:otP!=null&&otC!==otP,c:otP!=null&&otC<otP?P.RED:P.INK},
          bomC:String(L.cur.Bom),sufC:String(L.cur.Suficiente),regC:String(L.cur.Regular),
          marg:marg>0.5?`${fmtBRL(marg)}/mês`:'R$ 0'};
      });
      cleanTable(cols,rows);
      const notas=[];
      if(!temSuf&&!temReg)notas.push('Nenhuma equipe ficou em Suficiente ou Regular na nota final.');
      if(prev){
        const qualPrev=LINHAS.filter(L=>L.comp==='qual'&&L.prev).map(L=>L.prev);
        const tot=qualPrev.reduce((s,c)=>s+clsTotal(c),0);
        const unica=tot?CLASS_ORDEM.find(k=>qualPrev.reduce((s,c)=>s+c[k],0)===tot):null;
        if(unica)notas.push(`No ${qp}, todas as equipes de Qualidade estavam em ${unica}.`);
      }
      if(notas.length){
        y+=14;setF('normal',8.5,P.MUTED);
        const nl=doc.splitTextToSize(notas.join(' '),tW);
        nl.forEach((ln,i)=>doc.text(ln,MX,y+i*11));
        y+=(nl.length-1)*11;
      }
      {
        // equipes a menos no relatório: quadro plano com borda fina completa (sem border-left)
        const pa=analisarPerdaEquipes(lastRes,parsed.rows,0);
        if(pa&&(pa.recente.length||pa.antiga.length)){
          y+=notas.length?12:10;
          const compPerda=perdaCompensacao(pa,true);
          const t1=perdaTexto(pa)+'.';
          const t2=`Vale verificar se houve descredenciamento, desativação no CNES ou falta de envio de produção, pois o Componente Fixo/IED depende disso.${compPerda?' '+compPerda:''}`;
          const PX=12,BW=tW-PX*2;
          setF('bold',8.8);const l1=doc.splitTextToSize(t1,BW);
          setF('normal',8.5);const l2=doc.splitTextToSize(t2,BW);
          const bh=12+13+l1.length*11+4+l2.length*10.6+8;
          ensure(bh+6);
          doc.setFillColor(...hex2rgb(P.AMBER_BG));
          doc.setDrawColor(...hex2rgb(P.AMBER_LINE));doc.setLineWidth(0.7);
          doc.roundedRect(MX,y,tW,bh,2.5,2.5,'FD');
          setF('bold',8.8,P.AMBER);doc.text('Equipes a menos no relatório',MX+PX,y+16);
          let ay=y+30;
          setF('bold',8.8,P.INK);l1.forEach((ln,i)=>doc.text(ln,MX+PX,ay+i*11));ay+=l1.length*11+4;
          setF('normal',8.5,P.SUB);l2.forEach((ln,i)=>doc.text(ln,MX+PX,ay+i*10.6));
          y+=bh-10;
        }
      }
      y+=28;
    }

    // ---- o que puxou a mudança (precisa do relatório por indicador com 2 quadrimestres) ----
    if(comp&&comp.prevKey!=null){
      const ups=[],downs=[];
      comp.tipos.forEach(t=>t.itens.forEach(it=>{
        if(!it.prev)return;
        const m=descreverMudanca(it.prev.c,it.cur.c,it.tipo);
        if(!m)return;
        (m.dir>0?ups:downs).push({nome:indNomeCurto(it.indicador),text:m.text,dir:m.dir});
      }));
      let itens=dir>0?ups:dir<0?downs:[...ups,...downs];
      if(!itens.length)itens=[...ups,...downs];
      secTitle(dir>0?'O que puxou a melhora':dir<0?'O que puxou a queda':'O que mudou nos indicadores');
      if(!itens.length){
        setF('normal',9.5,P.MUTED);
        doc.text(`Nenhum indicador mudou de conceito entre ${qCodeKey(comp.prevKey)} e ${qCodeKey(comp.curKey)}.`,MX,y);
        y+=24;
      }else{
        itens=itens.slice(0,10);
        const colW=(tW-24)/2,FS=9.8,LH=13;
        for(let i=0;i<itens.length;i+=2){
          const par=[itens[i],itens[i+1]].filter(Boolean).map(it=>({it,lines:richLayout([{t:it.nome+':',b:true},{t:' '+it.text}],colW-14,FS)}));
          const h=Math.max(...par.map(p=>p.lines.length))*LH;
          if(y+h+22>FOOT_TOP){
            const resto=itens.length-i;
            setF('normal',8.6,P.MUTED);
            doc.text(`Mais ${resto} ${resto>1?'outros indicadores mudaram':'outro indicador mudou'} (detalhe na tabela de indicadores a seguir).`,MX,y);
            y+=16;break;
          }
          par.forEach((p,j)=>{
            const x=MX+j*(colW+24);
            seta(x,y-3.5,p.it.dir,p.it.dir>0?P.GREEN:P.RED);
            richDraw(p.lines,x+13,y,FS,LH,P.SUB,P.INK);
          });
          y+=h+9;
        }
        y+=10;
      }
    }

    // ---- quadro final: ganho no próximo quadrimestre (corporativo contido, sem neon) ----
    function quadroSpec(){
      const passos=computeProximosPassos(parsed.rows,last.quad,lastParams||{});
      const fr=fraseProximoPasso(passos);
      const segs=fr?fr.segs:[{t:'Todas as equipes já estão em Ótimo em Vínculo e Qualidade. O foco agora é '},{t:'manter essa classificação',b:true},{t:' nos próximos quadrimestres.'}];
      const big=fr?`+ ${fmtBRL(fr.total)}/mês`:'Tudo em Ótimo';
      const lines=richLayout(segs,tW*0.58-24,10);
      return{lines,big,bh:Math.max(62,lines.length*13.8+28)};
    }
    function quadroProximoPasso(){
      const q=quadroSpec(),FS=10,LH=13.8,bh=q.bh;
      ensure(bh+8);
      doc.setFillColor(...hex2rgb(P.SURFACE));
      doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.7);
      doc.roundedRect(MX,y,tW,bh,2.5,2.5,'FD');
      doc.setFillColor(...hex2rgb(P.NAVY));
      doc.rect(MX,y,tW,2.5,'F');
      richDraw(q.lines,MX+18,y+(bh-q.lines.length*LH)/2+10,FS,LH,P.SUB,P.INK);
      let bs=21;setF('titulo',bs);
      const maxBig=tW*0.42-26;
      while(doc.getTextWidth(q.big)>maxBig&&bs>13){bs-=1;doc.setFontSize(bs);}
      setF('titulo',bs,P.GREEN);doc.text(q.big,PW-MX-18,y+bh/2+bs*0.35,{align:'right'});
      y+=bh+14;
    }

    // prioridades sugeridas + quadro final (numeração tipográfica limpa, sem bolinhas)
    function blocoPrioridades(){
      const prios=buildPrioridades(comp);
      {
        const pl=prios.map(sg=>richLayout(sg,tW-24,9.8));
        const need=(prios.length?26+pl.reduce((acc,l)=>acc+l.length*13.2+15,0):0)+quadroSpec().bh+14;
        if(y+need>FOOT_TOP&&need<FOOT_TOP-90)newPage();
      }
      if(prios.length){
        secTitle('Prioridades sugeridas para o próximo quadrimestre');
        const FS=9.8,LH=13.2,TX=MX+22,TWd=tW-22;
        prios.forEach((segs,i)=>{
          const lines=richLayout(segs,TWd,FS);
          const h=lines.length*LH+11;
          ensure(h+4);
          setF('titulo',10,P.NAVY);doc.text(`${i+1}.`,MX,y);
          richDraw(lines,TX,y,FS,LH,P.SUB,P.INK);
          y+=lines.length*LH+3;
          doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.6);doc.line(MX,y,MX+tW,y);
          y+=11.5;
        });
        y+=4;
      }
      quadroProximoPasso();
    }

    if(!comp){
      quadroProximoPasso();
    }else{
      blocoPrioridades();
      // ================= PÁGINA 2 — indicador por indicador =================
      const temPrev=comp.prevKey!=null;
      const temBarra=comp.tipos.some(g=>g.itens.some(it=>it.cur.total>6||(it.prev&&it.prev.total>6)));
      newPage(`Indicadores de Qualidade · ${temPrev?`${qCodeKey(comp.prevKey)} × ${qCodeKey(comp.curKey)}`:qCodeKey(comp.curKey)}`);
      secTitle(temPrev?'Conceito por indicador':`Conceito por indicador em ${qCodeKey(comp.curKey)}`);
      const wEq=46,wQ=96,wTend=temPrev?76:0;
      const wInd=tW-wEq-wQ*(temPrev?2:1)-wTend;
      const cols=[{l:'Equipe',w:wEq},{l:'Indicador',w:wInd}];
      if(temPrev)cols.push({l:qShortKey(comp.prevKey),w:wQ,c:true});
      cols.push({l:qShortKey(comp.curKey),w:wQ,c:true});
      if(temPrev)cols.push({l:'Tendência',w:wTend});
      const drawIndHead=()=>{
        let cx=MX;
        setF('bold',6.8,P.MUTED);
        cols.forEach(c=>{doc.text(c.l.toUpperCase(),c.c?cx+c.w/2:cx+6,y+10,{align:c.c?'center':'left'});cx+=c.w;});
        y+=18;
        doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.9);doc.line(MX,y,MX+tW,y);
      };
      drawIndHead();
      comp.tipos.forEach(grupo=>{
        grupo.itens.forEach((it,idx)=>{
          setF('normal',9.1);
          const nomeL=doc.splitTextToSize(indNomeTabela(it.indicador),wInd-10);
          const rh=Math.max(18.5,nomeL.length*10.5+8);
          if(y+rh>FOOT_TOP){newPage();drawIndHead();}
          const yc=y+rh/2;
          let cx=MX;
          if(idx===0){setF('bold',9.3,P.NAVY);doc.text(grupo.tipo,cx+6,yc+3.2);}
          cx+=wEq;
          setF('normal',9.1,P.INK);
          nomeL.forEach((ln,i)=>doc.text(ln,cx+6,yc+3.2-(nomeL.length-1)*5.25+i*10.5));
          cx+=wInd;
          if(temPrev){drawConceito(it.prev?it.prev.c:null,cx,wQ,yc);cx+=wQ;}
          drawConceito(it.cur.c,cx,wQ,yc);cx+=wQ;
          if(temPrev){
            const d=indDirecao(it);
            if(!it.prev){setF('normal',8.5,P.MUTED);doc.text('novo',cx+6,yc+3.2);}
            else if(d===0){setF('normal',8.5,P.MUTED);doc.text('igual',cx+6,yc+3.2);}
            else{
              seta(cx+6,yc,d,d>0?P.GREEN:P.RED);
              setF('bold',8.5,d>0?P.GREEN:P.RED);doc.text(d>0?'melhorou':'piorou',cx+16,yc+3.2);
            }
          }
          y+=rh;
          const ultimoDoGrupo=idx===grupo.itens.length-1;
          doc.setDrawColor(...hex2rgb(ultimoDoGrupo?P.LINE:P.LINE2));doc.setLineWidth(ultimoDoGrupo?0.8:0.6);
          doc.line(MX,y,MX+tW,y);
        });
      });
      // legenda unificada
      y+=14;ensure(temBarra?32:20);
      y=pdfLegendaConceito(doc,MX,y,temBarra);
    }

    // ---- rodapé institucional unificado ----
    const fontes=comp
      ?'Fonte: SIAPS (relatórios públicos “Vínculo e Acompanhamento Territorial e Qualidade” e “Qualidade – Conceito obtido por indicador”)'
      :'Fonte: SIAPS (relatório público “Vínculo e Acompanhamento Territorial e Qualidade”)';
    const rodTxt=`${fontes}; PDF gerado em ${new Date().toLocaleDateString('pt-BR')}. Metodologia da Governança Brasil (Portaria GM/MS nº 3.493/2024); não substitui a conciliação com o Fundo Municipal, o e-Gestor nem os demonstrativos oficiais do FNS. ${AVISO_IA}`;
    pdfRodape(doc,{
      mx:MX,
      avisoTopo:'Os valores podem divergir dos registrados no Fundo Municipal de Saúde do município.',
      rodTxt
    });

    const pdfFilenameFull='Resultado_APS_'+slugify(muni)+'_'+qCode(last.quad)+'.pdf';
    doc.save(pdfFilenameFull);
    offerPdfFallback(doc,pdfFilenameFull,'pdf-fallback-full');
  }catch(err){
    console.error(err);
    alert('Não foi possível gerar o PDF: '+err.message);
  }finally{
    btn.textContent=prevTxt;btn.classList.remove('disabled');
  }
}
