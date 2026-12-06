import json, os
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); m = json.load(open(f'{D}/measure.json'))
font = ImageFont.truetype('/mnt/skills/examples/canvas-design/canvas-fonts/IBMPlexMono-Regular.ttf', 26)
OPT = {
 'C2': ['C2a-checks','C2a-index','C2a-leak','C2b-leak','C2-timing','C2-folds','C2-calib','C2-luck','C2-drivers','C2-tested'],
 'C2-states': ['C2b-checks','C2b-index','C2-checks-pro','C2-luck-locked','C2-leak-notserved','C2a-leak-caught','C2-loading','C2-error','C2-drivers-50'],
 'P-checks': ['P2-checks-holdup','P2-checks-stress','P2-checks-luck','P2-checks-luck-locked','P2-checks-holdout','P2-checks-guards'],
 'P-pages': ['P1-leak-a','P1-leak-open','P1-leak-b','P1-timing','P1-timing-same','P1-timing-open','P1-folds','P1-index'],
 'F-phone': ['C2a-checks','P4-open-holdup','P4-open-stress','P4-open-luck','P4-open-holdout','P4-open-guards','C2-checks-pro','P4-pro-luck-open','P4-arrive-guard','C2-checks-capped','C2-checks-guardfail','C2-checks-guardfail-capped','C2-checks-guards-served','C2-checks-free'],
 'F-desk': ['C2a-checks','C2-checks-pro','C2-checks-free','C2-checks-capped','C2-checks-guardfail','C2-checks-guardfail-capped','C2-checks-guards-served','C2-tally-states'],
 'F-evidence': ['C2a-index','C2-index-pro','C2a-leak','C2-luck','C2-luck-locked','C2-calib'],
 'A': ['A-checks','A-checks-open','A-leakage','A-leakage-open','A-timing','A-falls','A-receipt-open'],
 'B': ['B-checks','B-checks-open','B-ev-leak','B-ev-timing','B-ev-inputs','B-ev-tested','B-falls'],
 'C': ['C-checks','C-leak','C-timing','C-folds','C-calib','C-luck','C-drivers','C-tested','C-falls'],
}
import sys
for o, pages in OPT.items():
    if len(sys.argv) > 1 and not o.startswith(sys.argv[1]): continue
    for w in ((390,) if o.startswith(('P-', 'F-phone')) else (1440,) if o in ('F-desk', 'F-evidence') else (1440, 390)):
        for th in ('dark', 'light'):
            ims = [Image.open(f'{D}/png/{p}-{th}-{w}.png') for p in pages]
            sc = 0.25 if w == 1440 else 0.5
            ims = [i.resize((int(i.width*sc), int(i.height*sc))) for i in ims]
            lim = 1800 if w == 1440 else 1700
            limpx = int(lim*2*sc)
            W = sum(i.width for i in ims) + 30*(len(ims)+1); H = max(max(i.height for i in ims), limpx) + 120
            s = Image.new('RGB', (W, H), (60, 64, 70)); d = ImageDraw.Draw(s); x = 30
            for p, i in zip(pages, ims):
                h = m[f'{p}@{w}']['height']
                s.paste(i, (x, 90))
                d.text((x, 10), p, fill='white', font=font)
                if p.startswith('P4-') or p == 'C2-tally-states':
                    d.text((x, 45), f'{h}  open', fill=(200,200,120), font=font)
                else:
                    d.text((x, 45), f'{h} px {"OVER" if h > lim else "ok"} ({h-lim:+d})', fill=(255,120,110) if h > lim else (140,220,160), font=font)
                x += i.width + 30
            d.line([(0, 90+limpx), (W, 90+limpx)], fill=(255,90,80), width=3)
            d.text((10, 90+limpx+6), f'FV-35 limit {lim} px', fill=(255,120,110), font=font)
            s.save(f'{D}/sheets/{o}-{w}-{th}.png')
# P2 across phone widths
if len(sys.argv) > 1 and 'P-'.startswith(sys.argv[1][:2]):
    for th in ('dark', 'light'):
        pages = [(p, w) for p in ('P2-checks-holdup', 'P2-checks-guards', 'P1-leak-a') for w in (390, 375, 360, 320)]
        ims = [Image.open(f'{D}/png/{p}-{th}-{w}.png') for p, w in pages]
        ims = [i.resize((int(i.width*0.5), int(i.height*0.5))) for i in ims]
        limpx = 1700
        W = sum(i.width for i in ims) + 30*(len(ims)+1); H = max(max(i.height for i in ims), limpx) + 120
        sh = Image.new('RGB', (W, H), (60, 64, 70)); d = ImageDraw.Draw(sh); x = 30
        for (p, w), i in zip(pages, ims):
            h = m[f'{p}@{w}']['height']
            sh.paste(i, (x, 90)); d.text((x, 10), f'{p} @{w}', fill='white', font=font)
            d.text((x, 45), f'{h} px {"OVER" if h > 1700 else "ok"} ({h-1700:+d})', fill=(255,120,110) if h > 1700 else (140,220,160), font=font)
            x += i.width + 30
        d.line([(0, 90+limpx), (W, 90+limpx)], fill=(255,90,80), width=3)
        sh.save(f'{D}/sheets/P-widths-{th}.png')
if len(sys.argv) > 1 and sys.argv[1].startswith('F'):
    for th in ('dark', 'light'):
        pages = [(p, w) for p in ('C2a-checks', 'C2-checks-guardfail-capped', 'C2-checks-guards-served', 'P4-open-holdup') for w in (390, 375, 360, 320)]
        ims = [Image.open(f'{D}/png/{p}-{th}-{w}.png') for p, w in pages]
        ims = [i.resize((int(i.width*0.5), int(i.height*0.5))) for i in ims]
        limpx = 1700
        W = sum(i.width for i in ims) + 30*(len(ims)+1); H = max(max(i.height for i in ims), limpx) + 120
        sh = Image.new('RGB', (W, H), (60, 64, 70)); d = ImageDraw.Draw(sh); x = 30
        for (p, w), i in zip(pages, ims):
            h = m[f'{p}@{w}']['height']
            sh.paste(i, (x, 90)); d.text((x, 10), f'{p} @{w}', fill='white', font=font)
            if p.startswith('P4-'):
                d.text((x, 45), f'{h} px, line open', fill=(200,200,120), font=font)
            else:
                d.text((x, 45), f'{h} px ' + ('OVER' if h > 1700 else 'ok') + f' ({h-1700:+d})', fill=(255,120,110) if h > 1700 else (140,220,160), font=font)
            x += i.width + 30
        d.line([(0, 90+limpx), (W, 90+limpx)], fill=(255,90,80), width=3)
        sh.save(f'{D}/sheets/F-widths-{th}.png')
print(os.listdir(f'{D}/sheets'))
