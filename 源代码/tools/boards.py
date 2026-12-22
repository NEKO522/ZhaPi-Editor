from probe_inputs import *
t=Image.new('RGB',(1280,900))
files=sorted((base/'assets'/'icons').glob('*.png'))
for i,file in enumerate(files):
    im=Image.open(file).resize((135,135))
    x=i%8*160;y=i//8*180
    t.paste(["#e0f6fa","#fff","#914f53"][i%3],(x,y,x+160,y+180))
    t.paste(im,(x+12,y+12),im)
    ImageDraw.Draw(t).text((x+5,y+155),str(i+1),fill="black")
for j,k in enumerate([0,8,30,57]):
    im=Image.open(base/'assets'/'motion'/f'm{k}.webp').resize((135,135))
    x=(4+j)*160
    t.paste('#BEDFE1',(x,720,x+160,900));t.paste(im,(x+12,732),im)
t.save(bench/'check.png')
print([(x.name,round(sum(p.stat().st_size for p in x.glob('*'))/1e6,2)) for x in (base/'assets').iterdir()])
