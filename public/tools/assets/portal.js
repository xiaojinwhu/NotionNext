// Optional production directory ad. No external requests until the owner
// explicitly wires this function into the site's own consent flow.
window.mountLittleFishAd = function({publisher,slot}={}){
 if(!/^ca-pub-\d{16}$/.test(publisher)||!/^\d{10}$/.test(slot))return false
 const parent=document.getElementById('lf-ad')
 if(!parent||parent.children.length)return false
 const label=document.createElement('small')
 label.textContent=document.documentElement.lang==='en'?'Advertisement':'广告'
 const ad=document.createElement('ins')
 ad.className='adsbygoogle'
 ad.style.display='block'
 Object.assign(ad.dataset,{adClient:publisher,adSlot:slot,adFormat:'auto',fullWidthResponsive:'true'})
 parent.append(label,ad);parent.hidden=false
 if(!document.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')){
  const tag=document.createElement('script')
  tag.async=true;tag.crossOrigin='anonymous'
  tag.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+publisher
  tag.onerror=()=>{parent.hidden=true}
  document.head.append(tag)
 }
 ;(window.adsbygoogle=window.adsbygoogle||[]).push({})
 return true
}
