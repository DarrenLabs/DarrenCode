'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert');
const base=path.join(__dirname,'..','android/app/src/main/assets/seed/home/dot-claude/skills');
const m=JSON.parse(fs.readFileSync(path.join(base,'skills-manifest.json'),'utf8'));
assert(m.skills.length>=20,'curated bundle too small');
assert(m.totalBytes<15*1024*1024,'bundle over 15MB cap');
const bad=/(curl[^|\n]*\|\s*(sh|bash)|rm\s+-rf\s+\/|exfiltrat)/i;
for(const s of m.skills){
  const data=fs.readFileSync(path.join(base,s.name,'SKILL.md'));
  assert.strictEqual(crypto.createHash('sha256').update(data).digest('hex'),s.sha256,'hash '+s.name);
  const t=data.toString('utf8');
  assert(t.startsWith('---')&&t.includes('name:'),'frontmatter '+s.name);
  assert(!bad.test(t),'security scan '+s.name);
}
const ext=JSON.parse(fs.readFileSync(path.join(__dirname,'..','extensions/styx-stack/skills-manifest.json'),'utf8'));
assert.strictEqual(ext.bundleVersion,m.bundleVersion,'extension manifest sync');
console.log('skills bundle ok:',m.skills.length,'skills',m.totalBytes,'bytes');
