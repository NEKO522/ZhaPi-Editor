'use strict'
// Build-only optional command. The ready PNG and icon are included in src.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const src=path.join(__dirname,'..','src')
const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="512" height="512"><rect width="36" height="36" rx="9" fill="#15262a"/><path fill="#69dfc4" d="M12 5h12v7h7v12h-7v7H12v-7H5V12h7z"/><path d="M13 19q5 7 10 0" stroke="#152727" stroke-width="2.2" fill="none" stroke-linecap="round"/><path stroke="#152727" stroke-width="2.5" stroke-linecap="round" d="M15 15v.5m6-.5v.5"/></svg>')
;(async()=>{
 const sizes=[16,24,32,48,64,128,256]
 let n=6+sizes.length*16
 const header=Buffer.alloc(n),files=[header]
 header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
 for(const [i,s] of sizes.entries()){
   const bytes=await sharp(svg).resize(s,s).png().toBuffer()
   const off=6+i*16
   header[off]=s%256;header[off+1]=s%256;header.writeUInt16LE(1,off+4);header.writeUInt16LE(32,off+6)
   header.writeUInt32LE(bytes.length,off+8);header.writeUInt32LE(n,off+12);n+=bytes.length;files.push(bytes)
   if(s===256)fs.writeFileSync(path.join(src,'logo.png'),bytes)
 }
 fs.writeFileSync(path.join(src,'logo.ico'),Buffer.concat(files))
})()
