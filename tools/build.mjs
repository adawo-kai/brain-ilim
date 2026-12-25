import{build}from'esbuild';import fs from'fs';
const b=n=>fs.readFileSync('src/fonts/'+n+'.woff2').toString('base64');
await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2022',outfile:'dist/app.js',loader:{'.bin':'binary','.json':'json'},charset:'utf8',legalComments:'none'});
const face=(n,u)=>`@font-face{font-family:Geologica;src:url(fonts/${n}.woff2) format("woff2");font-weight:100 900;font-display:swap;unicode-range:${u}}`;
fs.mkdirSync('dist/fonts',{recursive:true});for(const n of['lat','cyr','cyrext'])fs.copyFileSync(`src/fonts/${n}.woff2`,`dist/fonts/${n}.woff2`);
const css=[face('lat','U+0000-00FF,U+2000-206F,U+2116,U+2122'),face('cyr','U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1'),face('cyrext','U+0460-048F,U+0492-04AF,U+04B2-052F')].join('')+fs.readFileSync('src/style.css','utf8');
fs.writeFileSync('dist/style.css',css);fs.copyFileSync('src/index.html','dist/index.html');
for(const f of['poster.jpg'])if(fs.existsSync('src/'+f))fs.copyFileSync('src/'+f,'dist/'+f);
console.log('dist',fs.readdirSync('dist').map(f=>f+' '+(fs.statSync('dist/'+f).size>>10)+'K').join(', '));
