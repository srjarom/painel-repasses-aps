/* Aba Diagnóstico da tela do município: pontos de atenção e sugestões de agenda. */

/* =========================================================================
   DIAGNÓSTICO E OPORTUNIDADES
   Lê a série histórica (todos os quadrimestres do arquivo) e aponta padrões
   que sinalizam valor em uma agenda técnica presencial — sem depender de
   nenhum dado que o relatório público do SIAPS não traga (não há INE nem
   nome de equipe nesse relatório; o diagnóstico trabalha por tipo de equipe).
   ========================================================================= */
const DIAG_META={
  estagnacao:{label:'Estagnação',plural:'em estagnação',cor:'var(--suficiente)'},
  gap:{label:'Margem em aberto',plural:'com margem em aberto',cor:'var(--otimo)'},
  queda:{label:'Queda de desempenho',plural:'em queda',cor:'var(--regular)'},
  anomalia:{label:'Ponto a confirmar',plural:'a confirmar',cor:'var(--regular)'},
  cvat:{label:'Vínculo (CVAT)',plural:'em CVAT',cor:'var(--teal)'}
};
// nota de fonte/programa anexada a toda sugestão de agenda copiável — muitos municípios ainda chamam
// o programa de "novo financiamento da Atenção Primária" e não pelo nome comercial "Saúde Brasil 360",
// então reforçamos os dois nomes, além de deixar claro que a observação vem de relatório público do SIAPS.
function withSourceNote(text){
  return `Pelo relatório público do SIAPS (Saúde Brasil 360 / novo financiamento da APS), ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}
function diagnose(res,hasEstrato){
  const order=TIPOS_EQUIPE.map(t=>t.k);   // tipos que o município não tem são pulados logo abaixo (maxN=0)
  const last=res[res.length-1];
  const muni=parsed&&parsed.nomeMuni?parsed.nomeMuni:'seu município';
  const perdaDiag=parsed?analisarPerdaEquipes(res,parsed.rows,0):null;
  const finds=[];
  order.forEach(k=>{
    const meta=TYPE_META[k];
    const maxN=Math.max(0,...res.map(r=>(r.byType[k]||{}).n||0));
    if(!maxN)return; // tipo de equipe nunca apareceu no arquivo deste município
    const series=res.map(r=>{
      const t=r.byType[k]||{n:0,total:0,potencial:0,gap:0};
      const dist=r.cd[k]||{};
      const distTotal=CO.reduce((s,c)=>s+(dist[c]||0),0);
      const badN=(dist['Suficiente']||0)+(dist['Regular']||0);
      const boaN=(dist['Ótimo']||0)+(dist['Bom']||0);
      return{quad:r.quad,n:t.n,total:t.total,potencial:t.potencial,gap:t.gap,distTotal,badN,boaN,dist,
        badPct:distTotal?badN/distTotal:0,boaPct:distTotal?boaN/distTotal:0};
    });
    const lastS=series[series.length-1];
    const prevS=series.length>1?series[series.length-2]:null;
    // histórico curto (até 5 quadrimestres com dados) para dar contexto visual a cada ponto do diagnóstico
    const historico=series.filter(s=>s.distTotal>0).slice(-5);
    const startIdx=finds.length;

    // A) Estagnação — desempenho baixo (Suficiente/Regular) mantido nos últimos quadrimestres disponíveis
    const janela=series.slice(-3).filter(s=>s.distTotal>0);
    if(janela.length>=2&&janela.every(s=>s.badPct>=0.34)){
      finds.push({
        k,kind:'estagnacao',severity:3+lastS.badPct,
        title:`${lastS.badN} de ${lastS.distTotal} equipes em Suficiente ou Regular`,
        detail:`Permanecem nessa faixa há ${janela.length} quadrimestres seguidos (${janela.map(s=>s.quad).join(', ')}). O padrão é recorrente, não pontual.`,
        impacto:null,
        grupoMargem:lastS.gap>0?lastS.gap:null,
        copy:`Notamos que ${lastS.badN} de ${lastS.distTotal} equipes de ${meta.full} (${meta.label}) de ${muni} seguem em Suficiente ou Regular há ${janela.length} quadrimestres${lastS.gap>0?`, com margem estimada de ${fmtBRL(lastS.gap)}/mês`:''}. Podemos agendar uma conversa técnica da Governança Brasil para revisar as causas com a equipe?`
      });
    }

    // B) Maior gap financeiro (só faz sentido com estrato selecionado, senão o Fixo/IED fica de fora da conta)
    if(hasEstrato&&lastS.potencial>0&&lastS.gap>0&&(lastS.gap/lastS.potencial)>=0.08){
      finds.push({
        k,kind:'gap',severity:2+(lastS.gap/lastS.potencial),
        title:`${Math.round(lastS.gap/lastS.potencial*100)}% do potencial ainda não capturado`,
        detail:`Hoje recebem ${fmtBRL(lastS.total)}/mês e podem chegar a ${fmtBRL(lastS.potencial)}/mês com todas as equipes em Ótimo (margem de ${fmtBRL(lastS.gap)}/mês).`,
        impacto:null,
        grupoMargem:lastS.gap,
        copy:`Em ${last.quad}, as equipes de ${meta.full} (${meta.label}) de ${muni} têm margem estimada de ${fmtBRL(lastS.gap)}/mês até o potencial máximo (${fmtBRL(lastS.total)} atuais frente a ${fmtBRL(lastS.potencial)} com desempenho Ótimo). Podemos montar uma agenda técnica para trabalhar esse ganho?`
      });
    }

    // C) Queda de tendência — proporção em Ótimo/Bom caiu 15pp ou mais no último quadrimestre
    if(prevS&&prevS.distTotal>0&&lastS.distTotal>0){
      const queda=prevS.boaPct-lastS.boaPct;
      if(queda>=0.15){
        finds.push({
          k,kind:'queda',severity:2+queda,
          title:`Ótimo/Bom caiu de ${Math.round(prevS.boaPct*100)}% para ${Math.round(lastS.boaPct*100)}%`,
          detail:`Comparação entre ${prevS.quad} e ${lastS.quad}. Vale apurar o que mudou antes que o padrão se repita.`,
          impacto:null,
          grupoMargem:lastS.gap>0?lastS.gap:null,
          copy:`A proporção de equipes de ${meta.full} (${meta.label}) de ${muni} em Ótimo ou Bom caiu de ${Math.round(prevS.boaPct*100)}% (${prevS.quad}) para ${Math.round(lastS.boaPct*100)}% (${lastS.quad}). Podemos agendar uma agenda técnica para identificar a causa antes do próximo fechamento?`
        });
      }
    }

    // D) Indicador zerado/anômalo — equipes que somem do relatório (todas ou parte), ou tipo 100% em Suficiente/Regular
    const perdaK=perdaDiag&&perdaDiag.recente.find(x=>x.k===k&&x.para>0);
    if(perdaK){
      finds.push({
        k,kind:'anomalia',severity:4.5+Math.min(1,perdaK.n/Math.max(1,perdaK.de)),
        title:`${perdaK.n} equipe${perdaK.n>1?'s':''} a menos no relatório`,
        detail:`Eram ${perdaK.de} em ${perdaDiag.prevQuad} e ${perdaK.para} em ${lastS.quad} (impacto estimado de −${fmtBRL(perdaK.impacto)}/mês no Fixo/IED). Pode ser descredenciamento, desativação no CNES, falta de envio de produção ou equipe não avaliada; vale confirmar no e-Gestor AB e no CNES.`,
        impacto:perdaK.impacto,
        impactoLbl:`Impacto −${fmtBRL(perdaK.impacto)}/mês`,
        grupoMargem:lastS.gap>0?lastS.gap:null,
        copy:`${muni} tinha ${perdaK.de} equipe(s) de ${meta.full} (${meta.label}) no SIAPS em ${perdaDiag.prevQuad} e ${perdaK.para} em ${lastS.quad}, com redução estimada de ${fmtBRL(perdaK.impacto)}/mês. Pode ser descredenciamento, falta de envio de produção ou equipe não avaliada. Podemos revisar isso junto à coordenação?`
      });
    }else if(prevS&&prevS.n>0&&lastS.n===0){
      finds.push({
        k,kind:'anomalia',severity:5,
        title:`Parou de aparecer no relatório em ${lastS.quad}`,
        detail:`Todas as equipes ${meta.label} (${prevS.n} em ${prevS.quad}) deixaram de aparecer em ${lastS.quad}. Antes de assumir perda real, confirme se houve encerramento ou falha no envio de produção.`,
        impacto:null,
        grupoMargem:null,
        copy:`As ${prevS.n} equipe(s) de ${meta.full} (${meta.label}) de ${muni} presentes em ${prevS.quad} não apareceram no SIAPS de ${lastS.quad}. Vale confirmar se houve falha no envio de produção antes de assumir perda de repasse. Podemos agendar uma checagem técnica?`
      });
    }else if(lastS.distTotal>0&&lastS.badPct>=0.999){
      finds.push({
        k,kind:'anomalia',severity:4,
        title:`Nenhuma equipe em Ótimo ou Bom em ${lastS.quad}`,
        detail:`100% das equipes ${meta.label} ficaram em Suficiente ou Regular. Pode ser desempenho real ou falha de registro/envio de produção; confirme com a equipe antes de agir.`,
        impacto:null,
        grupoMargem:lastS.gap>0?lastS.gap:null,
        copy:`Em ${lastS.quad}, nenhuma equipe de ${meta.full} (${meta.label}) de ${muni} atingiu Ótimo ou Bom. Como pode ser desempenho real ou falha de registro, sugerimos uma agenda técnica rápida para confirmar a causa. Podemos agendar?`
      });
    }

    // E) Oportunidade específica em CVAT — só existe para ESF/eAP
    if(k==='esf'||k==='eap'){
      const tCvat=last.byType[k];
      const vinGap=Math.max(0,tCvat.vinOt-tCvat.vin);
      if(tCvat.vinOt>0&&(vinGap/tCvat.vinOt)>=0.08){
        finds.push({
          k,kind:'cvat',severity:2+(vinGap/tCvat.vinOt),
          title:`${Math.round(vinGap/tCvat.vinOt*100)}% do potencial de Vínculo (CVAT) em aberto`,
          detail:`O Vínculo está em ${fmtBRL(tCvat.vin)}/mês, com margem de ${fmtBRL(vinGap)}/mês até Ótimo. Esse componente reflete atualização de cadastros, vínculo das famílias à equipe e acompanhamento territorial.`,
          impacto:vinGap,
          impactoLbl:`CVAT: ${fmtBRL(vinGap)}/mês`,
          grupoMargem:lastS.gap>0?lastS.gap:null,
          copy:`No componente de Vínculo e Acompanhamento Territorial (CVAT), as equipes de ${meta.full} (${meta.label}) de ${muni} têm margem estimada de ${fmtBRL(vinGap)}/mês até a classificação Ótimo. Sugerimos uma agenda técnica focada em atualização dos cadastros no e-SUS/CDS, revisão do vínculo das famílias por equipe e registro das visitas domiciliares pelos ACS. Podemos agendar?`
        });
      }
    }

    // anexa o histórico curto e a nota de fonte/programa a todos os pontos encontrados para este
    // tipo de equipe, para que o quadro mostre o movimento ao longo dos quadrimestres (não só o
    // número isolado) e para que toda sugestão de agenda copiável já cite a fonte e os dois nomes do programa
    for(let i=startIdx;i<finds.length;i++){
      finds[i].historico=historico;
      finds[i].copy=withSourceNote(finds[i].copy);
    }
  });
  finds.sort((a,b)=>b.severity-a.severity);
  return finds;
}
function renderDiagHist(historico){
  if(!historico||historico.length<2)return'';
  const rows=historico.map((s,i)=>{
    const bar=CO.map(c=>{const n=(s.dist&&s.dist[c])||0;if(!n)return'';const w=(n/s.distTotal*100).toFixed(1);return `<span style="width:${w}%;background:${CC[c]}" title="${c}: ${n}"></span>`;}).join('');
    const isLast=i===historico.length-1;
    return `<div class="dh-row${isLast?' is-last':''}"><span class="dh-q">${abbrevQuad(s.quad)}</span><span class="dh-bar">${bar}</span><span class="dh-pct">${Math.round(s.boaPct*100)}%</span></div>`;
  }).join('');
  return `<div class="diag-hist"><div class="diag-hist-label">Classificação por quadrimestre · % em Ótimo/Bom</div>${rows}</div>`;
}
function renderDiagnostico(allFinds){
  const wrap=document.getElementById('diag-wrap'),grid=document.getElementById('diag-grid'),more=document.getElementById('diag-more');
  const emptyHint=document.getElementById('diag-empty-hint'),flag=document.getElementById('sec-flag-diag');
  if(!allFinds.length){
    wrap.style.display='none';
    if(emptyHint)emptyHint.style.display='block';
    if(flag){flag.textContent='';flag.classList.remove('warn');}
    window.__diagFinds=[];return;
  }
  wrap.style.display='block';
  if(emptyHint)emptyHint.style.display='none';
  if(flag){flag.textContent=` (${allFinds.length})`;flag.classList.add('warn');}
  window.__diagFinds=allFinds;
  // resumo no topo: quantos pontos de cada tipo (sem emojis nem border-left)
  const cont={};allFinds.forEach(f=>cont[f.kind]=(cont[f.kind]||0)+1);
  const resumo=Object.keys(DIAG_META).filter(k=>cont[k]).map(k=>
    `<span class="dg-chip dg-${k}"><i class="dg-dot" aria-hidden="true"></i><b>${cont[k]}</b> ${DIAG_META[k].plural}</span>`).join('');
  // um bloco por tipo de equipe (na ordem do ponto mais grave), com histórico e margem total uma vez só
  const grupos=[],idx={};
  allFinds.forEach((f,i)=>{
    if(!(f.k in idx)){idx[f.k]=grupos.length;grupos.push({k:f.k,hist:f.historico,margem:f.grupoMargem||null,itens:[]});}
    if(f.grupoMargem&&!grupos[idx[f.k]].margem)grupos[idx[f.k]].margem=f.grupoMargem;
    grupos[idx[f.k]].itens.push({f,i});
  });
  grid.innerHTML=`<div class="dg-sum">${resumo}</div>`+grupos.map(g=>{
    const meta=TYPE_META[g.k];
    const margemTxt=g.margem?` · margem total ${fmtBRL(g.margem)}/mês`:'';
    return `<section class="dg-group">
      <header class="dg-gh">
        <div class="dg-gid"><b>${meta.label}</b><span>${meta.full}</span><small>${g.itens.length} ponto${g.itens.length>1?'s':''} de atenção${margemTxt}</small></div>
        ${renderDiagHist(g.hist)}
      </header>
      <ul class="dg-items">${g.itens.map(({f,i})=>{const dm=DIAG_META[f.kind];
        return `<li class="dg-item dg-${f.kind}">
          <div class="dg-main">
            <div class="dg-top"><span class="dg-badge dg-${f.kind}"><i class="dg-dot" aria-hidden="true"></i>${dm.label}</span><span class="dg-title">${f.title}</span></div>
            <p class="dg-detail">${f.detail}</p>
          </div>
          <div class="dg-side">
            ${f.impactoLbl?`<span class="diag-impacto" title="Valor específico deste ponto">${f.impactoLbl}</span>`:''}
            <button class="diag-copy" type="button" data-i="${i}" onclick="copyDiag(${i})" title="Copia uma sugestão de mensagem para enviar ao município">Copiar agenda</button>
          </div>
        </li>`;}).join('')}</ul>
    </section>`;
  }).join('');
  more.textContent='';
}
function copyDiag(i){
  const f=(window.__diagFinds||[])[i];
  if(!f)return;
  const btn=document.querySelector('.diag-copy[data-i="'+i+'"]');
  const restore=prev=>{setTimeout(()=>{btn.textContent=prev;btn.classList.remove('copied');},1800);};
  const onOk=()=>{const prev=btn.textContent;btn.textContent='Copiado';btn.classList.add('copied');restore(prev);};
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(f.copy).then(onOk).catch(()=>alert('Não foi possível copiar automaticamente. Texto:\n\n'+f.copy));
  }else{
    alert('Texto da sugestão:\n\n'+f.copy);
  }
}
