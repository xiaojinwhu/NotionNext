// Write small ZIP32 Office packages offline. Only UTF-8 text parts are accepted.
(function(){
  const enc = new TextEncoder();
  const table = Uint32Array.from({length:256},(_,i)=>{
    for(let j=0;j<8;j++) i=i&1 ? 0xedb88320 ^ (i>>>1) : i>>>1;
    return i;
  });
  function crc32(bytes){
    let n=0xffffffff;
    for(const b of bytes)n=table[(n^b)&255]^(n>>>8);
    return (n^0xffffffff)>>>0;
  }
  function fields(...values){
    const a=new Uint8Array(values.reduce((n,x)=>n+(typeof x==='number'?2:4),0)),v=new DataView(a.buffer);let p=0;
    for(let i of values){
      if(typeof i==='number'){v.setUint16(p,i,true);p+=2;}
      else{v.setUint32(p,i[0],true);p+=4;}
    }
    return a;
  }
  window.JSZip = class OfficeZip {
    parts=new Map();
    file(path,content){this.parts.set(path,content);return this;}
    async generateAsync({mimeType}){
      const files=[],dir=[];let offset=0,dirsize=0;
      for(let [key,data] of this.parts){
        let name=enc.encode(key),bytes=enc.encode(data),packed=bytes,type=0;
        try{
          const compressed=new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
          packed=new Uint8Array(await new Response(compressed).arrayBuffer());type=8;
        }catch{} // STORE for older browsers
        const meta=fields(20,2048,type,0,33,[crc32(bytes)],[packed.length],[bytes.length],name.length,0);
        files.push(fields([0x04034b50]),meta,name,packed);
        dir.push(fields([0x02014b50],20),meta,fields(0,0,0,[0],[offset]),name);
        offset+=30+name.length+packed.length;
        dirsize+=46+name.length;
      }
      const n=this.parts.size;
      return new Blob([...files,...dir,fields([0x06054b50],0,0,n,n,[dirsize],[offset],0)],{type:mimeType});
    }
  };
})();
