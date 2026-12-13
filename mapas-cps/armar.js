// Une mapas.js al CPS original.  node armar.js <cps original> <cps con mapas>
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const [src, out] = process.argv.slice(2);
let t = fs.readFileSync(src, 'utf8');
const A = t.match(/const A="([^"]+)"/)[1], s = t.match(/,s="([^"]+)",b=new Uint8Array/)[1];
const b = Buffer.alloc(s.length / 5 * 4);
for (let i = 0, j = 0; i < s.length; i += 5, j += 4) {
  let v = 0;
  for (let k = 0; k < 5; k++) v = v * 85 + A.indexOf(s[i + k]);
  b.writeUInt32BE(v, j);
}
const x = zlib.inflateRawSync(b.subarray(0, +t.match(/b\.subarray\(0,(\d+)\)/)[1])).toString('utf8');
const css = x.slice(0, x.indexOf('\0'));
let js = x.slice(x.indexOf('\0') + 1);

const swap = (text, from, to) => {
  if (text.split(from).length !== 2) throw new Error('no encontre (una sola vez): ' + from);
  return text.replace(from, () => to);
};
const maps = fs.readFileSync(path.join(__dirname, 'mapas.js'), 'utf8');
js = swap(js, 'const __ui_pages_themes=', maps + '\nconst __ui_pages_themes=');
js = swap(js, 'languages:viewLanguages,', 'languages:viewLanguages,maps:__ui_pages_maps.view,');

// el programa va sin comprimir, en lugar del que se desarmaba solo
const at = t.indexOf('<script>(async()=>{const A=');
const end = t.indexOf('</script>', at) + '</script>'.length;
const code = js.replace(/<\/script/gi, '<\\/script');
t = t.slice(0, at) + '<style>' + css + '</style><style>html{visibility:visible!important}</style><script type="module">' + code + '</script>' + t.slice(end);
t = swap(t, '<button class=tab data-icon=palette data-tab=themes>',
  '<button class=tab data-icon=search data-tab=maps><span>Mapas</span></button><button class=tab data-icon=palette data-tab=themes>');
fs.writeFileSync(out, t);
console.log('CPS con mapas:', Math.round(t.length / 1024), 'KB');
