/* PDF de 1 página para o secretário/gestor (botão "Resumo p/ secretário"). */

/* =========================================================================
   RESUMO EXECUTIVO (1 página) — para entregar ao secretário/gestor político.
   -------------------------------------------------------------------------
   Diferente do relatório completo (generatePDF): linguagem simples, sem
   jargão de metodologia, sempre 1 página. Em vez do "potencial máximo"
   (todas as equipes em "Ótimo" — distante e abstrato), destaca o "próximo
   passo" mais realista: a maior oportunidade de subir UM nível de
   classificação num grupo de equipes que já existe hoje (computeProximosPassos).
   ========================================================================= */
function generatePDFResumo(){
  if(!parsed||!lastRes||!lastParams||!lastParams.estrato)return;
  if(!window.jspdf){alert(PDF_MSG_SEM_LIB);return;}
  const btn=document.getElementById('btn-resumo');
  const prevTxt=btn.textContent;
  btn.textContent='Gerando…';btn.classList.add('disabled');
  try{
    const {jsPDF}=window.jspdf;
    const doc=prepararFontesPdf(new jsPDF({unit:'pt',format:'a4'}));
    const PW=doc.internal.pageSize.getWidth(),PH=doc.internal.pageSize.getHeight();
    const MX=46,tW=PW-2*MX;
    const P=PDF_PAL;
    const setF=(style,size,color)=>pdfSetF(doc,style,size,color);
    const last=lastRes[lastRes.length-1],prev=lastRes.length>1?lastRes[lastRes.length-2]:null;
    const R0=v=>Math.round(v||0);
    const semEquipes=s=>String(s).replace(/^Equipes? de /i,'');
    const destEl=document.getElementById('inp-destinatario');
    const destinatario=destEl?destEl.value.trim():'';

    // ---- cabeçalho corporativo contido (página 1) ----
    const sub=[parsed.uf||'',`Avaliação ${qCode(last.quad)}`,'Saúde Brasil 360 (Portaria GM/MS nº 3.493/2024)'].filter(Boolean).join('  |  ');
    let y=pdfHeaderCapa(doc,{
      mx:MX,
      tipo:'Resumo para o secretário',
      muni:parsed.nomeMuni||'Município',
      sub,
      destinatario
    });

    // ---- bloco 1: quanto o município recebe hoje ----
    y=pdfSecTitle(doc,MX,y,'Quanto o município recebe hoje');
    setF('normal',10,P.SUB);
    doc.text('Repasse federal mensal estimado da Atenção Primária, com base no relatório mais recente do SIAPS:',MX,y);
    y+=34;
    setF('titulo',32,P.NAVY);
    doc.text(fmtBRL(last.total),MX,y);
    const bigW=doc.getTextWidth(fmtBRL(last.total));
    if(prev){
      const d=R0(last.total)-R0(prev.total),dir=d>0?1:d<0?-1:0;
      const chipTxt=dir===0?`sem alteração frente ao ${qCode(prev.quad)}`:`${dir>0?'+':'-'} ${fmtBRL(Math.abs(d))} / mês frente ao ${qCode(prev.quad)}`;
      setF('bold',9);
      const cw=doc.getTextWidth(chipTxt)+18,cx=MX+bigW+16,cy=y-17;
      doc.setFillColor(...hex2rgb(dir>0?P.GREEN_BG:dir<0?P.RED_BG:P.SURFACE));
      doc.roundedRect(cx,cy,cw,20,2.5,2.5,'F');
      setF('bold',9,dir>0?P.GREEN:dir<0?P.RED:P.MUTED);
      doc.text(chipTxt,cx+9,cy+13.2);
    }
    setF('normal',9.2,P.MUTED);
    doc.text(`Cerca de ${fmtBRL(last.total*4)} no quadrimestre (4 meses).`,MX,y+18);
    y+=34;

    // três componentes em grade tabular limpa (sem caixas cinzas empilhadas)
    const comp=[
      {label:'Base fixa',sub:'Componente Fixo/IED',val:last.fixo},
      {label:'Vínculo com a comunidade',sub:'CVAT',val:last.vin},
      {label:'Qualidade do atendimento',sub:'Componente de Qualidade',val:last.qual}
    ];
    const colW=tW/3,rowH=52;
    doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.7);
    doc.line(MX,y,MX+tW,y);
    doc.line(MX,y+rowH,MX+tW,y+rowH);
    comp.forEach((c,i)=>{
      const cx=MX+i*colW;
      if(i>0){
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.7);
        doc.line(cx,y+6,cx,y+rowH-6);
      }
      const px=i===0?cx:cx+12;
      setF('bold',8.6,P.SUB);doc.text(c.label,px,y+15);
      setF('titulo',15.5,P.NAVY);doc.text(fmtBRL(c.val),px,y+34);
      setF('normal',7.8,P.MUTED);doc.text(c.sub,px,y+46);
    });
    y+=rowH+12;

    // aviso de estimativa logo abaixo dos valores
    y+=desenharAvisoEstimativa(doc,MX,y,tW,avisoEstimativaPdf(parsed.rows,lastParams),{fs:7.8})+24;

    // ---- bloco 2: um passo realista (não o potencial distante) ----
    y=pdfSecTitle(doc,MX,y,'Próximo passo realista para ampliar o repasse');

    const passos=computeProximosPassos(parsed.rows,last.quad,lastParams);
    if(!passos.length){
      doc.setFillColor(...hex2rgb(P.GREEN_BG));
      doc.setDrawColor(...hex2rgb('#b7dec4'));doc.setLineWidth(0.7);
      doc.roundedRect(MX,y,tW,64,2.5,2.5,'FD');
      setF('titulo',11.5,P.GREEN);
      doc.text('Todas as equipes já estão na classificação máxima (Ótimo)',MX+16,y+25);
      setF('normal',9.5,P.SUB);
      doc.text('Com o quantitativo atual de equipes, o município já recebe o maior valor possível neste quadrimestre.',MX+16,y+43);
      y+=64+24;
    }else{
      const top=passos[0];
      const n=Math.round(top.n),full=semEquipes(TYPE_META[top.tipo].full);
      const linha1=n>1
        ?`Hoje, ${n} equipes de ${full} estão classificadas como "${top.classeAtual}" no critério de ${top.componente}.`
        :`Hoje, ${n} equipe de ${full} está classificada como "${top.classeAtual}" no critério de ${top.componente}.`;
      const linha2=n>1
        ?`Subindo para "${top.classeProxima}" no próximo quadrimestre, o repasse mensal estimado aumenta:`
        :`Subindo para "${top.classeProxima}" no próximo quadrimestre, o repasse mensal estimado aumenta:`;

      setF('normal',10,P.INK);
      const l1=doc.splitTextToSize(linha1,tW-32);
      const l2=doc.splitTextToSize(linha2,tW-32);
      const boxH=22+(l1.length+l2.length)*13+4+44;

      // bloco corporativo contido: superfície clara + filete superior navy + contraste alto
      doc.setFillColor(...hex2rgb(P.SURFACE));
      doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.7);
      doc.roundedRect(MX,y,tW,boxH,2.5,2.5,'FD');
      doc.setFillColor(...hex2rgb(P.NAVY));
      doc.rect(MX,y,tW,2.5,'F');

      let by=y+20;
      setF('normal',10,P.INK);
      l1.forEach((ln,i)=>doc.text(ln,MX+16,by+i*13));
      by+=l1.length*13+3;
      setF('normal',10,P.SUB);
      l2.forEach((ln,i)=>doc.text(ln,MX+16,by+i*13));
      by+=l2.length*13+21;

      setF('titulo',22,P.GREEN);
      doc.text('+ '+fmtBRL(top.gain)+' / mês',MX+16,by);
      setF('normal',9.2,P.MUTED);
      doc.text(`Cerca de ${fmtBRL(top.gain*4)} já no próximo quadrimestre`,MX+16,by+15);
      y+=boxH+14;

      if(passos[1]){
        const p2=passos[1],n2=Math.round(p2.n);
        const frase2=`${n2} equipe${n2>1?'s':''} de ${semEquipes(TYPE_META[p2.tipo].full)} em "${p2.classeAtual}" (${p2.componente}) subindo para "${p2.classeProxima}".`;
        const valTxt='+ '+fmtBRL(p2.gain)+' / mês';
        setF('titulo',13);const vw=doc.getTextWidth(valTxt);
        setF('normal',9.2);const f2=doc.splitTextToSize(frase2,tW-vw-34);
        const bh=Math.max(40,18+f2.length*12+8);
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.setLineWidth(0.7);
        doc.line(MX,y,MX+tW,y);
        setF('bold',8.2,P.MUTED);doc.text('Outra oportunidade',MX,y+14);
        setF('normal',9.2,P.INK);f2.forEach((ln,i)=>doc.text(ln,MX,y+27+i*12));
        setF('titulo',13,P.GREEN);doc.text(valTxt,PW-MX,y+bh/2+5,{align:'right'});
        doc.setDrawColor(...hex2rgb(P.LINE2));doc.line(MX,y+bh,MX+tW,y+bh);
        y+=bh+12;
      }
    }

    // ---- bloco 3: como o repasse evoluiu ----
    const serie=lastRes.slice(-6);
    const espaco=PH-76-y-12-26-26;
    if(serie.length>=2&&espaco>=48){
      y+=12;
      y=pdfSecTitle(doc,MX,y,'Evolução do repasse mensal');
      const chH=Math.min(92,espaco-6),baseY=y+chH+6,max=Math.max(...serie.map(r=>r.total))||1;
      const n=serie.length,slot=tW/n,bw=Math.min(58,slot*0.54);
      serie.forEach((r,i)=>{
        const h=Math.max(4,(r.total/max)*chH*0.82),bx=MX+i*slot+(slot-bw)/2,isLast=i===n-1;
        doc.setFillColor(...hex2rgb(isLast?P.NAVY:'#c4d2df'));
        doc.roundedRect(bx,baseY-h,bw,h,1.5,1.5,'F');
        setF('bold',8.5,isLast?P.NAVY:P.SUB);doc.text(fmtBRLcurto(r.total),bx+bw/2,baseY-h-6,{align:'center'});
        setF(isLast?'bold':'normal',8.4,isLast?P.NAVY:P.MUTED);doc.text(qCode(r.quad),bx+bw/2,baseY+14,{align:'center'});
      });
      doc.setDrawColor(...hex2rgb(P.LINE));doc.setLineWidth(0.8);doc.line(MX,baseY,PW-MX,baseY);
    }

    // ---- rodapé institucional ----
    pdfRodape(doc,{
      mx:MX,
      avisoTopo:'Os valores podem divergir dos registrados no Fundo Municipal de Saúde.',
      rodTxt:`Baseado no relatório público do SIAPS. Ferramenta de apoio; não substitui a conciliação com o Fundo Municipal, o e-Gestor nem os demonstrativos oficiais do FNS. ${AVISO_IA}`
    });

    const pdfFilenameResumo='Resumo_Secretario_'+slugify(parsed.nomeMuni)+'_'+slugify(last.quad)+'.pdf';
    doc.save(pdfFilenameResumo);
    offerPdfFallback(doc,pdfFilenameResumo,'pdf-fallback-resumo');
  }catch(err){
    console.error(err);
    alert('Não foi possível gerar o resumo: '+err.message);
  }finally{
    btn.textContent=prevTxt;btn.classList.remove('disabled');
  }
}
