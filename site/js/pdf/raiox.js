/* PDF do Raio-X por indicador — uso interno (botão "Raio-X (PDF)"). */

/* =========================================================================
   RAIO-X POR INDICADOR (PDF técnico de uso interno — consultoria/vendas)
   -------------------------------------------------------------------------
   Mostra os indicadores, contagens por classificação e a ação sugerida,
   do mais crítico ao mais consolidado, por tipo de equipe. Segue a mesma
   base editorial corporativa contida dos demais PDFs (comum.js).
   ========================================================================= */
function generatePDFRaioX(){
  if(!parsed||!indicador)return;
  if(!window.jspdf){alert(PDF_MSG_SEM_LIB);return;}
  const btn=document.getElementById('btn-pdf-raiox')||document.querySelector('#raiox-actions .change');
  const prevTxt=btn?btn.textContent:null;
  if(btn){btn.textContent='Gerando…';btn.classList.add('disabled');}
  try{
    const {jsPDF}=window.jspdf;
    const doc=prepararFontesPdf(new jsPDF({unit:'pt',format:'a4'}));
    const PW=doc.internal.pageSize.getWidth(),PH=doc.internal.pageSize.getHeight();
    const MX=46,tW=PW-2*MX,FOOT_TOP=PH-76;
    const P=PDF_PAL;
    const muni=parsed.nomeMuni||'Município';
    const targetKey=(lastRes&&lastRes.length)?quadKey(lastRes[lastRes.length-1].quad):null;
    const comp=buildIndicadorComparativo(indicador.rows,targetKey);
    if(!comp)throw new Error('não há dados do relatório por indicador para este município.');
    const temPrev=comp.prevKey!=null;
    let y=0;

    const setF=(style,size,color)=>pdfSetF(doc,style,size,color);
    const richLayout=(segs,maxW,size)=>pdfRichLayout(doc,segs,maxW,size);
    const richDraw=(lines,x,y0,size,lh,cNorm,cBold)=>pdfRichDraw(doc,lines,x,y0,size,lh,cNorm,cBold);
    const seta=(x,yc,dir,color)=>pdfSeta(doc,x,yc,dir,color);
    const drawConceito=(c,colX,colW,yc)=>pdfDrawConceito(doc,c,colX,colW,yc);

    const subCapa=[
      parsed.uf||'',
      `IBGE ${parsed.ibge||'—'}`,
      temPrev?`Avaliação ${qCodeKey(comp.curKey)}, comparada com ${qCodeKey(comp.prevKey)}`:`Avaliação ${qCodeKey(comp.curKey)}`
    ].filter(Boolean).join('  |  ');
    const subCont=temPrev?`${qCodeKey(comp.prevKey)} × ${qCodeKey(comp.curKey)}`:`Avaliação ${qCodeKey(comp.curKey)}`;

    function newPage(){
      doc.addPage();
      y=pdfHeaderCont(doc,{mx:MX,muni,tipo:'Raio-X por indicador · Uso interno',sub:subCont});
    }
    function ensure(h){if(y+h>FOOT_TOP)newPage();}
    function secTitle(t,desc){
      ensure(desc?74:56);
      y=pdfSecTitle(doc,MX,y,t,desc);
    }

    // situação em palavras (no lugar da antiga "nota em %")
    function situacao(c){
      const t=clsTotal(c);
      if(c['Ótimo']===t)return{t:t>1?'Todas em Ótimo':'Em Ótimo',c:P.GREEN,b:true};
      if(c.Regular>0)return{t:t===1?'Em Regular':`${c.Regular} de ${t} em Regular`,c:P.RED,b:true};
      if(c.Suficiente>0)return{t:t===1?'Em Suficiente':`${c.Suficiente} de ${t} em Suficiente`,c:P.AMBER,b:true};
      return{t:c['Ótimo']?`${c['Ótimo']} de ${t} em Ótimo`:(t>1?'Todas em Bom':'Em Bom'),c:P.SUB,b:false};
    }

    // ================= PÁGINA 1 =================
    y=pdfHeaderCapa(doc,{
      mx:MX,
      tipo:'Raio-X por indicador · Uso interno',
      muni,
      sub:subCapa
    });

    const todos=[];comp.tipos.forEach(g=>g.itens.forEach(it=>todos.push(it)));
    const nReg=todos.filter(it=>it.cur.c.Regular>0).length;
    const nOt=todos.filter(it=>it.cur.c['Ótimo']===it.cur.total).length;
    const nUp=todos.filter(it=>indDirecao(it)>0).length,nDn=todos.filter(it=>indDirecao(it)<0).length;
    const temBarra=todos.some(it=>it.cur.total>6||(it.prev&&it.prev.total>6));

    secTitle('Indicadores de Qualidade',
      `Situação das equipes em cada indicador no relatório do SIAPS de ${qCodeKey(comp.curKey)}. Ponto de partida para a próxima agenda técnica com o município.`);

    // 4 indicadores-resumo em grade tabular limpa (sem caixas cinzas)
    const tiles=[
      {lbl:'Indicadores avaliados',val:String(todos.length),sub:`em ${comp.tipos.length} tipo${comp.tipos.length>1?'s':''} de equipe`,c:P.NAVY,sc:P.MUTED},
      {lbl:'Com equipe em Regular',val:String(nReg),sub:nReg?'prioridade da agenda':'nenhum em Regular',c:nReg?P.RED:P.GREEN,sc:nReg?P.RED:P.GREEN},
      {lbl:'Com todas em Ótimo',val:String(nOt),sub:nOt?'manter o padrão atual':'nenhum ainda',c:nOt?P.GREEN:P.NAVY,sc:P.MUTED},
      temPrev?{lbl:`Frente ao ${qCodeKey(comp.prevKey)}`,val:`${nUp} ↑  ${nDn} ↓`,sub:`${nUp} melhoraram · ${nDn} pioraram`,c:P.NAVY,sc:P.MUTED}
             :{lbl:'Comparação',val:'—',sub:'apenas um quadrimestre',c:P.MUTED,sc:P.MUTED}
    ];
    const colW4=tW/4,TH=56;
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
      let fl=8;setF('normal',fl,P.SUB);
      while(doc.getTextWidth(t.lbl)>colW4-14&&fl>6.6){fl-=0.2;doc.setFontSize(fl);}
      doc.text(t.lbl,px,y+15);
      if(t.val.includes('↑')){
        setF('titulo',16.5,P.NAVY);doc.text(String(nUp),px,y+35);
        let ax=px+doc.getTextWidth(String(nUp))+5;
        seta(ax,y+29.5,1,P.GREEN);ax+=15;
        setF('titulo',16.5,P.NAVY);doc.text(String(nDn),ax,y+35);
        ax+=doc.getTextWidth(String(nDn))+5;
        seta(ax,y+29.5,-1,P.RED);
      }else{
        setF('titulo',16.5,t.c);doc.text(t.val,px,y+35);
      }
      let fs=7.6;setF('normal',fs,t.sc);
      while(doc.getTextWidth(t.sub)>colW4-14&&fs>6.4){fs-=0.2;doc.setFontSize(fs);}
      doc.text(t.sub,px,y+49);
    });
    y+=TH+24;

    // ---- onde focar: numeração tipográfica limpa (sem bolinhas) ----
    const prios=buildPrioridades(comp);
    if(prios.length){
      secTitle('Onde focar na próxima agenda','Em ordem de prioridade: equipes em Regular (há mais tempo primeiro), depois em Suficiente, o grupo mais perto de virar Ótimo e o indicador que mais caiu.');
      const FS=9.8,LH=13.2,TX=MX+22,TWd2=tW-22;
      prios.forEach((segs,i)=>{
        const lines=richLayout(segs,TWd2,FS);
        const acao=segs.it&&!(segs.grupo&&segs.grupo.length>1)?ACAO_INDICADOR[segs.it.indicador]:null;
        setF('normal',8.6);
        const acaoL=acao?doc.splitTextToSize('Sugestão: '+acao,TWd2):[];
        const h=lines.length*LH+(acaoL.length?acaoL.length*11+3:0)+11;
        ensure(h+4);
        setF('titulo',10,P.NAVY);doc.text(`${i+1}.`,MX,y);
        richDraw(lines,TX,y,FS,LH,P.SUB,P.INK);
        y+=lines.length*LH;
        if(acaoL.length){setF('normal',8.6,P.MUTED);acaoL.forEach((ln,j)=>doc.text(ln,TX,y+1+j*11));y+=acaoL.length*11+3;}
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.6);doc.line(MX,y,MX+tW,y);
        y+=11.5;
      });
      y+=8;
    }

    // ---- indicador por indicador, do mais crítico ao mais consolidado, por tipo de equipe ----
    const TIPO_NOME={
      eSF:'eSF (Saúde da Família)',
      eAP:'eAP (Atenção Primária)',
      eSB:'eSB (Saúde Bucal)',
      eMulti:'eMulti (Multiprofissional)',
      eAPP:'eAPP (Atenção Primária Prisional)',
      eCR:'eCR (Consultório na Rua)',
      eSFR:'eSFR (Saúde da Família Ribeirinha)'
    };
    const wQ=92,wSit=104,wTend=temPrev?60:0;
    const wInd=tW-wQ*(temPrev?2:1)-wSit-wTend;
    const cols=[{l:'Indicador',w:wInd}];
    if(temPrev)cols.push({l:qShortKey(comp.prevKey),w:wQ,c:true});
    cols.push({l:qShortKey(comp.curKey),w:wQ,c:true},{l:'Situação',w:wSit});
    if(temPrev)cols.push({l:'Tendência',w:wTend});
    const drawHead=()=>{
      let cx=MX;setF('bold',6.8,P.MUTED);
      cols.forEach(c=>{doc.text(c.l.toUpperCase(),c.c?cx+c.w/2:cx+6,y+10,{align:c.c?'center':'left'});cx+=c.w;});
      y+=18;doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.9);doc.line(MX,y,MX+tW,y);
    };
    const ordemCrit=(a,b)=>a.cur.score-b.cur.score||b.cur.c.Regular-a.cur.c.Regular;
    let primeiro=true;
    comp.tipos.forEach(g=>{
      const itens=[...g.itens].sort(ordemCrit);
      const nEq=Math.max(...itens.map(it=>it.cur.total));
      if(y+60+18+40>FOOT_TOP)newPage();
      if(primeiro){
        secTitle('Indicador por indicador','Do indicador mais crítico ao mais consolidado, em cada tipo de equipe.');
        y=pdfLegendaConceito(doc,MX,y,temBarra);
        primeiro=false;
      }
      setF('bold',10.2,P.NAVY);doc.text(TIPO_NOME[g.tipo]||g.tipo,MX,y+4);
      setF('normal',8.6,P.MUTED);doc.text(`${nEq} equipe${nEq>1?'s':''} · ${itens.length} indicador${itens.length>1?'es':''}`,PW-MX,y+4,{align:'right'});
      y+=12;drawHead();
      itens.forEach(it=>{
        setF('normal',9.1);
        const nomeL=doc.splitTextToSize(indNomeTabela(it.indicador),wInd-10);
        setF('bold',8.5);const nSit=doc.splitTextToSize(situacao(it.cur.c).t,wSit-8).length;
        const rh=Math.max(20,nomeL.length*10.5+9,nSit*10+9);
        if(y+rh>FOOT_TOP){newPage();setF('bold',10.2,P.NAVY);doc.text(`${TIPO_NOME[g.tipo]||g.tipo} (continuação)`,MX,y+4);y+=12;drawHead();}
        const yc=y+rh/2;let cx=MX;
        setF('normal',9.1,P.INK);
        nomeL.forEach((ln,i)=>doc.text(ln,cx+6,yc+3.2-(nomeL.length-1)*5.25+i*10.5));
        cx+=wInd;
        if(temPrev){drawConceito(it.prev?it.prev.c:null,cx,wQ,yc);cx+=wQ;}
        drawConceito(it.cur.c,cx,wQ,yc);cx+=wQ;
        const st=situacao(it.cur.c);
        setF(st.b?'bold':'normal',8.5,st.c);{const sl=doc.splitTextToSize(st.t,wSit-8);sl.forEach((ln,i)=>doc.text(ln,cx+6,yc+3.1-(sl.length-1)*5+i*10));}cx+=wSit;
        if(temPrev){
          const d=indDirecao(it);
          if(!it.prev){setF('normal',8.5,P.MUTED);doc.text('novo',cx+6,yc+3.1);}
          else if(d===0){setF('normal',8.5,P.MUTED);doc.text('igual',cx+6,yc+3.1);}
          else{seta(cx+6,yc,d,d>0?P.GREEN:P.RED);setF('bold',8.5,d>0?P.GREEN:P.RED);doc.text(d>0?'melhorou':'piorou',cx+16,yc+3.1);}
        }
        y+=rh;
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.6);doc.line(MX,y,MX+tW,y);
      });
      y+=22;
    });

    // ---- como ler (nota editorial discreta com título em negrito corrigido) ----
    {
      const segs=[
        {t:'Como ler.',b:true},
        {t:' Cada quadrado representa uma equipe na cor do conceito obtido naquele indicador no relatório "Qualidade – Conceito obtido por indicador" do SIAPS. A ordem (do mais crítico ao mais consolidado) usa os pesos oficiais de cada conceito (Regular 0,25; Suficiente 0,50; Bom 0,75; Ótimo 1). A coluna Situação resume onde estão as equipes que exigem atenção prioritária.'}
      ];
      const lines=richLayout(segs,tW-24,8.5);
      const h=lines.length*11+16;ensure(h+6);
      doc.setFillColor(...hex2rgb(P.SURFACE));
      doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.7);
      doc.roundedRect(MX,y,tW,h,2.5,2.5,'FD');
      richDraw(lines,MX+12,y+14,8.5,11,P.SUB,P.INK);
      y+=h+10;
    }

    // ---- rodapé institucional unificado ----
    const rodTxt=`Fonte: SIAPS (relatório público “Qualidade – Conceito obtido por indicador”, Nota Técnica nº 6/2025-DEAPS/SAPS/MS); PDF gerado em ${new Date().toLocaleDateString('pt-BR')}. Não substitui os relatórios oficiais do SIAPS/FNS. Os valores podem divergir dos registrados no Fundo Municipal de Saúde. ${AVISO_IA}`;
    pdfRodape(doc,{
      mx:MX,
      avisoTopo:'Documento de uso interno — não enviar ao município.',
      rodTxt
    });

    const pdfFilenameRaiox='RaioX_Indicador_'+slugify(muni)+'_'+qCodeKey(comp.curKey)+'.pdf';
    doc.save(pdfFilenameRaiox);
    offerPdfFallback(doc,pdfFilenameRaiox,'pdf-fallback-raiox');
  }catch(err){
    console.error(err);
    alert('Não foi possível gerar o Raio-X: '+err.message);
  }finally{
    if(btn){btn.textContent=prevTxt;btn.classList.remove('disabled');}
  }
}
