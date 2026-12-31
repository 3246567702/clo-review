window.cloVault = (() => {
  const keyName='clo-review.unlock'
  let key
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  async function get(path){
    const res=await fetch(path)
    if(!res.ok)throw Error('图集请求失败')
    return new Uint8Array(await res.arrayBuffer())
  }
  function decrypt(bytes){
    return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
  }
  async function open(){
    const form=document.getElementById('unlock')
    const input=form.querySelector('input')
    const submit=form.querySelector('button')
    const status=document.getElementById('status')
    const bytes=await get('gallery.bin')
    const salt=bytes.slice(0,16)
    const saved=localStorage.getItem(keyName)
    const read=async raw=>{
      key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
      return JSON.parse(new TextDecoder().decode(await decrypt(bytes.slice(16))))
    }
    document.getElementById('lock').onclick=()=>{
      localStorage.removeItem(keyName)
      location.replace(location.pathname)
    }
    if(saved){
      try{return await read(decode(saved))}catch{localStorage.removeItem(keyName)}
    }
    status.hidden=true
    form.hidden=false
    return new Promise(resolve=>{
      form.onsubmit=async e=>{
        e.preventDefault()
        submit.disabled=true
        try{
          const pass=await crypto.subtle.importKey('raw',new TextEncoder().encode(input.value),'PBKDF2',false,['deriveBits'])
          const raw=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},pass,256))
          const cards=await read(raw)
          localStorage.setItem(keyName,btoa(String.fromCharCode(...raw)))
          form.reset()
          form.hidden=true
          resolve(cards)
        }catch(err){
          document.getElementById('notice').textContent=err.name==='OperationError'?'密码不正确或图集已更新':'无法解锁，请检查浏览器存储'
        }finally{submit.disabled=false}
      }
    })
  }
  async function photo(id){
    const data=await decrypt(await get('images/'+id+'.bin'))
    return URL.createObjectURL(new Blob([data],{type:'image/webp'}))
  }
  return {open,photo}
})()
