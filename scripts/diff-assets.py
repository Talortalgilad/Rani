#!/usr/bin/env python3
"""
The measures of the pictures that the game "What changed?" (SPEC-diff.md) puts in its scenes: where the picture really is inside its 512 x 512 square (the box of what is not transparent),
so that the generator knows the real rectangle of every thing. No picture is made: this reads the pictures that are already in public/ and writes src/games/diff/assets.json.
Run: python3 scripts/diff-assets.py
"""
import json, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..')
PUB = os.path.join(ROOT, 'public')
# id: (path in public/, family). A thing is replaced only by a thing of ANOTHER family (never by a picture that is nearly the same), `white` ones are painted with a colour.
A = {}
def add(id, path, family, **kw):
    A[id] = dict(src=path, family=family, **kw)

# the residents of the carnival (characters that sit on the blanket)
for id, fam in [('bunny', 'bunny'), ('kitty', 'cat'), ('ninjacat', 'cat'), ('panda', 'panda'), ('unicorn', 'horse'), ('sunny', 'sun'), ('leafy', 'leaf')]:
    add('res:' + id, f'english/squishies/{id}.webp', fam)
for id, fam in [('avocado', 'avocado'), ('bee', 'bee'), ('dino', 'dino'), ('frog', 'frog'), ('kitten', 'cat'), ('penguin', 'penguin'), ('puppy', 'dog'), ('whale', 'whale')]:
    add('res:' + id, f'park/squishies/{id}.webp', fam)
# the food (the pictures of the words of the English game)
for id, fam in [('apple', 'apple'), ('banana', 'banana'), ('cake', 'cake'), ('cupcake', 'cake'), ('cheese', 'cheese'), ('chocolate', 'chocolate'), ('cookie', 'roundsweet'), ('donut', 'roundsweet'),
                ('egg', 'egg'), ('icecream', 'icecream'), ('lollipop', 'lollipop'), ('pizza', 'pizza'), ('pasta', 'pasta'), ('milk', 'milk'), ('candy', 'candy')]:
    add('food:' + id, f'english/words/{id}.webp', fam)
# the colour that a food shows (the one that the eye sees first): a small food is swapped only for one of a clearly different colour (not a near one: see NEAR_TONES in gen.ts)
TONE = {'apple': 'red', 'banana': 'yellow', 'cheese': 'yellow', 'egg': 'yellow', 'chocolate': 'brown', 'cookie': 'brown', 'pizza': 'orange', 'pasta': 'orange', 'icecream': 'pink', 'cake': 'pink',
        'cupcake': 'pink', 'milk': 'white', 'candy': 'rainbow', 'lollipop': 'rainbow', 'donut': 'pink'}
for id, d in list(A.items()):
    if id.startswith('food:'):
        d['tone'] = TONE[id[5:]]
# the white things of the English game: they are painted (the colour is multiplied over them)
for id in ['ball', 'kite', 'hat', 'car', 'house', 'butterfly', 'flower', 'heart', 'star', 'book', 'balloon', 'shirt']:
    add('white:' + id, f'english/paint/{id}.webp', 'w-' + id, white=True)
# the park and the chase: trees, stands, balloons, things at the side
for id, fam in [('roundtree', 'tree'), ('pine', 'pine'), ('bush', 'bush'), ('flowerbed', 'flowers'), ('rock', 'rock'), ('bench', 'bench'), ('parklamp', 'lamp'), ('hotairballoon', 'airballoon'),
                ('balloons', 'balloons'), ('cottoncandycart', 'cart'), ('popcorncart', 'cart2'), ('icecreamstand', 'stand'), ('lemonadestand', 'stand2'), ('balloonstand', 'balloonstand'), ('picnictable', 'table')]:
    add('park:' + id, f'park/items/{id}.webp', fam)
for id, fam in [('tent', 'tent'), ('lollitree', 'lollitree'), ('cottontree', 'cottontree'), ('tree', 'tree'), ('flags', 'flags'), ('haybale', 'haybale')]:
    add('run:' + id, f'runner/items/{id}.webp', fam)
# the molds of the workshop that sit on the blanket (their colours come from the saved squishy, or from the original ones)
for id in ['cat', 'dog', 'rabbit', 'lion', 'monkey', 'bird', 'elephant', 'giraffe', 'cupcake', 'donut', 'icecream']:
    add('sq:' + id, f'squishy/shapes/{id}.webp', 'sq-' + id, squishy=True)

def bbox(path):
    im = Image.open(os.path.join(PUB, path)).convert('RGBA')
    a = im.split()[3].point(lambda v: 255 if v > 24 else 0)
    b = a.getbbox()
    w, h = im.size
    return [round(b[0] / w, 5), round(b[1] / h, 5), round(b[2] / w, 5), round(b[3] / h, 5)], w, h

out = {}
for id, d in A.items():
    bb, w, h = bbox(d['src'])
    d['bbox'] = bb
    d['aspect'] = round(((bb[2] - bb[0]) * w) / ((bb[3] - bb[1]) * h), 4)
    out[id] = d
with open(os.path.join(ROOT, 'src/games/diff/assets.json'), 'w') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print(len(out), 'pictures measured')
