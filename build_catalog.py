"""Generate the static sound cards and the desktop catalog from the same audio."""
import hashlib
from html import escape
import json
from pathlib import Path
from urllib.parse import quote

import numpy as np
import soundfile as sf


ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / 'public'
CATEGORIES = {
    'system': '系统提示音',
    'chiikawa': '吉伊卡哇',
    'gachi': '哲学',
    'brother': '兄贵',
    'wrestling': '摔跤',
    'homo': 'HOMO',
    'meme': 'Meme',
}
CATEGORY_KEYWORDS = {
    'gachi': 'Gachimuchi 哲♂学',
    'brother': '兄貴 Aniki',
    'homo': '真夏の夜の淫夢 淫梦 INM',
    'meme': '表情包 网络梗 迷因',
}


def sound_card(entry, categories, keywords, wave):
    name = escape(entry['name'])
    filename = escape(entry['file'])
    url = './audio/' + quote(entry['file'])
    fmt = Path(filename).suffix[1:].upper()
    size = entry['size']
    label = f'{size / 1024:.1f} KB' if size < 1024 ** 2 else f'{size / 1024 ** 2:.1f} MB'
    badges = ' '.join(
        f'<span class="category" data-category="{key}">{escape(CATEGORIES[key])}</span>'
        for key in categories
    )
    aliases = [keywords] + [CATEGORY_KEYWORDS.get(key) for key in categories]
    aliases = ' '.join(filter(None, aliases))
    search = f' data-keywords="{escape(aliases)}"' if aliases else ''
    return f'''        <li class="sound-card"{search} data-wave="{wave}">
          <div class="sound-heading">
            <div class="sound-info">
              <h3>{name}</h3>
              <p class="sound-meta"><span class="format">{fmt}</span> <span>{entry['duration']:.1f} 秒</span> <span>{label}</span></p>
            </div>
          </div>
          <audio aria-label="试听：{name}" controls preload="none" src="{url}"></audio>
          <div class="sound-footer">
            <div class="categories">{badges}</div>
            <a class="download-link" href="{url}" download="{filename}" aria-label="下载：{name}">
              <svg class="icon" aria-hidden="true"><use href="#icon-download"></use></svg> 下载
            </a>
          </div>
        </li>'''


def build():
    cards, sounds = [], []
    seen = set()
    used = set()
    for sound in json.loads((ROOT / 'sounds.json').read_text(encoding='utf-8')):
        filename = sound['file']
        if Path(filename).name != filename or filename.casefold() in seen:
            raise ValueError(f'Invalid or duplicate filename: {filename}')
        seen.add(filename.casefold())
        categories = [sound['category'], *sound.get('tags', [])]
        keys = set(categories)
        if len(keys) != len(categories) or keys.difference(CATEGORIES):
            raise ValueError(f'Unknown or duplicate category for {filename}: {categories}')
        used.update(keys)
        path = PUBLIC / 'audio' / filename
        samples, rate = sf.read(path, dtype='float32', always_2d=True)
        if not len(samples):
            raise ValueError(f'Empty audio: {filename}')
        peaks = np.array([np.abs(part).max(initial=0) for part in np.array_split(samples, 32)])
        heights = np.rint(3 + 21 * np.sqrt(peaks / max(peaks.max(), 1e-9)))
        wave = ' '.join(str(int(height)) for height in heights)
        entry = {
            'name': sound['name'], 'file': filename, 'category': CATEGORIES[sound['category']],
            'duration': round(len(samples) / rate, 3), 'size': path.stat().st_size,
            'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
        }
        sounds.append(entry)
        cards.append(sound_card(entry, categories, sound.get('keywords', ''), wave))

    filters = [
        f'          <button type="button" data-filter="{key}" aria-pressed="false">{escape(label)}</button>'
        for key, label in CATEGORIES.items() if key in used
    ]
    page = PUBLIC / 'index.html'
    html = page.read_text(encoding='utf-8')
    start = html.index('\n', html.index('data-filter="all"'))
    end = html.index('        </div>', start)
    html = html[:start] + '\n' + '\n'.join(filters) + '\n' + html[end:]
    start = html.index('\n', html.index('<ul class="sound-list" id="sound-list">'))
    end = html.index('      </ul>', start)
    page.write_text(html[:start] + '\n' + '\n'.join(cards) + '\n' + html[end:], encoding='utf-8')
    catalog = json.dumps({'version': 1, 'sounds': sounds}, ensure_ascii=False, indent=2)
    (PUBLIC / 'catalog.json').write_text(catalog + '\n', encoding='utf-8')


if __name__ == '__main__':
    build()
