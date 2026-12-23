const $=id=>document.getElementById(id), esc=v=>String(v??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const list=a=>a.length?'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>Нет данных</p>'
const money=n=>Number.isFinite(n)?'£'+n.toLocaleString('en-GB'):'—',range=r=>money(r.min)+' – '+money(r.max)
const names=['Доменная экспертиза','Измеримость достижений','Лидерский опыт','Структура и читаемость','ATS-оптимизация','Техническая глубина','Релокация']
let selected=''
async function render({data:d,criteria,source,revision},demo){
 $('actions').hidden=false
 $('notice').textContent=''
 const c=d.candidate,a=d.assessment,s=d.salary_assessment,v=d.skilled_worker_visa,m=d.summary
 $('result').innerHTML=`
 <section id="hero"><div><small>${demo?'ДЕМО · Вымышленный кандидат':esc(selected)}</small><h1>${esc(c.full_name)}</h1>${esc(c.current_position)} · ${esc(c.current_location)}</div>
 <div><small>Средний балл</small><br><em>${esc(a.overall_score)}</em> / 10</div></section>
 <article id="jobs">
 ${d.top_companies?.length?`<h2>Топ компаний по доменному опыту</h2>
 <p>Персональный список для поиска. Наличие открытых вакансий проверяется отдельно.</p>
 <ol class="targets">${d.top_companies.map(t=>`<li><b>${esc(t.name)}</b> · ${esc(t.domain)}<div>${esc(t.reason)}</div><small>${esc(t.role)}</small></li>`).join('')}</ol><hr>`:''}
 <section><h2>Вакансии по резюме</h2><button class="primary" id="searchJobs">Найти релевантные вакансии</button></section>
 <small class="controls">${demo?'Демо-профиль. ':''}Поиск по открытым объявлениям LinkedIn, Indeed, других площадок и работодателей. Сначала проверяем компании из списка. Если вакансий меньше шести, расширяем поиск. Оба этапа расходуют баланс OpenAI.</small>
 <div id="jobList"></div>
 <section class="controls"><button hidden id="moreJobs">Посмотреть ещё</button><button hidden id="exportJobs">Сохранить в Excel</button><span id="jobsStatus" role="status"></span></section>
 </article>
 <article id="viewer"></article><article id="phrases"><h2>Формулировки из CV</h2><small>Наведите курсор на цитату или выберите её клавишей Tab для пояснения.</small>
 ${d.phrases.map(x=>`<div class="phrase ${esc(x.kind)}" tabindex="0"><b>${esc(({strong:'Сильная',weak:'Слабая',unclear:'Нужно уточнить'})[x.kind])}</b>${esc(x.quote)}<div class="why">${esc(x.why)}</div></div>`).join('')||'<p>Нет цитат для оценки.</p>'}</article>
 <aside><article><h2>Профиль компетенций</h2>${criteria.map((k,i)=>{
 const x=a[k]
 return `<details><summary>${names[i]}<progress max="10" value="${Number(x.score)||0}"></progress><b>${esc(x.score)}</b></summary><p>${esc(x.reasoning)}</p>${list(x.evidence)}</details>`
 }).join('')}<hr><small>Нажмите на критерий для пояснений. Все оценки имеют равный вес. Пропуски исключены.</small></article>
 <article><h2>Зарплата в UK</h2><label>Ориентир за год до налогов</label><h1>${money(s.realistic_target)}</h1>UK · ${range(s.uk_nationwide)}<br>Лондон · ${range(s.london)}<p>Оценка модели без проверки рыночных данных.</p><hr><h2>Стратегия поиска</h2>${esc(m.recommended_strategy)}</article></aside>
 <article><aside><div><h2>Сильные стороны</h2>${list(m.strengths)}</div><div><h2>Зоны роста</h2>${list(m.weaknesses)}</div></aside></article>
 <article><h2>Подходящие позиции</h2>${d.recommended_positions.map(p=>`<hr><label>Совпадение · ${esc(p.match_score)}%</label><h2>${esc(p.title)} · ${range(p.salary_uk)}</h2>${esc(p.reasoning)}<p>Недостающие компетенции · ${esc(p.missing_competencies.join(', ')||'—')}</p>`).join('')||'Недостаточно данных'}</article>
 <article id="changes"><h2>Что исправить в CV</h2>
 ${d.improvements.map((x,i)=>`<hr><label>${i+1}. ${esc(x.section)} · ${esc(x.priority)}</label><p>${esc(x.problem)} ${esc(x.impact)}</p><b>${esc(x.recommendation)}</b><p>${esc(x.example)}</p>${list(x.questions_for_candidate)}
 <form class="editor guideForm">
 <label for="note-${i}">Уточнения к пункту ${i+1}</label>
 <textarea id="note-${i}" name="note" required maxlength="5000" placeholder="Ответьте на вопросы выше или добавьте факты и цифры для этой правки…"></textarea>
 <small>${demo?'Демо использует локальный шаблон.':'В OpenAI отправятся этот пункт, должность, целевой рынок и ваши уточнения.'}</small>
 <button type="submit">Создать промпт</button><p role="alert"></p>
 <div class="guideOutput" hidden><label for="prompt-${i}">Промпт для этой правки</label>
 <textarea id="prompt-${i}" name="ready" rows="9"></textarea>
 <section><button type="button">Скопировать промпт</button><span role="status"></span></section>
 <p>Вставьте промпт в ChatGPT и приложите исходное резюме.</p></div>
 </form>`).join('')||'Нет рекомендаций'}</article>
 <article><h2>Skilled Worker Visa</h2><p>Предварительная оценка · актуальные правила не проверены. Вывод о праве на визу требует отдельной проверки.</p>
 Профессиональное соответствие · ${esc(v.professional_suitability)}<br>Профессия · ${esc(v.occupation_eligibility)}<br>Зарплата · ${esc(v.salary_eligibility)}<br>Английский · ${esc(v.english_requirement)}<hr><label>Что уточнить</label>${list([...v.blocking_factors,...v.unknown_factors])}<label>Следующие шаги</label>${list(v.recommendations)}</article>
 <details><summary>Полный JSON</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(d,null,2))}</pre></details>`
 setupJobs(revision)
 setupGuide(d.improvements,revision,demo)
 await showCV(source??demoText,d.phrases)

}
function bind(id,fn){$(id).onclick=async()=>{
 const busy=b=>document.querySelectorAll('button').forEach(x=>x.disabled=b)
 busy(true);$('msg').textContent=''
 try{await fn()}catch(e){$('msg').textContent=e.message.split('Error: ').pop()}finally{busy(false)}
}}
bind('pick',async()=>{const f=await cv.pick();if(f){cleanup();selected=f;$('pick').textContent=f;$('actions').hidden=true;$('result').replaceChildren()}})
bind('demo',async()=>render(await cv.demo(),true))
bind('run',async()=>{
 if(!selected)throw Error('Выберите резюме.')
 cleanup();$('actions').hidden=true;$('result').replaceChildren();$('msg').textContent='Анализируем резюме…'
 loadStatus('Анализируем резюме…');try{await render(await cv.run(),false)}finally{loadStatus()} $('msg').textContent=''
})
bind('pdf',async()=>{
 const closed=[...document.querySelectorAll('article details:not([open])')]
 try{
 closed.forEach(x=>x.open=true)
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 $('notice').textContent=await cv.pdf()?'PDF сохранён':''
 }finally{closed.forEach(x=>x.open=false)}
})
function markdown(){
 const root=$('result').cloneNode(true)
 root.querySelectorAll(':scope > details,#viewer,#phrases small,.editor,#jobs button,#jobs .controls').forEach(x=>x.remove())
 function convert(n){
 if(n.nodeType===3)return n.textContent.trim().replaceAll('<','&lt;')
 const body=[...n.childNodes].map(convert).filter(Boolean).join(' ').trim()
 switch(n.tagName){
 case 'A':return '['+body+']('+n.href+')'
 case 'H1':return '# '+body+'\n\n'
 case 'H2':return '\n\n## '+body+'\n\n'
 case 'SUMMARY':return '\n### '+n.firstChild.textContent.trim()+' — '+n.querySelector('b').textContent+'/10\n\n'
 case 'B':case 'LABEL':return '**'+body+'** '
 case 'LI':return '- '+body+'\n'
 case 'BR':case 'HR':return '\n\n'
 case 'DETAILS':case 'DIV':case 'P':case 'SMALL':case 'ARTICLE':case 'UL':return '\n\n'+body+'\n\n'
 default:return body
 }
 }
 return convert(root).replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim()+'\n'
}
bind('copy',async()=>{await cv.copy(markdown());$('notice').textContent='Markdown скопирован'})
function loadStatus(text){
 $('loading').hidden=!text
 $('loading').querySelector('b').textContent=text||''
}
function setupGuide(issues,revision,demo){
 document.querySelectorAll('.guideForm').forEach((form,i)=>{
 const out=form.querySelector('.guideOutput'),result=form.elements.ready,error=form.querySelector('[role=alert]')
 const input=form.elements.note,status=form.querySelector('[role=status]')
 input.oninput=()=>{out.hidden=true;error.textContent='';status.textContent=''}
 result.oninput=()=>status.textContent=''
 form.onsubmit=async e=>{
  e.preventDefault()
  const note=input.value.trim()
  if(!note){error.textContent='Добавьте уточнение к этому пункту.';return}
  error.textContent=status.textContent=''
  const controls=[...document.querySelectorAll('.guideForm button[type=submit],#jobs button,#run,#pick,#demo,#manage'),input]
  controls.forEach(c=>c.disabled=true)
  loadStatus('Создаём промпт для пункта '+(i+1)+'…')
  try{
   result.value=demo?[
    'Измени только указанный фрагмент приложенного CV. Сохрани язык резюме и подтверждённые факты.',
    issues[i].section+' — '+issues[i].recommendation,
    'Мои уточнения\n'+note,
    'Верни текст для замены и укажи место вставки. Если данных недостаточно, задай вопросы.'
   ].join('\n\n'):await cv.guide(revision,i,note)
   out.hidden=false
   out.scrollIntoView({block:'nearest',behavior:'smooth'})
  }catch(e){error.textContent=e.message}
  finally{controls.forEach(c=>c.disabled=false);loadStatus()}
 }
 out.querySelector('button').onclick=async()=>{
  try{await cv.copy(result.value);status.textContent='Скопировано'}
  catch{result.select();status.textContent='Текст выделен. Нажмите ⌘C или Ctrl+C.'}
 }
 })
}
function setupJobs(revision){
 const search=$('searchJobs'),more=$('moreJobs'),excel=$('exportJobs'),status=$('jobsStatus'),box=$('jobList')
 async function run(){
  const buttons=document.querySelectorAll('#jobs button,#demo,#manage,#run,#pick,.guideForm button[type=submit]')
  buttons.forEach(b=>b.disabled=true)
  status.textContent='Ищем объявления и сверяем требования с CV…'
  status.className='working'
  try{
   const {items,added,partial}=await api('vacancies',[revision])
   status.textContent=added?'Добавлено вакансий — '+added+'. Всего — '+items.length:'Новых вакансий с подтверждёнными ссылками не найдено. Попробуйте ещё раз.'
   if(partial)status.textContent+=' Расширенный поиск недоступен. Показаны результаты из топа.'
   if(!items.length)return
   search.hidden=true;more.hidden=excel.hidden=false
   const prior=new Set([...box.querySelectorAll('.job h2 a')].map(a=>a.href))
   box.innerHTML='<p>Сначала показаны вакансии компаний из топа. В каждой группе прямые совпадения идут перед смежными. Вес доменного опыта — 60%, навыков — 25%, уровня позиции — 15%. Проверьте актуальность объявления перед откликом.</p>'+items.map(j=>`
    <div class="job"><section><h2><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">${esc(j.title)} ↗</a></h2><b class="match">${esc(j.score)}% совпадения</b></section>
    ${j.topRank?`<label>Топ · №${esc(j.topRank)} </label>`:''}<b>${esc(j.company)}</b> · ${esc(j.location)}
    <p>${esc(j.description||'Описание компании недоступно.')}</p>
    <p><b>${j.domain>=80?'Прямое совпадение':'Смежный домен'} · ${esc(j.domain)}%</b> — ${esc(j.domainReason)}</p>
    <div><b>Зарплата</b> · ${esc(j.salary||'Не указана')}</div>
    <div><b>Визовое спонсорство</b> · ${esc(j.sponsorship||'Не указано')}</div>
    <p><b>Почему подходит</b> · ${esc(j.why)}</p>
    <p><b>Что уточнить</b> · ${esc(j.gaps)}</p>
    <small>Навыки ${esc(j.skills)}% · Уровень позиции ${esc(j.experience)}%</small>
    <div><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">Открыть на ${esc(new URL(j.url).hostname)}</a> · ${esc(j.date)}</div></div>`).join('')
   if(added&&prior.size)[...box.querySelectorAll('.job')].find(row=>!prior.has(row.querySelector('a').href))?.scrollIntoView({behavior:'smooth'})
  }catch(e){status.textContent=e.message}
  finally{buttons.forEach(b=>b.disabled=false);status.className=''}
 }
 search.onclick=more.onclick=run
 excel.onclick=async()=>{
  excel.disabled=true
  try{
   const data=await api('excel',[revision])
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
   a.download='CV-Lens-jobs-'+new Date().toISOString().slice(0,10)+'.xlsx'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }catch(e){status.textContent=e.message}finally{excel.disabled=false}
 }
}
