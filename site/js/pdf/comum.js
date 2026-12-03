/* Funções comuns de PDF: cores, nome de arquivo, tabela e link manual de download. */

/* =========================================================================
   EXPORTAÇÃO EM PDF
   Funções comuns aos três PDFs (relatório do quadrimestre, resumo para o
   secretário e Raio-X). Os PDFs são montados 100% no navegador com a
   biblioteca jsPDF (vendor/jspdf.umd.min.js) — nada é enviado a servidores.
   ========================================================================= */
// Divulgação de uso de IA exigida pela Política de Governança de IA (item 7.1) em material
// entregue a clientes. Aparece no rodapé dos três PDFs e na metodologia da tela.
const AVISO_IA='Ferramenta desenvolvida com apoio de IA; valores calculados por regras fixas a partir de dados públicos do SIAPS.';
const PDF_MSG_SEM_LIB='A biblioteca de geração de PDF (site/vendor/jspdf.umd.min.js) não está disponível. Recarregue a página ou confira a pasta site/vendor/.';
const PDF_PAL={
  NAVY:'#09274C',
  INK:'#132230',
  SUB:'#344654',
  MUTED:'#556674',
  LINE:'#cfd9e2',
  LINE2:'#e8eef3',
  SURFACE:'#f5f7fa',
  GREEN:'#166534',
  GREEN_BG:'#eaf4ee',
  RED:'#b42318',
  RED_BG:'#fcecea',
  AMBER:'#8a5200',
  AMBER_BG:'#fcf7ea',
  AMBER_LINE:'#e3cb8e'
};
const PDF_CLS_LETRA={'Ótimo':'Ó','Bom':'B','Suficiente':'S','Regular':'R'};
function pdfSetF(doc,style,size,color){
  if(style==='titulo'){doc.setFont('titulo','bold');}
  else{doc.setFont('helvetica',style||'normal');}
  if(size!=null)doc.setFontSize(size);
  if(color)doc.setTextColor(...hex2rgb(color));
}
function hex2rgb(hex){
  hex=String(hex).replace('#','');
  return [parseInt(hex.substr(0,2),16),parseInt(hex.substr(2,2),16),parseInt(hex.substr(4,2),16)];
}
function slugify(s){
  return String(s||'municipio').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'')||'municipio';
}
// Aviso de PDF gerado (v2.3.0): pequeno aviso no canto inferior direito da tela, que some
// sozinho. doc.save() (chamado logo antes, em cada gerador de PDF) baixa o arquivo
// automaticamente para a grande maioria — mas em alguns computadores (antivírus/política
// corporativa) o download automático é descartado em silêncio, sem nenhum erro que o
// JavaScript consiga detectar. Por isso o aviso traz também o link "Baixar de novo", de clique
// manual, que baixa o mesmo arquivo já pronto (sem gerar o PDF de novo).
// O aviso fica 10 s na tela (pausa enquanto o mouse está em cima ou o link tem foco) e pode
// ser fechado no ×. Um aviso por tipo de PDF: gerar de novo substitui o anterior.
const PDF_AVISO_ROTULO={'pdf-fallback-full':'Relatório do quadrimestre','pdf-fallback-resumo':'Resumo para o secretário','pdf-fallback-raiox':'Raio-X por indicador'};
const PDF_AVISO_MS=10000;
function pdfAvisosArea(){
  let a=document.getElementById('pdf-avisos');
  if(!a){a=document.createElement('div');a.id='pdf-avisos';a.className='toasts';a.setAttribute('aria-live','polite');document.body.appendChild(a);}
  return a;
}
function offerPdfFallback(doc,filename,linkId){
  let url;
  try{url=URL.createObjectURL(doc.output('blob'));}catch(e){url=null;}
  hidePdfFallback(linkId);
  const t=document.createElement('div');
  t.className='toast';t.id='aviso-'+linkId;t.setAttribute('role','status');
  const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  t.innerHTML=`<span class="toast-ic" aria-hidden="true">✓</span><div class="toast-tx"><b>${esc(PDF_AVISO_ROTULO[linkId]||'PDF')} gerado</b>`+
    `<span class="toast-fn">${esc(filename)}</span>`+
    (url?`<a class="toast-lk" href="${url}" download="${esc(filename)}">O download não começou? Baixar de novo</a>`:'')+
    `</div><button type="button" class="toast-x" aria-label="Fechar aviso">×</button><i class="toast-bar" aria-hidden="true"></i>`;
  t.dataset.blobUrl=url||'';
  pdfAvisosArea().appendChild(t);
  // tempo para sumir, com pausa no hover/foco
  let resta=PDF_AVISO_MS,inicio=Date.now(),tm=null;
  const bar=t.querySelector('.toast-bar');
  const rodar=()=>{inicio=Date.now();tm=setTimeout(()=>fecharAvisoPdf(t),resta);bar.style.animationPlayState='running';};
  const pausar=()=>{clearTimeout(tm);resta-=Date.now()-inicio;bar.style.animationPlayState='paused';};
  bar.style.animationDuration=PDF_AVISO_MS+'ms';
  t.addEventListener('mouseenter',pausar);t.addEventListener('mouseleave',rodar);
  t.addEventListener('focusin',pausar);t.addEventListener('focusout',rodar);
  t.querySelector('.toast-x').addEventListener('click',()=>fecharAvisoPdf(t));
  requestAnimationFrame(()=>t.classList.add('show'));
  rodar();
}
function fecharAvisoPdf(t){
  if(!t||!t.isConnected)return;
  t.classList.remove('show');t.classList.add('hide');
  const url=t.dataset.blobUrl;
  setTimeout(()=>{t.remove();if(url)URL.revokeObjectURL(url);},300);
}
// hidePdfFallback(): ao trocar de município, fecha o aviso daquele tipo de PDF (o link
// apontaria para o PDF do município anterior).
function hidePdfFallback(linkId){
  const t=document.getElementById('aviso-'+linkId);
  if(t){t.remove();if(t.dataset.blobUrl)URL.revokeObjectURL(t.dataset.blobUrl);}
}
function pdfTable(doc,x,y,cols,rows,opts={}){
  const rowH=opts.rowH||18,headerH=opts.headerH||20,fontSize=opts.fontSize||9;
  const totalW=cols.reduce((s,c)=>s+c.w,0);
  doc.setFontSize(fontSize);
  doc.setFillColor(...hex2rgb('#09274C'));
  doc.rect(x,y,totalW,headerH,'F');
  doc.setTextColor(255,255,255);
  doc.setFont('helvetica','bold');
  let cx=x;
  cols.forEach(c=>{doc.text(c.label,c.align==='right'?cx+c.w-6:cx+6,y+headerH/2+3,{align:c.align==='right'?'right':'left'});cx+=c.w;});
  y+=headerH;
  doc.setFont('helvetica','normal');
  rows.forEach((r,i)=>{
    if(r.isTotal){doc.setFillColor(...hex2rgb('#09274C'));doc.rect(x,y,totalW,rowH,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');}
    else{
      if(i%2===1){doc.setFillColor(244,247,248);doc.rect(x,y,totalW,rowH,'F');}
      doc.setTextColor(15,32,48);doc.setFont('helvetica','normal');
    }
    let cx2=x;
    cols.forEach(c=>{
      const v=r[c.key]??'';
      doc.text(String(v),c.align==='right'?cx2+c.w-6:cx2+6,y+rowH/2+3,{align:c.align==='right'?'right':'left'});
      cx2+=c.w;
    });
    doc.setDrawColor(...hex2rgb('#e4eaee'));
    doc.line(x,y+rowH,x+totalW,y+rowH);
    y+=rowH;
  });
  doc.setTextColor(15,32,48);
  return y;
}

// Aviso de estimativa para os PDFs entregues ao município (v4.14.0): deixa claro, junto do valor,
// que é estimativa a partir do relatório público, quais modalidades foram consideradas (o relatório
// não traz a modalidade das equipes) e a faixa possível. Devolve {titulo, texto}.
function avisoEstimativaPdf(rows,p){
  const f=faixaModalidade(rows,p);
  const nomes={eap:p.eapMod==='20'?'eAP 20h':'eAP 30h',
    esb:{I_comum:'eSB I',II_comum:'eSB II',I_quil:'eSB I quilombola/assentamento',II_quil:'eSB II quilombola/assentamento'}[p.esbMod]||'eSB',
    emulti:{estrategica:'eMulti Estratégica',complementar:'eMulti Complementar',ampliada:'eMulti Ampliada'}[p.emultiMod]||'eMulti',
    ecr:'eCR '+(p.ecrMod||'I'),eapp:{ess20:'eAPP Essencial 20h',ess30:'eAPP Essencial 30h',amp20:'eAPP Ampliada 20h',amp30:'eAPP Ampliada 30h'}[p.eappMod]||'eAPP'};
  if(!faixaRelevante(f))return{titulo:'Valores estimados',
    texto:'Calculados pela quantidade e pela classificação das equipes no relatório público do SIAPS. O valor oficial é o informado pelo Fundo Nacional de Saúde.'};
  const cons=f.tipos.map(t=>nomes[t.k]).join(', ');
  return{titulo:'Valores estimados',
    texto:`Calculados pela quantidade e pela classificação das equipes no relatório público do SIAPS, que não informa a modalidade de cada equipe. Foram consideradas: ${cons}. Conforme as modalidades reais, o repasse mensal pode ficar entre ${fmtBRL(f.min)} e ${fmtBRL(f.max)}. O valor oficial é o informado pelo Fundo Nacional de Saúde.`};
}
// desenha o aviso num quadro editorial discreto com borda âmbar fina; devolve a altura usada
function desenharAvisoEstimativa(doc,x,y,w,aviso,o={}){
  const fs=o.fs||7.8,lh=fs*1.35,PX=10;
  const tit=aviso.titulo+': ';
  doc.setFont('helvetica','bold');doc.setFontSize(fs);const tw=doc.getTextWidth(tit);
  doc.setFont('helvetica','normal');
  // 1ª linha começa depois do título; as demais usam a largura toda
  const palavras=aviso.texto.split(' '),linhas=[];let cur='',max=w-PX*2-tw;
  palavras.forEach(p=>{const t=cur?cur+' '+p:p;if(doc.getTextWidth(t)>max&&cur){linhas.push(cur);cur=p;max=w-PX*2;}else cur=t;});
  if(cur)linhas.push(cur);
  const h=8+linhas.length*lh+5;
  doc.setFillColor(...hex2rgb(PDF_PAL.AMBER_BG));doc.setDrawColor(...hex2rgb(PDF_PAL.AMBER_LINE));doc.setLineWidth(0.6);
  doc.roundedRect(x,y,w,h,2.5,2.5,'FD');
  const by=y+8+fs*0.75;
  doc.setFont('helvetica','bold');doc.setFontSize(fs);doc.setTextColor(...hex2rgb(PDF_PAL.AMBER));doc.text(tit,x+PX,by);
  doc.setFont('helvetica','normal');doc.setTextColor(...hex2rgb(PDF_PAL.SUB));
  linhas.forEach((ln,k)=>doc.text(ln,k?x+PX:x+PX+tw,by+k*lh));
  return h;
}

// ---- componentes editoriais compartilhados (corporativo moderno contido) ----

// Cabeçalho da página 1: faixa institucional fina no topo + fundo branco limpo com logo
// oficial para fundo claro, nome do município em Guanabara Sans e metadados sem eyebrow ALL-CAPS.
function pdfHeaderCapa(doc,opts){
  const PW=doc.internal.pageSize.getWidth(),MX=opts.mx||46,tW=PW-2*MX;
  // faixa institucional contida no topo da folha
  doc.setFillColor(...hex2rgb(PDF_PAL.NAVY));
  doc.rect(0,0,PW,6,'F');

  // linha 1: logo à esquerda + tipo do documento à direita
  const logoH=20,logoW=logoH*(755/179);
  doc.addImage(LOGO_PDF_LIGHT,'PNG',MX,18,logoW,logoH);
  pdfSetF(doc,'bold',8.5,PDF_PAL.MUTED);
  doc.text(opts.tipo||'',PW-MX,30,{align:'right'});

  doc.setDrawColor(...hex2rgb(PDF_PAL.LINE2));doc.setLineWidth(0.7);
  doc.line(MX,46,PW-MX,46);

  // linha 2: nome do município em Guanabara Sans + metadados
  const muni=String(opts.muni||'Município');
  let ns=21;pdfSetF(doc,'titulo',ns,PDF_PAL.NAVY);
  while(doc.getTextWidth(muni)>tW&&ns>13){ns-=1;doc.setFontSize(ns);}
  let ty=46+14+ns*0.78;
  doc.text(muni,MX,ty);

  ty+=14;
  pdfSetF(doc,'normal',9,PDF_PAL.SUB);
  const subLines=doc.splitTextToSize(opts.sub||'',tW);
  subLines.forEach((ln,i)=>doc.text(ln,MX,ty+i*11.5));
  ty+=(subLines.length-1)*11.5;

  if(opts.destinatario){
    ty+=13;
    pdfSetF(doc,'bold',8.8,PDF_PAL.MUTED);
    const lbl='Para: ';
    doc.text(lbl,MX,ty);
    const lw=doc.getTextWidth(lbl);
    pdfSetF(doc,'bold',8.8,PDF_PAL.INK);
    const dLines=doc.splitTextToSize(opts.destinatario,tW-lw);
    dLines.forEach((ln,i)=>doc.text(ln,i?MX:MX+lw,ty+i*11));
    ty+=(dLines.length-1)*11;
  }

  const bottom=ty+12;
  doc.setDrawColor(...hex2rgb(PDF_PAL.NAVY));doc.setLineWidth(1.1);
  doc.line(MX,bottom,PW-MX,bottom);
  return bottom+24;
}

// Cabeçalho corrido discreto nas páginas 2+: libera espaço útil e reduz peso visual.
function pdfHeaderCont(doc,opts){
  const PW=doc.internal.pageSize.getWidth(),MX=opts.mx||46;
  doc.setFillColor(...hex2rgb(PDF_PAL.NAVY));
  doc.rect(0,0,PW,3,'F');
  pdfSetF(doc,'titulo',9.5,PDF_PAL.NAVY);
  doc.text(String(opts.muni||'Município'),MX,22);
  const mw=doc.getTextWidth(String(opts.muni||'Município'));
  if(opts.tipo){
    pdfSetF(doc,'normal',8.5,PDF_PAL.MUTED);
    doc.text('  |  '+opts.tipo,MX+mw,22);
  }
  if(opts.sub){
    pdfSetF(doc,'normal',8.2,PDF_PAL.MUTED);
    doc.text(opts.sub,PW-MX,22,{align:'right'});
  }
  doc.setDrawColor(...hex2rgb(PDF_PAL.LINE));doc.setLineWidth(0.7);
  doc.line(MX,30,PW-MX,30);
  return 50;
}

// Título de seção em Guanabara Sans com linha fina inferior.
function pdfSecTitle(doc,mx,y,t,desc){
  const PW=doc.internal.pageSize.getWidth(),tW=PW-2*mx;
  pdfSetF(doc,'titulo',12.5,PDF_PAL.NAVY);
  doc.text(t,mx,y);
  doc.setDrawColor(...hex2rgb(PDF_PAL.LINE));doc.setLineWidth(0.7);
  doc.line(mx,y+7,PW-mx,y+7);
  let ny=y+24;
  if(desc){
    pdfSetF(doc,'normal',8.8,PDF_PAL.MUTED);
    const L=doc.splitTextToSize(desc,tW);
    L.forEach((ln,i)=>doc.text(ln,mx,ny+i*11));
    ny+=L.length*11+8;
  }
  return ny;
}

function pdfSeta(doc,x,yc,dir,color){
  doc.setFillColor(...hex2rgb(color));
  if(dir>0)doc.triangle(x,yc+2.8,x+6.5,yc+2.8,x+3.25,yc-3.2,'F');
  else doc.triangle(x,yc-2.8,x+6.5,yc-2.8,x+3.25,yc+3.2,'F');
}

// Layout de parágrafos com trechos em negrito sem quebrar pontuação acoplada.
function pdfRichLayout(doc,segs,maxW,size){
  const words=[];let cur=null;
  segs.forEach(sg=>String(sg.t).split(/(\s+)/).forEach(t=>{
    if(t==='')return;
    if(/^\s+$/.test(t)){cur=null;words.push({sp:true,parts:[{t:' ',b:!!sg.b}]});return;}
    if(!cur){cur={sp:false,parts:[]};words.push(cur);}
    cur.parts.push({t,b:!!sg.b,c:sg.c});
  }));
  words.forEach(w=>{w.w=0;w.parts.forEach(pt=>{pdfSetF(doc,pt.b?'bold':'normal',size);pt.w=doc.getTextWidth(pt.t);w.w+=pt.w;});});
  const lines=[[]];let lw=0;
  words.forEach(w=>{
    let L=lines[lines.length-1];
    if(w.sp){if(L.length){L.push(w);lw+=w.w;}return;}
    if(lw+w.w>maxW&&L.length){
      while(L.length&&L[L.length-1].sp)lw-=L.pop().w;
      lines.push([]);L=lines[lines.length-1];lw=0;
    }
    L.push(w);lw+=w.w;
  });
  lines.forEach(L=>{while(L.length&&L[L.length-1].sp)L.pop();});
  return lines.filter(L=>L.length);
}
function pdfRichDraw(doc,lines,x,y0,size,lh,cNorm,cBold){
  lines.forEach((L,i)=>{let cx=x;L.forEach(w=>w.parts.forEach(pt=>{
    if(!w.sp){pdfSetF(doc,pt.b?'bold':'normal',size,pt.c||(pt.b?cBold:cNorm));doc.text(pt.t,cx,y0+i*lh);}
    cx+=pt.w;
  }));});
}

// Conceito de um indicador unificado entre Relatório do quadrimestre e Raio-X:
// até 6 equipes: 1 quadrado por equipe; mais de 6: barra proporcional limpa com contagem.
function pdfDrawConceito(doc,c,colX,colW,yc){
  const SQ=11,SQG=2.8;
  const t=clsTotal(c);
  if(!t){pdfSetF(doc,'normal',9,PDF_PAL.MUTED);doc.text('—',colX+colW/2,yc+3,{align:'center'});return;}
  const ordem=['Ótimo','Bom','Suficiente','Regular'];
  if(t<=6){
    let x=colX+(colW-(t*SQ+(t-1)*SQG))/2;
    ordem.forEach(k=>{for(let i=0;i<(c[k]||0);i++){
      doc.setFillColor(...hex2rgb(CC[k]));doc.roundedRect(x,yc-SQ/2,SQ,SQ,1.5,1.5,'F');
      pdfSetF(doc,'bold',6.4,'#ffffff');doc.text(PDF_CLS_LETRA[k],x+SQ/2,yc+2.3,{align:'center'});
      x+=SQ+SQG;
    }});
  }else{
    const bw=colW-12,bx=colX+6;let x=bx;
    ordem.forEach(k=>{
      const n=c[k]||0;if(!n)return;
      const w=bw*n/t;
      doc.setFillColor(...hex2rgb(CC[k]));doc.rect(x,yc-SQ/2,w,SQ,'F');
      pdfSetF(doc,'bold',6.4);const s=String(n);
      if(doc.getTextWidth(s)+4<=w){pdfSetF(doc,'bold',6.4,'#ffffff');doc.text(s,x+w/2,yc+2.3,{align:'center'});}
      x+=w;
    });
  }
}

function pdfLegendaConceito(doc,mx,y,temBarra){
  const SQ=10.5;
  pdfSetF(doc,'normal',8.2,PDF_PAL.MUTED);
  const pre='Legenda (cada quadrado é uma equipe):';
  doc.text(pre,mx,y+3);
  let lx=mx+doc.getTextWidth(pre)+10;
  ['Ótimo','Bom','Suficiente','Regular'].forEach(k=>{
    doc.setFillColor(...hex2rgb(CC[k]));doc.roundedRect(lx,y-SQ/2,SQ,SQ,1.5,1.5,'F');
    pdfSetF(doc,'bold',6.2,'#ffffff');doc.text(PDF_CLS_LETRA[k],lx+SQ/2,y+2.2,{align:'center'});
    pdfSetF(doc,'normal',8.2,PDF_PAL.SUB);doc.text(k,lx+SQ+4.5,y+3);
    lx+=SQ+4.5+doc.getTextWidth(k)+14;
  });
  let ny=y+14;
  if(temBarra){
    pdfSetF(doc,'normal',8,PDF_PAL.MUTED);
    doc.text('Com mais de 6 equipes, a barra mostra a proporção por conceito (os números indicam a quantidade de equipes).',mx,ny+2);
    ny+=11;
  }
  return ny+6;
}

// Rodapé institucional unificado (contraste acessível, sem assinatura pessoal).
function pdfRodape(doc,opts){
  const PW=doc.internal.pageSize.getWidth(),PH=doc.internal.pageSize.getHeight();
  const MX=opts.mx||46,tW=PW-2*MX;
  const totalPages=doc.internal.getNumberOfPages();
  for(let p=1;p<=totalPages;p++){
    doc.setPage(p);
    doc.setDrawColor(...hex2rgb(PDF_PAL.LINE));doc.setLineWidth(0.7);
    doc.line(MX,PH-64,PW-MX,PH-64);
    pdfSetF(doc,'bold',7.4,PDF_PAL.INK);
    doc.text(opts.avisoTopo||'',MX,PH-52);
    pdfSetF(doc,'normal',6.9,PDF_PAL.MUTED);
    doc.splitTextToSize(opts.rodTxt||'',tW-125).forEach((ln,i)=>doc.text(ln,MX,PH-42+i*8.4));
    pdfSetF(doc,'bold',7.6,PDF_PAL.NAVY);
    doc.text('Governança Brasil',PW-MX,PH-52,{align:'right'});
    if(totalPages>1){
      pdfSetF(doc,'normal',7.2,PDF_PAL.MUTED);
      doc.text(`Página ${p} de ${totalPages}`,PW-MX,PH-42,{align:'right'});
    }
  }
}
