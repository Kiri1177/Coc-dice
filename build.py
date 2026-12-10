# js/*.js (ES Modules) を file:// でも動く単体スクリプト js/bundle.js にまとめる。編集後は `python3 build.py`
import re
ORDER=['config','motion','help','dice-core','san-meter','net','auth','profile','abyss','sheet-calc','sheets','dice-view','chat','recruit','scenarios','san','intro','app']
out=["(function(){","var M={};"]
for n in ORDER:
    s=open(f'js/{n}.js',encoding='utf-8').read()
    s=re.sub(r"import\s*\{([^}]*)\}\s*from\s*'\./([\w-]+)\.js';?",lambda m:"const {%s}=M['%s'];"%(m.group(1).replace(' as ',':'),m.group(2)),s)
    ex=[]
    s=re.sub(r"export\s*\{([^}]*)\};?",lambda m:ex.extend(x.strip() for x in m.group(1).split(','))or '',s)
    s=re.sub(r"export\s+(async\s+function|function|const|let)\s+(\w+)",lambda m:ex.append(m.group(2))or m.group(1)+' '+m.group(2),s)
    out.append(f"M['{n}']=(function(){{\n{s}\nreturn {{{','.join(ex)}}};}})();")
out.append("})();")
open('js/bundle.js','w',encoding='utf-8').write('\n'.join(out))

# --- preview.html: CSS/JSを埋め込んだ単一ファイル版(そのままブラウザやプレビューで開ける) ---
idx=open('index.html',encoding='utf-8').read()
css=open('css/style.css',encoding='utf-8').read()+'\n'+open('css/fx.css',encoding='utf-8').read()
idx=re.sub(r'<link rel="stylesheet" href="css/style.css">\s*<link rel="stylesheet" href="css/fx.css">',lambda m:'<style>'+css+'</style>',idx,count=1)
idx=idx.replace('<script src="js/bundle.js" defer></script>','').replace('<script src="js/firebase-config.js"></script>\n','')
bun=open('js/bundle.js',encoding='utf-8').read()
pos=idx.rindex('</body>')
idx=idx[:pos]+'<script>'+bun+'</script>\n'+idx[pos:]
open('preview.html','w',encoding='utf-8').write(idx)
