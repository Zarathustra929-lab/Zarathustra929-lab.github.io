(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const root = document.documentElement;
  const remember = (key, value) => { try {localStorage.setItem('xw-'+key, value)} catch {} };
  const recall = key => { try {return localStorage.getItem('xw-'+key)} catch {return null} };

  const mode = $('#mode');
  function reflect() {
    const dark = root.dataset.theme === 'dark';
    mode.setAttribute('aria-pressed',String(dark));
    mode.title = dark ? '切换到日间模式' : '切换到夜间模式';
  }
  reflect();
  mode.onclick = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    remember('mode',root.dataset.theme);
    reflect();
  };
  const menu = $('#menu');
  function toggleMenu(open) {
    $('#navigation').classList.toggle('open',open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded')!=='true');
  document.addEventListener('click',e => { if (!e.target.closest('#menu')) toggleMenu(false) });
  document.addEventListener('focusin',e => { if (!e.target.closest('.mast')) toggleMenu(false) });

  const entries = $('#entries');
  if (entries) {
    const items = all('.entry');
    function applyView(view) {
      entries.classList.toggle('list',view==='list');
      all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    }
    applyView(recall('view')==='list'?'list':'grid');
    for(const b of all('[data-view]')) b.onclick = () => {
      remember('view',b.dataset.view);
      applyView(b.dataset.view);
    };
    function filter(tag){
      for(const b of all('[data-tag]')) b.setAttribute('aria-pressed',String(b.dataset.tag===tag));
      for(const p of items) p.hidden=!!tag && !JSON.parse(p.dataset.topics).includes(tag);
      $('#no-entries').hidden=items.some(item=>!item.hidden);
    }
    for(const b of all('[data-tag]')) b.onclick = () => {
      filter(b.dataset.tag);
      history.replaceState({tag:b.dataset.tag},'');
    };
    filter(history.state?.tag || '');
    $('#wander').onclick=()=>{
      const candidates=items.filter(p=>!p.hidden&&!p.hasAttribute('data-locked'));
      if(candidates.length) candidates[Math.floor(Math.random()*candidates.length)].querySelector('a').click();
      else location.assign('/archives/');
    };
  }

  const search=$('#search-dialog'), input=$('#query'), results=$('#results'), status=$('.find-status');
  let index;
  function highlighted(element,text,key){
    const start=key?text.toLowerCase().indexOf(key):-1;
    if(start===-1){element.textContent=text;return}
    const mark=document.createElement('mark');
    mark.textContent=text.slice(start,start+key.length);
    element.append(text.slice(0,start),mark,text.slice(start+key.length));
  }
  function matches(){
    if(!index) return;
    const key=input.value.toLowerCase().trim();
    results.replaceChildren();
    const hits=index.filter(r=>!key || r.all.includes(key));
    status.textContent=key ? (hits.length?'找到 '+hits.length+' 篇文章':'没有找到相关文章，换个词试试。') : '全部文章';
    for(const r of hits){
      const a=document.createElement('a'), title=document.createElement('strong'), p=document.createElement('p');
      a.href=r.url;
      highlighted(title,r.title,key);
      const offset=Math.max(0,r.text.toLowerCase().indexOf(key)-20);
      highlighted(p,(offset?'…':'')+r.text.slice(offset,offset+66)+(r.text.length>offset+66?'…':''),key);
      a.append(title,p);
      results.append(a);
    }
  }
  async function openSearch(){
    if(search.open) return;
    toggleMenu(false);
    search.showModal();
    input.focus();
    input.select();
    if(!index){
      status.textContent='正在读取文章…';
      try{
        const response=await fetch('/search.xml');
        if(!response.ok) throw new Error('index');
        const xml=new DOMParser().parseFromString(await response.text(),'application/xml');
        if(xml.querySelector('parsererror')) throw new Error('xml');
        index=Array.from(xml.querySelectorAll('entry'),entry=>{
          const read = name => entry.querySelector(name)?.textContent||'';
          const title=read('title'),url=read('url');
          const raw=read('content');
          const template=document.createElement('template');
          template.innerHTML=raw.includes('hexo-blog-encrypt')?'有些事只适合收藏。':raw;
          template.content.querySelectorAll('script,style').forEach(el=>el.remove());
          const text=template.content.textContent.replace(/\s+/g,' ').trim();
          const all=[title,text,read('tags'),read('categories')].join(' ').toLowerCase();
          return {title,text,url,all};
        }).filter(r=>r.url.startsWith('/')&&!r.url.startsWith('//')).sort((a,b)=>b.url.localeCompare(a.url));
      }catch{
        status.textContent='暂时无法读取索引，请稍后重新打开搜索。';
        return;
      }
    }
    matches();
  }
  $('#find').onclick=openSearch;
  search.addEventListener('click',e=>{
    const box=search.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) search.close();
  });
  input.oninput=matches;
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      results.querySelector('a')?.click();
    }
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !e.isComposing) {
      toggleMenu(false);
      if(search.open){ e.preventDefault(); search.close(); }
    }
    if(e.target.matches('input,textarea,[contenteditable=true]')) return;
    if(e.key==='/'||((e.metaKey||e.ctrlKey)&&e.key==='k')){
      e.preventDefault();
      openSearch();
    }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted && search.open) search.close()});

  if($('#text')){
    const body=$('#text'), top=$('.up'), bar=$('.read-bar');
    const sizes=['','20px','22px','16px'];
    let size=Math.max(0,sizes.indexOf(recall('size')));
    const apply=()=>body.style.setProperty('--read-size',sizes[size]);
    apply();
    $('#type-size').onclick=()=>{size=(size+1)%sizes.length;apply();remember('size',sizes[size])};
    function progress(){
      const span=Math.max(1,body.offsetHeight+body.offsetTop-innerHeight);
      const fraction=Math.min(1,Math.max(0,scrollY/span));
      top.hidden=scrollY<280;
      top.querySelector('span').textContent=Math.round(fraction*100)+'%';
      bar.style.transform='scaleX('+fraction+')';
    }
    addEventListener('scroll',progress,{passive:true});
    addEventListener('resize',progress);
    new ResizeObserver(progress).observe(body);
    for(const block of all('.highlight')){
      const button=document.createElement('button');
      button.className='copy';button.textContent='复制';
      button.onclick=async()=>{
        try{await navigator.clipboard.writeText(block.querySelector('.code')?.innerText||'');button.textContent='已复制'}
        catch{button.textContent='请手动复制'}
        setTimeout(()=>button.textContent='复制',1700);
      };
      block.append(button);
    }
  }
  const days=$('#days');
  if(days) days.textContent='已运行 '+Math.floor((Date.now()-Number(days.dataset.start))/86400000)+' 天';
  const counts=$('#counts');
  if(counts) {
    for (const id of ['site_pv','site_uv','page_pv']) {
      const el=$('#busuanzi_value_'+id);
      if(!el) continue;
      new MutationObserver(()=>{if(el.textContent) el.parentElement.hidden=false}).observe(el,{childList:true,subtree:true,characterData:true});
    }
    const script=document.createElement('script');
    script.src=counts.dataset.url;script.async=true;
    document.head.append(script);
  }
})();
