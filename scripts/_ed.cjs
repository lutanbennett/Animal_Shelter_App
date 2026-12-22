const fs=require('fs');
global.edit=function(f,pairs){let s=fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');for(const [a,b] of pairs){if(!s.includes(a))throw new Error(f+': '+a);s=s.replace(a,()=>b);}fs.writeFileSync(f,s);};
