const store = (() => {
  const scores = [1,1.5,2,2.5,3,3.5,4,4.5,5]
  const key = 'cloOfflineRatings'
  const read = () => JSON.parse(localStorage.getItem(key) || '{}')
  const write = ratings => localStorage.setItem(key, JSON.stringify(ratings))
  const reasons = v => Array.isArray(v) && new Set(v).size === v.length &&
    v.every(s => typeof s === 'string' && s.trim())
  const hasFeedback = v => v.rating !== null || v.wouldWear !== null || !!v.notes ||
    v.likeReasons.length || v.dislikeReasons.length
  function validate(v) {
    if (!v || Object.keys(v).length !== 5 || ![null,...scores,'高','中','低'].includes(v.rating)
      || !reasons(v.likeReasons) || !reasons(v.dislikeReasons)
      || ![true,false,null].includes(v.wouldWear)
      || !(v.notes === null || typeof v.notes === 'string')) throw Error('评分内容有误')
  }
  let local = false
  async function load() {
    const rows = window.cloVault ? await cloVault.open() :
      window.cloCatalog || await fetch('/cards').then(r => r.json())
    local = !!(window.cloVault || window.cloCatalog) || rows.some(c => !Array.isArray(c.seasons))
    if (local) {
      const ids = new Set(window.cloAutumn || [])
      const ratings = read()
      for (const c of rows) {
        c.seasons ??= ids.has(c.id) ? ['秋冬'] : []
        c.feedback = ratings[c.id] || c.feedback ||
          {rating:null,likeReasons:[],dislikeReasons:[],wouldWear:null,notes:null}
      }
    }
    return rows
  }
  async function save(card, feedback) {
    if (!local) {
      const res = await fetch('/feedback',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:card.id,feedback,previous:card.feedback})})
      if (!res.ok) throw Error(String(res.status))
      return
    }
    validate(feedback)
    const ratings = read()
    if (ratings[card.id] && JSON.stringify(ratings[card.id]) !== JSON.stringify(card.feedback)) throw Error('409')
    if (hasFeedback(feedback)) ratings[card.id] = feedback
    else delete ratings[card.id]
    write(ratings)
  }
  function backup(cards) {
    const ratings = local ? read() : {}
    const numbers = new Map(cards.map(c => [c.id,c.number]))
    for (const c of cards) if (c.feedback.rating) ratings[c.id] ??= c.feedback
    return Object.entries(ratings).map(([id,feedback])=>({id,number:numbers.get(id),feedback}))
  }
  function prepare(rows,cards) {
    if (!Array.isArray(rows)) throw Error('请使用导出的评分文件')
    const byId = new Map(cards.map(c=>[c.id,c]))
    const seen = new Set(), ratings = read(), changes = []
    let unknown=0, conflicts=0
    for (const row of rows) {
      if (!row || !/^[a-f0-9]{64}$/.test(row.id) || typeof row.id !== 'string' || seen.has(row.id))
        throw Error('图片编号有误或重复')
      seen.add(row.id)
      validate(row.feedback)
      if (!hasFeedback(row.feedback)) throw Error('评分内容为空')
      const c = byId.get(row.id)
      if (!c) { unknown++; continue }
      const old = ratings[row.id] || c.feedback
      if (JSON.stringify(old) === JSON.stringify(row.feedback)) continue
      if (hasFeedback(old)) conflicts++
      changes.push(row)
    }
    return {unknown, conflicts, changes, apply() {
      if (JSON.stringify(read()) !== JSON.stringify(ratings)) throw Error('评分已变化，请刷新后再导入')
      for (const {id,feedback} of changes) ratings[id] = feedback
      write(ratings)
    }}
  }
  return {scores, load, save, backup, prepare, get local(){return local}}
})()
