const $ = id => document.getElementById(id)
const icons = {
  history:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
  expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  back:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12',
  arrow:'M4 12h16m-6-6 6 6-6 6'
}
document.querySelectorAll('i').forEach(i=>{
  i.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i.dataset.icon]+'"/></svg>'
})
const autumn='秋冬合集', all='全部图集'
const scores=store.scores
const label=v=>typeof v==='number'?v+' 分':'旧评 · '+v
const inGroup=(c,g)=>g===all||(g===autumn?c.seasons.some(s=>/[秋冬]/.test(s)):c.group===g)
const reasons=['配色','上衣版型','衣长比例','内搭层次','裤型','鞋子','面料质感','整体氛围','适合自己']
const main=document.querySelector('main')
const mobile=matchMedia('(max-width:780px), (max-height:500px) and (pointer:coarse)')
const details=document.querySelector('details')
const localPanel=$('local')
$('more').onclick=()=>$('tools').showModal()
$('edit').onclick=()=>$('extra').showModal()
function layout(){
  hidePreview()
  $('extra').append(details)
  $('tools').append(localPanel)
  details.open=true
  $('more').hidden=!store.local
  setCompact(false)
}
mobile.addEventListener('change',layout)
$('cloud').onclick=()=>$('extra').showModal()
function setCompact(enabled){
  enabled=enabled&&!mobile.matches
  main.classList.toggle('compact',enabled)
  mark($('compact'),enabled)
}
setCompact(localStorage.cloCompact!=='off')
$('compact').onclick=()=>{
  const enabled=!main.classList.contains('compact')
  setCompact(enabled)
  localStorage.cloCompact=enabled?'on':'off'
}
const drafts=JSON.parse(localStorage.cloDrafts||'{}')
let cards=[], deck=[], current, draft, tab, trail=[], drag
async function display(img,card){
  const id=card.id
  img.dataset.id=id
  if(!window.cloVault){img.src=card.url||'/image/'+id;return}
  img.removeAttribute('src')
  try{
    const src=await cloVault.photo(id)
    if(img.dataset.id===id){
      img.onload=img.onerror=()=>URL.revokeObjectURL(src)
      img.src=src
    }else URL.revokeObjectURL(src)
  }catch{
    if(img.dataset.id===id)img.alt='图片加载失败，请刷新重试'
  }
}
const pointer=()=> 'cloCursor:'+ $('group').value
function button(text,click,on=false){
  const b=document.createElement('button')
  b.textContent=text
  b.onclick=click
  mark(b,on)
  return b
}
function mark(b,on){
  b.classList.toggle('on',on)
  b.setAttribute('aria-pressed',String(on))
}
function remember(){
  updateEdit()
  drafts[current.id]=draft
  localStorage.cloDrafts=JSON.stringify(drafts)
  if(store.local || scores.includes(draft.rating))saveFeedback(current,structuredClone(draft))
}
let pending=Promise.resolve()
function saveFeedback(card,value){
  pending=pending.then(async()=>{
    try{
      await store.save(card,value)
      card.feedback=value
      if(JSON.stringify(drafts[card.id])===JSON.stringify(value)){
        delete drafts[card.id]
        localStorage.cloDrafts=JSON.stringify(drafts)
      }
      if(current===card)$('error').textContent=''
      updateProgress()
    }catch(err){
      $('error').textContent=err.message==='409'?'评分已在其他页面更新，请刷新核对。':'保存失败，草稿已保留，请重试。'
    }
  })
}
function updateEdit(){
  $('cloud').textContent=draft.notes||'写备注'
}
function render(){
  updateEdit()
  for(const b of $('rate').children) mark(b,Number(b.dataset.rate)===draft.rating)
  mark($('try-on'),draft.wouldWear===true)
  for(const b of $('wear').children) mark(b,String(draft.wouldWear)===b.dataset.wear)
  $('floating-tags').hidden=!draft.rating
  for(const [id,key,options] of [
    ['positive','likeReasons',['版型','氛围','颜色','叠穿','比例','搭配','上装','下装','配饰']],
    ['negative','dislikeReasons',['版型显胖','土气','npc','比例','搭配','上装','下装','配饰']]
  ]){
    $(id).parentElement.hidden=key!==tab
    $(id).replaceChildren(...[...new Set([...options,...draft[key]])].map(reason=>
      button(reason,()=>{
        const active=draft[key].includes(reason)
        draft[key]=active?draft[key].filter(v=>v!==reason):[...draft[key],reason]
        remember()
        render()
      },draft[key].includes(reason))))
  }
}
function nextCard(){
  const i=deck.indexOf(current)
  return deck.slice(i+1).concat(deck.slice(0,i)).find(c=>!c.feedback.rating)
}
function updateProgress(){
  $('count').textContent=cards.filter(c=>c.feedback.rating).length
  const done=deck.filter(c=>c.feedback.rating).length
  $('done').textContent='已评价 '+done+' / '+deck.length
  $('bar').style.width=done/deck.length*100+'%'
}
function show(card, push=true){
  document.body.classList.remove('clean')
  hidePreview()
  if(push && current && card!==current)trail.push(current)
  current=card
  updateProgress()
  main.hidden=!card
  $('status').hidden=!!card
  if(!card){
    localStorage.removeItem(pointer())
    $('status').replaceChildren('这组已全部评价完成',button('回看评价',()=>historyList()))
    return
  }
  localStorage.setItem(pointer(),card.id)
  draft=structuredClone(drafts[card.id]||card.feedback)
  tab=draft.rating==='低'||(draft.rating && draft.rating<3)?'dislikeReasons':'likeReasons'
  display($('pic'),card)
  $('number').textContent='#'+card.number
  $('author').textContent=card.author
  $('position').textContent=(deck.indexOf(card)+1)+' / '+deck.length
  $('notes').value=draft.notes||''
  $('error').textContent=''
  render()
  window.scrollTo(0,0)
  const next=nextCard()
  if(next) display(new Image(),next)
}
function selectGroup(name,specific){
  $('group').value=name
  localStorage.cloRatingGroup=name
  deck=cards.filter(c=>inGroup(c,name))
  trail=[]
  current=null
  show(specific||deck.find(c=>c.id===localStorage.getItem(pointer()))||deck.find(c=>!c.feedback.rating))
}
function rate(value){
  draft.rating=value
  tab=value<3?'dislikeReasons':'likeReasons'
  $('error').textContent=''
  remember()
  render()

}
const slider=$('rate')
for(const score of scores){
  const b=button(score,()=>rate(score))
  b.dataset.rate=score
  b.setAttribute('aria-label',label(score))
  if(!Number.isInteger(score))b.classList.add('half')
  slider.append(b)
}
function slide(e){
  const first=slider.firstElementChild.getBoundingClientRect()
  const index=Math.floor((e.clientX-first.left)/first.width)
  const value=scores[Math.max(0,Math.min(scores.length-1,index))]
  if(draft && draft.rating!==value)rate(value)
}
slider.onpointerdown=e=>{
  if(!e.isPrimary||e.button)return
  slider.setPointerCapture(e.pointerId)
  slide(e)
}
slider.onpointermove=e=>{if(slider.hasPointerCapture(e.pointerId))slide(e)}
slider.onpointerup=slider.onpointermove

$('try-on').onclick=()=>toggleWear(true)
for(const b of $('wear').children)b.onclick=()=>toggleWear(b.dataset.wear==='true')
function toggleWear(v){
  draft.wouldWear=draft.wouldWear===v?null:v
  remember()
  render()
}
$('notes').oninput=()=>{draft.notes=$('notes').value||null;remember()}
function back(){if(trail.length)show(trail.pop(),false)}
function skip(){
  const next=nextCard()
  if(next)show(next)
  else if(current.feedback.rating)show(null)
  else $('error').textContent='这组只剩这一套未评价，可以先切换图集。'
}
const frame=$('photo')
function preview(e){
  if(e.pointerType==='mouse' && !e.buttons && main.classList.contains('compact')){
    frame.classList.add('preview')
  }
}
function hidePreview(){frame.classList.remove('preview')}
frame.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hidePreview()})
frame.addEventListener('pointerenter',preview)
frame.addEventListener('pointermove',preview)
for(const event of ['pointerdown','pointercancel'])frame.addEventListener(event,hidePreview)
window.addEventListener('blur',hidePreview)
document.addEventListener('pointerdown',e=>{
  if(!frame.contains(e.target))hidePreview()
})
let tapStart
frame.addEventListener('pointerdown',e=>{
  delete frame.dataset.tap
  tapStart=e.isPrimary && !e.button && !e.target.closest('button')
    ? {x:e.clientX,y:e.clientY,wasOpen:frame.classList.contains('preview')} : null
},true)
frame.addEventListener('pointerup',e=>{
  if(tapStart &&
      Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<8){
    if(mobile.matches)frame.dataset.tap='yes'
    else if(main.classList.contains('compact'))frame.classList.toggle('preview',!tapStart.wasOpen)
  }
  tapStart=null
})
frame.onclick=e=>{
  if(frame.dataset.tap && !e.target.closest('button'))document.body.classList.toggle('clean')
}
frame.onpointerdown=e=>{
  if(!e.isPrimary||e.button||e.target.closest('button'))return
  drag=e.clientX
  frame.setPointerCapture(e.pointerId)
  frame.style.transition='none'
}
frame.onpointermove=e=>{
  if(drag==null||!e.isPrimary)return
  const dx=e.clientX-drag
  frame.style.transform='translateX('+dx*.45+'px) rotate('+dx*.04+'deg)'
  $('stamp').textContent=dx>0?'上一套':'跳过'

  $('stamp').style.opacity=Math.min(1,Math.abs(dx)/65)
}
frame.onpointercancel=frame.onpointerup=e=>{
  if(drag==null||!e.isPrimary)return
  const dx=e.clientX-drag
  drag=null
  frame.style.transition='transform .2s'
  frame.style.transform=''
  $('stamp').style.opacity=0
  if(e.type==='pointerup'&&Math.abs(dx)>55){if(dx>0)back();else skip()}
}
$('zoom').onclick=()=>{
  display($('full').querySelector('img'),current)
  $('full').showModal()
}
$('full').querySelector('img').onclick=()=>$('full').close()
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close()
const lazy=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
    lazy.unobserve(e.target)
    display(e.target,{id:e.target.dataset.id})
  }
})
function historyList(filter='全部'){
  lazy.disconnect()
  $('filters').replaceChildren(...['全部',...scores.slice().reverse(),...['高','中','低'].filter(v=>cards.some(c=>c.feedback.rating===v))].map(v=>button(v==='全部'?v:label(v),()=>historyList(v),filter===v)))
  const rated=cards.filter(c=>c.feedback.rating&&(filter==='全部'||c.feedback.rating===filter))
  $('grid').replaceChildren(...rated.map(c=>{
    const b=button('#'+c.number+' · '+label(c.feedback.rating),()=>{
      $('list').close()
      selectGroup(deck.includes(c)?$('group').value:all,c)
    })
    const img=new Image()
    img.loading='lazy'
    if(window.cloVault){img.dataset.id=c.id;lazy.observe(img)}
    else display(img,c)
    b.prepend(img)
    return b
  }))
  if(!rated.length)$('grid').textContent='暂无评价'
  if(!$('list').open)$('list').showModal()
}
$('history').onclick=()=>historyList()
$('group').onchange=e=>selectGroup(e.target.value)
async function loadGallery(){
  const rows=await store.load()
  if(store.local){
    $('local').hidden=false
    $('export').onclick=()=>{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(store.backup(cards),null,2)],{type:'application/json'}))
      link.download='穿搭评分-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    }
    $('import').onclick=()=>$('file').click()
    $('file').onchange=async e=>{
      const file=e.target.files[0]
      e.target.value=''
      if(!file)return
      try{
        const plan=store.prepare(JSON.parse((await file.text()).replace(/^\uFEFF/,'')),cards)
        const {changes,unknown,conflicts}=plan
        const skip=unknown?'，跳过 '+unknown+' 条未匹配记录':''
        if(!changes.length)return alert('没有需要更新的评分'+skip)
        const pending=changes.filter(c=>drafts[c.id]).length
        if(!confirm('新增 '+(changes.length-conflicts)+' 条，覆盖 '+conflicts+' 条已有评分'+skip+
          (pending?'，替换 '+pending+' 条相关草稿':'')+'。确认导入？'))return
        plan.apply()
        for(const c of changes)delete drafts[c.id]
        localStorage.cloDrafts=JSON.stringify(drafts)
        localStorage.removeItem(pointer())
        location.reload()
      }catch(err){alert('导入失败，'+(err instanceof SyntaxError?'文件不是有效 JSON':err.message))}
    }
  }
  layout()
  cards=rows
  if(!cards.length)throw Error()
  const groups=[autumn,all,...new Set(cards.map(c=>c.group))].filter(g=>cards.some(c=>inGroup(c,g)))
  for(const g of groups)$('group').add(new Option(g+' · '+cards.filter(c=>inGroup(c,g)).length,g))
  const initial=groups[0]
  selectGroup(groups.includes(localStorage.cloRatingGroup)?localStorage.cloRatingGroup:initial)
}
loadGallery().catch(()=>{$('status').textContent='无法加载图集，请检查网络或浏览器存储后刷新。'})

document.addEventListener('keydown',e=>{
  if(!current||e.repeat||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]')||e.target.matches('textarea,select'))return
  if(scores.includes(Number(e.key)))rate(Number(e.key))
  else if(e.key==='ArrowLeft')back()
  else if(e.key==='ArrowRight')skip()
  else return
  e.preventDefault()
})

